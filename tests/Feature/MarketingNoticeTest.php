<?php

namespace Tests\Feature;

use App\Models\AppNotification;
use App\Models\MarketingNotice;
use App\Models\Ticket;
use App\Models\User;
use App\Models\Vendor;
use Database\Seeders\RolesPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** News from the marketing system, in the format of its crm-link.md. Every shop is made up. */
class MarketingNoticeTest extends TestCase
{
    use RefreshDatabase;

    private array $people;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolesPermissionsSeeder::class);
        Http::preventStrayRequests();
        foreach (['admin', 'manager', 'agent', 'rider'] as $role) {
            $this->people[$role] = User::create(['name' => ucfirst($role), 'email' => "{$role}@example.test", 'password' => 'x', 'role' => $role, 'is_active' => true]);
        }
    }

    private function key(bool $on = true): string
    {
        Sanctum::actingAs($this->people['admin']);
        $key = $this->postJson('/api/automation/marketing-key')->assertOk()->assertJsonPath('state.marketing_has_key', true)->json('key');
        if ($on) {
            $this->patchJson('/api/automation', ['marketing_on' => true])->assertOk()->assertJsonPath('marketing_on', true);
        }

        return $key;
    }

    private function send(string $key, array $more = [])
    {
        return $this->withToken($key)->postJson('/api/webhooks/marketing', $more + [
            'id' => (string) Str::uuid(), 'event' => 'vendor.problem', 'title' => 'Mint Leaf: late COD', 'body' => 'Mentioned 3 times.', 'urgent' => false,
            'at' => now()->subMinute()->toIso8601String(), 'url' => 'https://marketing.example.test/admin/vendor-care', 'from' => null,
            'about' => ['type' => 'vendor', 'id' => 12, 'name' => 'Mint Leaf', 'phone' => '+977 9800000021', 'parcel' => null, 'kind' => 'late_cod'],
        ]);
    }

    public function test_it_takes_nothing_until_there_is_a_key_and_the_switch_is_on(): void
    {
        $this->send('')->assertUnauthorized();
        $this->send('anything')->assertUnauthorized();
        Sanctum::actingAs($this->people['admin']);
        $this->patchJson('/api/automation', ['marketing_on' => true])->assertStatus(422);
        $key = $this->key(on: false);
        $this->send('wrong')->assertUnauthorized();
        $this->send($key)->assertNotFound();
        $this->assertSame(0, MarketingNotice::count());
    }

    public function test_only_an_admin_makes_the_key_it_is_kept_as_a_hash_and_a_new_one_ends_the_old(): void
    {
        Sanctum::actingAs($this->people['manager']);
        $this->postJson('/api/automation/marketing-key')->assertForbidden();
        $old = $this->key();
        $this->assertStringNotContainsString($old, (string) DB::table('automation')->value('marketing_key'));
        $this->assertStringNotContainsString((string) DB::table('automation')->value('marketing_key'), $this->getJson('/api/automation')->getContent());
        $new = $this->key();
        $this->send($old)->assertUnauthorized();
        $this->send($new)->assertCreated();
    }

    public function test_a_notice_rings_for_who_works_on_tickets_once_and_makes_no_ticket(): void
    {
        $vendor = Vendor::create(['type' => 'vendor', 'name' => 'Mint Leaf', 'phone' => '9800000021']);
        $key = $this->key();
        $id = (string) Str::uuid();
        $this->send($key, ['id' => $id])->assertCreated();
        $this->send($key, ['id' => strtoupper($id)])->assertOk();

        $this->assertSame(1, MarketingNotice::count());
        $this->assertSame($vendor->id, MarketingNotice::value('vendor_id'));
        $rung = AppNotification::pluck('user_id')->sort()->values()->all();
        $this->assertSame(collect($this->people)->except('rider')->pluck('id')->sort()->values()->all(), $rung);
        $this->assertSame(0, Ticket::count());
        Http::assertNothingSent();

        Sanctum::actingAs($this->people['agent']);
        $this->getJson('/api/marketing-notices')->assertOk()->assertJsonPath('on', true)->assertJsonPath('data.0.title', 'Mint Leaf: late COD')->assertJsonPath('data.0.vendor.id', $vendor->id);
        Sanctum::actingAs($this->people['rider']);
        $this->getJson('/api/marketing-notices')->assertForbidden();
    }

    public function test_a_test_is_for_admins_and_an_unknown_event_is_kept(): void
    {
        $key = $this->key();
        $this->send($key, ['event' => 'test', 'title' => 'Test', 'about' => null])->assertCreated();
        $this->assertSame([$this->people['admin']->id], AppNotification::pluck('user_id')->all());
        $this->send($key, ['event' => 'something.new', 'title' => 'New kind', 'body' => null])->assertCreated();
        Sanctum::actingAs($this->people['manager']);
        $this->getJson('/api/marketing-notices')->assertJsonCount(1, 'data')->assertJsonPath('data.0.event', 'something.new');
    }

    public function test_bad_ones_are_refused_and_only_a_safe_link_is_kept(): void
    {
        $key = $this->key();
        $this->send($key, ['id' => 'x'])->assertStatus(422);
        $this->send($key, ['title' => str_repeat('a', 201)])->assertStatus(422);
        $this->send($key, ['url' => 'javascript:alert(1)'])->assertCreated();
        $this->assertNull(MarketingNotice::value('url'));
    }

    public function test_two_shops_with_one_number_are_told_apart_by_name_or_not_at_all(): void
    {
        Vendor::create(['type' => 'vendor', 'name' => 'Old A', 'phone' => '9800000021']);
        $b = Vendor::create(['type' => 'vendor', 'name' => 'Old B', 'phone' => '9800000021']);
        $key = $this->key();
        $this->send($key)->assertCreated();
        $this->send($key, ['about' => ['type' => 'vendor', 'name' => 'old b', 'phone' => '9800000021']])->assertCreated();
        $this->assertSame([null, $b->id], MarketingNotice::orderBy('id')->pluck('vendor_id')->all());
    }
}
