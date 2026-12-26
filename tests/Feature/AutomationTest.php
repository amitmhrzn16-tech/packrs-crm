<?php

namespace Tests\Feature;

use App\Models\AppNotification;
use App\Models\AppSetting;
use App\Models\Automation;
use App\Models\ProblemRule;
use App\Models\Ticket;
use App\Models\User;
use App\Models\Vendor;
use App\Models\VendorFigure;
use App\Models\VendorProblem;
use Database\Seeders\RolesPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Vendors from accounting, and tickets that make themselves. Every shop, number and person is made up. */
class AutomationTest extends TestCase
{
    use RefreshDatabase;

    private const KEY = 'packrs_mcp_sample';

    private array $answer = [];

    private array $parcels = [];

    private int $status = 200;

    private User $admin;

    private User $manager;

    private User $agent;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolesPermissionsSeeder::class);
        $this->travelTo(now()->setTime(6, 0));
        [$this->admin, $this->manager, $this->agent] = [$this->person('Anu Admin', 'admin'), $this->person('Mina Manager', 'manager'), $this->person('Asha Agent', 'agent')];
        $this->answer = [
            'read_at' => now()->subHour()->toIso8601String(), 'from' => '2026-11-26', 'to' => '2026-12-26', 'problem' => null,
            'vendors' => [
                $this->line('Mint Leaf', '9800000021', ['cod_delivered' => 15000, 'charges_due' => 1500, 'late' => 2]),
                $this->line('Lotus Candle', '9800000022'),
                $this->line('Quiet Books', null),
            ],
            'groups' => ['read_at' => now()->subMinutes(20)->toIso8601String(), 'list' => [], 'groups_without_a_vendor' => ['Lotus X packrs']],
        ];
        Http::fake(function (Request $r) {
            if (! str_starts_with($r->url(), 'https://books.example.test/api/support/')) {
                return Http::response(['status' => '1']);
            }
            if ($r->header('Authorization')[0] !== 'Bearer '.self::KEY) {
                return Http::response([], 401);
            }

            return Http::response(str_contains($r->url(), '/parcels') ? ['parcels' => $this->parcels] : $this->answer, $this->status);
        });
    }

    private function person(string $name, string $role): User
    {
        return User::create(['name' => $name, 'email' => str_replace(' ', '.', strtolower($name)).'@example.test', 'password' => 'x', 'role' => $role, 'is_active' => true]);
    }

    private function line(string $name, ?string $phone, array $more = []): array
    {
        return $more + ['name' => $name, 'phone' => $phone, 'last_parcel_on' => '2026-12-24', 'parcels' => 40, 'cancelled' => 3, 'on_the_way' => 6, 'late' => null, 'cod_paid' => 50000, 'cod_on_the_way' => 9000, 'cod_delivered' => 0, 'charges_due' => 0];
    }

    private function raise(string $id, string $vendor, string $kind, array $more = []): void
    {
        $this->answer['groups']['list'][] = $more + ['id' => $id, 'vendor' => $vendor, 'kind' => $kind, 'times' => 1, 'said_at' => now()->addMinute()->toIso8601String(), 'parcels' => []];
    }

    private function link(): void
    {
        Sanctum::actingAs($this->admin);
        $this->postJson('/api/automation/link', ['url' => 'https://books.example.test', 'key' => self::KEY])->assertOk()->assertJsonPath('has_key', true);
        $this->patchJson('/api/automation', ['accounting_on' => true])->assertOk();
    }

    private function live(): void
    {
        $this->link();
        $this->patchJson('/api/automation', ['tickets' => 'live'])->assertOk();
    }

    private function read(): void
    {
        $this->travel(2)->minutes();
        $this->artisan('accounting:read')->assertSuccessful();
    }

    public function test_after_a_deploy_nothing_runs_by_itself(): void
    {
        $this->artisan('accounting:read')->assertSuccessful();
        Vendor::create(['type' => 'vendor', 'name' => 'Mint Leaf', 'phone' => '9800000021']);
        $this->postJson('/api/webhooks/whatchimp', ['from' => '9779800000021', 'text' => 'cod aayena'])->assertOk();
        $this->assertSame(0, VendorProblem::count() + Ticket::count());
        Http::assertNotSent(fn (Request $r) => str_contains($r->url(), '/api/support/'));
    }

    public function test_a_wrong_key_is_refused_and_never_replaces_a_good_one(): void
    {
        $this->link();
        $this->postJson('/api/automation/link', ['url' => 'https://books.example.test', 'key' => 'wrong'])->assertStatus(422)->assertJsonValidationErrors('key');
        $this->assertSame(self::KEY, Automation::current()->accounting_key);
        $this->assertStringNotContainsString(self::KEY, (string) DB::table('automation')->value('accounting_key'));
        $this->assertStringNotContainsString(self::KEY, $this->getJson('/api/automation')->assertOk()->getContent());
        app()->detectEnvironment(fn () => 'production');
        $this->postJson('/api/automation/link', ['url' => 'http://books.example.test', 'key' => self::KEY])->assertStatus(422)->assertJsonValidationErrors('url');
    }

    public function test_only_an_admin_changes_it_and_tickets_need_the_link(): void
    {
        Sanctum::actingAs($this->agent);
        $this->getJson('/api/automation')->assertForbidden();
        $this->patchJson('/api/automation', ['tickets' => 'live'])->assertForbidden();
        $this->patchJson('/api/automation/rules/cod', ['priority' => 'low'])->assertForbidden();
        Sanctum::actingAs($this->admin);
        $this->patchJson('/api/automation', ['accounting_on' => true])->assertStatus(422);
        $this->patchJson('/api/automation', ['tickets' => 'live'])->assertStatus(422);
        $this->assertSame('off', Automation::current()->tickets);
    }

    public function test_vendors_are_joined_by_name_then_number_and_what_was_typed_here_stays(): void
    {
        $named = Vendor::create(['type' => 'client', 'name' => 'MINT  leaf (Head Office)', 'phone' => '+977-1-555', 'address' => 'Thamel']);
        $numbered = Vendor::create(['type' => 'vendor', 'name' => 'Lotus', 'phone' => '+977 980-0000022']);
        $this->link();
        $this->read();
        $this->assertSame(3, Vendor::count());
        $this->assertSame(['client', '+977-1-555', 'Thamel'], array_values($named->refresh()->only(['type', 'phone', 'address'])));
        $this->assertSame('lotus candle', $numbered->refresh()->accounting_name);
        $this->assertSame('Lotus', $numbered->name);
        $this->assertSame('', Vendor::where('name', 'Quiet Books')->value('phone'));

        $this->read();
        $this->assertSame(3, Vendor::count());

        array_pop($this->answer['vendors']);
        $this->read();
        $this->assertSame([3, 2], [Vendor::count(), VendorFigure::count()]);
    }

    public function test_two_vendors_here_with_one_number_are_not_guessed_between(): void
    {
        Vendor::create(['type' => 'vendor', 'name' => 'Old A', 'phone' => '9800000022']);
        Vendor::create(['type' => 'vendor', 'name' => 'Old B', 'phone' => '9800000022']);
        $this->link();
        $this->read();
        $this->assertSame([null, null], Vendor::where('name', 'like', 'Old%')->pluck('accounting_name')->all());
        $this->assertTrue(Vendor::where('name', 'Lotus Candle')->exists());
    }

    public function test_an_open_page_keeps_the_figures_fresh_without_a_schedule(): void
    {
        Sanctum::actingAs($this->agent);
        $this->getJson('/api/notifications')->assertOk();
        Http::assertNothingSent();

        $this->link();
        $asked = fn () => Http::recorded(fn (Request $r) => str_contains($r->url(), '/api/support/'))->count();
        Sanctum::actingAs($this->agent);
        $this->travel(11)->minutes();
        $before = $asked();
        $this->getJson('/api/notifications')->assertOk();
        $this->getJson('/api/notifications')->assertOk();
        $this->assertSame($before + 1, $asked());

        $this->status = 500;
        $this->travel(11)->minutes();
        $this->getJson('/api/notifications')->assertOk();
    }

    public function test_cod_is_shown_only_to_who_may_see_it(): void
    {
        $this->link();
        $this->read();
        $mint = Vendor::where('name', 'Mint Leaf')->firstOrFail();
        $this->parcels = [['number' => 'OZLDI9MH', 'status' => 'In Transit', 'cod' => 2950]];
        Sanctum::actingAs($this->manager);
        $this->getJson("/api/vendors/{$mint->id}/care")->assertJsonPath('figures.cod_to_pay', 13500)->assertJsonPath('figures.late', 2);
        $this->getJson('/api/vendors')->assertJsonPath('sees_cod', true);
        $this->getJson('/api/parcels?numbers=ozldi9mh,PSGJV8SV')->assertJsonPath('parcels.0.cod', 2950)->assertJsonPath('unknown', ['PSGJV8SV']);
        Sanctum::actingAs($this->agent);
        $this->getJson("/api/vendors/{$mint->id}/care")->assertJsonPath('figures.parcels', 40)->assertJsonMissingPath('figures.cod_to_pay')->assertJsonMissingPath('figures.charges_due');
        $list = $this->getJson('/api/vendors')->assertJsonPath('sees_cod', false)->getContent();
        $this->assertStringNotContainsString('cod_', $list);
        $this->getJson('/api/parcels?numbers=OZLDI9MH')->assertJsonMissingPath('parcels.0.cod');
        $this->getJson('/api/parcels?numbers=hello')->assertStatus(422);
    }

    public function test_when_accounting_is_down_the_last_figures_stay_with_the_reason(): void
    {
        $this->link();
        $this->read();
        $this->status = 500;
        $this->read();
        $this->assertSame(3, VendorFigure::count());
        $this->assertStringContainsString('error (500)', Automation::current()->problem);
        $this->status = 200;
        $this->read();
        $this->assertNull(Automation::current()->problem);
    }

    public function test_practice_shows_who_would_get_it_and_makes_nothing(): void
    {
        $this->link();
        $this->patchJson('/api/automation', ['tickets' => 'practice'])->assertOk();
        $this->raise('a', 'Mint Leaf', 'cod', ['times' => 3, 'parcels' => ['OZLDI9MH']]);
        $this->raise('b', 'Lotus Candle', 'where');
        $this->read();
        $this->assertSame(0, Ticket::count());
        Sanctum::actingAs($this->agent);
        $rows = collect($this->getJson('/api/problems')->assertJsonPath('tickets', 'practice')->json('data'))->keyBy('kind');
        $this->assertSame(['Mina Manager', 'Asha Agent'], [$rows['cod']['would_go_to'], $rows['where']['would_go_to']]);

        // By hand it becomes a real one.
        $id = $this->postJson("/api/problems/{$rows['cod']['id']}/ticket")->assertOk()->json('ticket_id');
        $this->assertSame($this->manager->id, Ticket::find($id)->assigned_to);
        $this->postJson("/api/problems/{$rows['where']['id']}/settle")->assertOk();
        $this->getJson('/api/problems')->assertJsonCount(0, 'data');
    }

    public function test_live_makes_one_ticket_per_vendor_and_kind_and_tells_nobody_outside(): void
    {
        Notification::fake();
        config(['services.whatsapp.endpoint' => 'https://graph.example.test/messages', 'services.whatsapp.token' => 't', 'services.slack.webhook_url' => 'https://hooks.example.test/x']);
        $this->raise('old', 'Mint Leaf', 'complaint', ['said_at' => now()->subHours(3)->toIso8601String()]);
        $this->live();
        $this->raise('a', 'Mint Leaf (Head Office)', 'cod', ['times' => 3, 'parcels' => ['OZLDI9MH']]);
        $this->raise('b', 'Nobody Knows', 'cod');
        $this->raise('c', 'Mint Leaf', 'please pay');
        $this->read();

        $t = Ticket::firstOrFail();
        $this->assertSame(1, Ticket::count());
        $this->assertSame(['COD not received', 'high', $this->manager->id, 'whatsapp_group', ['OZLDI9MH']], [$t->subject, $t->priority, $t->assigned_to, $t->source, $t->parcels]);
        $this->assertStringContainsString('raised this 3 times in its WhatsApp group', $t->description);
        $this->assertSame(1, AppNotification::where('user_id', $this->manager->id)->count());

        $this->read();
        $this->raise('d', 'Mint Leaf', 'cod', ['times' => 2, 'parcels' => ['OZLDI9MH', 'PSGJV8SV'], 'said_at' => now()->toIso8601String()]);
        $this->read();
        $this->assertSame(1, Ticket::count());
        $this->assertSame([5, ['OZLDI9MH', 'PSGJV8SV']], [$t->refresh()->times, $t->parcels]);
        $this->assertStringContainsString('New parcels: PSGJV8SV', $t->logs()->where('event', 'comment')->value('comment'));

        // Staff resolve it, the clock runs: no WhatsApp, no Slack, no mail for what made itself.
        Sanctum::actingAs($this->agent);
        $this->postJson("/api/tickets/{$t->id}/assign", ['assigned_to' => $this->agent->id])->assertOk();
        $this->travel(2)->hours();
        foreach (['tickets:check-sla', 'tickets:check-inactivity', 'tickets:auto-share-uncommented'] as $clock) {
            $this->artisan($clock)->assertSuccessful();
        }
        Notification::assertNothingSent();
        $this->postJson("/api/tickets/{$t->id}/resolve", ['root_cause' => 'other'])->assertOk();
        Http::assertNotSent(fn (Request $r) => ! str_contains($r->url(), '/api/support/'));
    }

    public function test_a_resolved_problem_said_again_later_is_a_new_ticket_and_one_said_before_is_not(): void
    {
        $this->live();
        $this->raise('a', 'Mint Leaf', 'where');
        $this->read();
        $first = Ticket::firstOrFail();
        $saidBefore = now()->toIso8601String();
        $this->travel(1)->hours();
        $this->postJson("/api/tickets/{$first->id}/resolve", ['root_cause' => 'other'])->assertOk();
        $this->raise('b', 'Mint Leaf', 'where', ['said_at' => $saidBefore]);
        $this->read();
        $this->assertSame([1, 'resolved'], [Ticket::count(), $first->refresh()->status]);
        $this->raise('c', 'Mint Leaf', 'where', ['said_at' => now()->toIso8601String()]);
        $this->read();
        $this->assertSame(2, Ticket::count());
    }

    public function test_the_rule_decides_whose_it_is(): void
    {
        $second = $this->person('Bina Agent', 'agent');
        $this->live();
        foreach (['a' => 'Mint Leaf', 'b' => 'Lotus Candle', 'c' => 'Quiet Books'] as $id => $vendor) {
            $this->raise($id, $vendor, 'where');
        }
        $this->read();
        $this->assertEqualsCanonicalizing([2, 1], Ticket::selectRaw('count(*) as n')->groupBy('assigned_to')->pluck('n')->all());

        $this->patchJson('/api/automation/rules/pickup', ['user_id' => $second->id, 'priority' => 'urgent'])->assertOk();
        $this->patchJson('/api/automation/rules/wrong', ['makes_ticket' => false])->assertOk();
        $this->raise('d', 'Mint Leaf', 'pickup');
        $this->raise('e', 'Mint Leaf', 'wrong');
        $this->read();
        $this->assertSame([$second->id, 'urgent'], array_values(Ticket::where('kind', 'pickup')->firstOrFail()->only(['assigned_to', 'priority'])));
        $this->assertFalse(Ticket::where('kind', 'wrong')->exists());

        // The person left: the role takes over.
        $second->update(['is_active' => false]);
        $this->assertSame($this->agent->id, ProblemRule::where('kind', 'pickup')->first()->pick()->id);
        $rider = $this->person('Ram Rider', 'rider');
        $this->patchJson('/api/automation/rules/pickup', ['user_id' => $rider->id])->assertStatus(422);
        $this->patchJson('/api/automation/rules/nothing', ['priority' => 'low'])->assertNotFound();
    }

    public function test_a_vendor_writing_to_us_directly_gets_a_ticket_and_no_bot_answer(): void
    {
        $this->link();
        $this->read();
        $say = fn (string $words, string $from = '9779800000021') => $this->postJson('/api/webhooks/whatchimp', ['from' => $from, 'text' => $words])->assertOk();
        config(['services.whatchimp.token' => 'sample', 'services.whatchimp.base_url' => 'https://chimp.example.test']);
        $sent = fn () => Http::recorded(fn (Request $r) => str_contains($r->url(), 'chimp.example.test'))->count();

        $this->patchJson('/api/automation', ['tickets' => 'practice']);
        $say('mero cod ajhai aayena OZLDI9MH');
        $this->assertSame([0, 1, 1], [Ticket::count(), VendorProblem::count(), $sent()]);

        $this->travel(1)->minutes();
        $this->patchJson('/api/automation', ['tickets' => 'live']);
        $say('pickup aayena aaja');
        $say('pickup aayena aaja');
        $say('Namaste');
        $say('cod aayena', '9779811111111');
        $t = Ticket::firstOrFail();
        $this->assertSame([1, 'pickup', 'whatsapp', 1], [Ticket::count(), $t->kind, $t->source, $t->times]);
        $this->assertStringContainsString('pickup aayena aaja', $t->description);
        $this->assertSame(3, $sent());

        // Answers to the bot's own questions are not problems.
        $say('ticket');
        $say('1');
        $say('parcel damage bhayo, please help');
        $this->assertSame(2, Ticket::count());
        $this->assertFalse(Ticket::latest('id')->first()->automatic);
    }

    public function test_switching_off_stops_both_and_live_again_starts_fresh(): void
    {
        $this->live();
        $this->patchJson('/api/automation', ['accounting_on' => false])->assertJsonPath('tickets', 'off');
        $this->raise('a', 'Mint Leaf', 'cod');
        $this->read();
        $this->assertSame(0, VendorProblem::count());
        $this->patchJson('/api/automation', ['accounting_on' => true]);
        $this->patchJson('/api/automation', ['tickets' => 'live']);
        $this->read();
        $this->assertSame([1, 0], [VendorProblem::count(), Ticket::count()]);
    }

    public function test_the_settings_no_longer_hand_out_the_slack_link_and_whatsapp_token(): void
    {
        AppSetting::set('slack_webhook', 'https://hooks.example.test/secret');
        AppSetting::set('whatsapp_token', 'secret-token');
        Sanctum::actingAs($this->agent);
        $this->assertStringNotContainsString('secret', $this->getJson('/api/settings')->assertOk()->getContent());
        Sanctum::actingAs($this->admin);
        $this->getJson('/api/settings')->assertJsonPath('data.whatsapp_token', 'secret-token');
    }
}
