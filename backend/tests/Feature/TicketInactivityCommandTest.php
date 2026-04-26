<?php

namespace Tests\Feature;

use App\Models\Ticket;
use App\Models\TicketLog;
use App\Models\User;
use App\Notifications\TicketInactivitySlackNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class TicketInactivityCommandTest extends TestCase
{
    use RefreshDatabase;

    public function test_alerts_only_silent_open_tickets_and_marks_them_alerted(): void
    {
        Notification::fake();
        config(['services.slack.webhook_url' => 'https://hooks.slack.test/services/x']);
        config(['tickets.inactivity_minutes' => 5]);

        $agent = User::create([
            'name' => 'A', 'email' => 'a@example.com',
            'password' => bcrypt('x'), 'role' => 'agent', 'is_active' => true,
        ]);

        // Quiet ticket — created 10 min ago, no follow-up logs.
        $silent = $this->seedTicket($agent, age: 10);

        // Active ticket — also 10 min old, but somebody commented just now. Should NOT alert.
        $active = $this->seedTicket($agent, age: 10);
        TicketLog::create([
            'ticket_id' => $active->id, 'event' => 'comment',
            'comment'   => 'Spoke with rider, on route.',
        ]);

        // Resolved ticket — 10 min old, status resolved, no alert ever.
        $resolved = $this->seedTicket($agent, age: 10, status: 'resolved');

        // Fresh ticket — 1 min old, not eligible yet.
        $fresh = $this->seedTicket($agent, age: 1);

        $exit = $this->artisan('tickets:check-inactivity')->run();
        $this->assertSame(0, $exit);

        $this->assertNotNull($silent->fresh()->inactivity_alerted_at, 'Silent ticket should be alerted.');
        $this->assertNull($active->fresh()->inactivity_alerted_at, 'Active ticket must not alert.');
        $this->assertNull($resolved->fresh()->inactivity_alerted_at, 'Resolved ticket must not alert.');
        $this->assertNull($fresh->fresh()->inactivity_alerted_at, 'Too-young ticket must not alert.');

        Notification::assertSentOnDemand(
            TicketInactivitySlackNotification::class,
            fn ($n) => $n->ticket->is($silent) && $n->minutes === 5,
        );
        Notification::assertSentOnDemandTimes(TicketInactivitySlackNotification::class, 1);

        // Re-running must not double-alert.
        $beforeTs = $silent->fresh()->inactivity_alerted_at;
        $this->artisan('tickets:check-inactivity')->assertExitCode(0);
        $this->assertEquals($beforeTs, $silent->fresh()->inactivity_alerted_at);
        Notification::assertSentOnDemandTimes(TicketInactivitySlackNotification::class, 1);
    }

    private function seedTicket(User $agent, int $age, string $status = 'created'): Ticket
    {
        $created = now()->subMinutes($age);
        $ticket = Ticket::create([
            'tracking_code' => 'PKR-' . strtoupper(bin2hex(random_bytes(4))),
            'customer_name' => 'C', 'customer_phone' => '999',
            'pickup_address' => 'p', 'delivery_address' => 'd',
            'subject' => 's', 'priority' => 'normal',
            'status' => $status, 'assigned_to' => $agent->id,
            'source' => 'whatsapp',
        ]);
        // Force created_at backwards (Eloquent sets it to now() on create).
        $ticket->created_at = $created;
        $ticket->updated_at = $created;
        $ticket->save();
        return $ticket->fresh();
    }
}
