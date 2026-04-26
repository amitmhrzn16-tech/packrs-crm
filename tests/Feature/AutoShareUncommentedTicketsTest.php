<?php

namespace Tests\Feature;

use App\Models\ChatChannel;
use App\Models\ChatMessage;
use App\Models\Ticket;
use App\Models\TicketLog;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AutoShareUncommentedTicketsTest extends TestCase
{
    use RefreshDatabase;

    public function test_shares_uncommented_ticket_after_threshold(): void
    {
        config(['tickets.auto_share_minutes' => 1]);

        $admin = User::create([
            'name' => 'Admin', 'email' => 'admin@example.com',
            'password' => bcrypt('x'), 'role' => 'admin', 'is_active' => true,
        ]);
        $agent = User::create([
            'name' => 'Riya Agent', 'email' => 'r@example.com',
            'password' => bcrypt('x'), 'role' => 'agent', 'is_active' => true,
        ]);

        $general = ChatChannel::create([
            'name' => 'General', 'slug' => 'general', 'type' => 'general',
        ]);
        $general->members()->attach([$admin->id, $agent->id]);

        // Stale uncommented ticket — should auto-share
        $stale = $this->seedTicket($agent, age: 2);

        // Already-commented ticket — should NOT post a chat message, but still mark shared.
        $commented = $this->seedTicket($agent, age: 2);
        TicketLog::create([
            'ticket_id' => $commented->id, 'event' => 'comment',
            'comment'   => 'Working on it now.',
        ]);

        // Resolved ticket — must skip entirely
        $done = $this->seedTicket($agent, age: 2, status: 'resolved');

        // Fresh ticket — too young
        $fresh = $this->seedTicket($agent, age: 0);

        $this->artisan('tickets:auto-share-uncommented')->assertExitCode(0);

        // Stale ticket should have produced exactly one chat message in #general
        $msg = ChatMessage::where('ticket_id', $stale->id)->first();
        $this->assertNotNull($msg, 'Stale uncommented ticket should be auto-shared.');
        $this->assertEquals($general->id, $msg->channel_id);
        $this->assertEquals($agent->id, $msg->user_id, 'Should be authored by the assignee.');
        $this->assertStringContainsString($stale->tracking_code, $msg->body);
        $this->assertNotNull($stale->fresh()->team_shared_at);

        // Commented ticket — no chat message, but team_shared_at marked so we don't re-check.
        $this->assertNull(ChatMessage::where('ticket_id', $commented->id)->first());
        $this->assertNotNull($commented->fresh()->team_shared_at);

        // Resolved ticket — untouched
        $this->assertNull(ChatMessage::where('ticket_id', $done->id)->first());
        $this->assertNull($done->fresh()->team_shared_at);

        // Fresh ticket — untouched
        $this->assertNull(ChatMessage::where('ticket_id', $fresh->id)->first());
        $this->assertNull($fresh->fresh()->team_shared_at);

        // Re-running must not produce a second message.
        $this->artisan('tickets:auto-share-uncommented')->assertExitCode(0);
        $this->assertEquals(1, ChatMessage::where('ticket_id', $stale->id)->count());
    }

    public function test_falls_back_to_admin_when_no_assignee(): void
    {
        config(['tickets.auto_share_minutes' => 1]);

        $admin = User::create([
            'name' => 'Boss Admin', 'email' => 'boss@example.com',
            'password' => bcrypt('x'), 'role' => 'admin', 'is_active' => true,
        ]);
        $general = ChatChannel::create([
            'name' => 'General', 'slug' => 'general', 'type' => 'general',
        ]);
        $general->members()->attach([$admin->id]);

        $orphan = Ticket::create([
            'tracking_code' => 'PKR-ORPHAN1',
            'customer_name' => 'C', 'customer_phone' => '999',
            'pickup_address' => 'p', 'delivery_address' => 'd',
            'subject' => 'orphaned', 'priority' => 'normal',
            'status' => 'created', 'source' => 'whatsapp',
        ]);
        $orphan->created_at = now()->subMinutes(2);
        $orphan->save();

        $this->artisan('tickets:auto-share-uncommented')->assertExitCode(0);

        $msg = ChatMessage::where('ticket_id', $orphan->id)->first();
        $this->assertNotNull($msg);
        $this->assertEquals($admin->id, $msg->user_id, 'Should fall back to first admin.');
    }

    private function seedTicket(User $assignee, int $age, string $status = 'created'): Ticket
    {
        $created = now()->subMinutes($age);
        $t = Ticket::create([
            'tracking_code' => 'PKR-' . strtoupper(bin2hex(random_bytes(4))),
            'customer_name' => 'C', 'customer_phone' => '999',
            'pickup_address' => 'p', 'delivery_address' => 'd',
            'subject' => 's', 'priority' => 'normal',
            'status' => $status, 'assigned_to' => $assignee->id,
            'source' => 'slack',
        ]);
        $t->created_at = $created;
        $t->updated_at = $created;
        $t->save();
        return $t->fresh();
    }
}
