<?php

namespace Tests\Feature;

use App\Models\Ticket;
use App\Models\TicketLog;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class TicketIntakeFieldsTest extends TestCase
{
    use RefreshDatabase;

    private function user(string $role, string $email): User
    {
        return User::create([
            'name'      => ucfirst($role) . ' ' . explode('@', $email)[0],
            'email'     => $email,
            'password'  => bcrypt('x'),
            'role'      => $role,
            'is_active' => true,
        ]);
    }

    public function test_options_endpoint_exposes_the_intake_taxonomy(): void
    {
        Sanctum::actingAs($this->user('admin', 'admin@example.com'));

        $this->getJson('/api/tickets/options')
            ->assertOk()
            ->assertJsonPath('data.channels.0.value', 'whatsapp')
            ->assertJsonStructure(['data' => [
                'channels'         => [['value', 'label']],
                'contact_types'    => [['value', 'label']],
                'issue_categories' => [['value', 'label']],
            ]]);
    }

    public function test_ticket_is_created_with_channel_type_category_and_escalation(): void
    {
        $admin   = $this->user('admin', 'admin@example.com');
        $agent   = $this->user('agent', 'agent@example.com');
        $manager = $this->user('manager', 'manager@example.com');
        Sanctum::actingAs($admin);

        $response = $this->postJson('/api/tickets', [
            'customer_name'    => 'Sunita Shrestha',
            'customer_phone'   => '98XXXXXXXX',
            'delivery_address' => 'Baneshwor, Kathmandu',
            'subject'          => 'Parcel #PC10234 has not arrived',
            'description'      => 'Asking why parcel has not arrived, expected yesterday.',
            'source'           => 'whatsapp',
            'contact_type'     => 'customer',
            'issue_category'   => 'delivery_status',
            'assigned_to'      => $agent->id,
            'escalated_to'     => $manager->id,
        ])->assertCreated();

        $response
            ->assertJsonPath('data.channel', 'whatsapp')
            ->assertJsonPath('data.channel_label', 'WhatsApp')
            ->assertJsonPath('data.contact_type', 'customer')
            ->assertJsonPath('data.issue_category_label', 'Delivery status')
            ->assertJsonPath('data.escalated_to.name', $manager->name);

        $ticket = Ticket::firstOrFail();
        $this->assertSame($manager->id, $ticket->escalated_to);
        $this->assertNotNull($ticket->escalated_at);
        $this->assertTrue(
            TicketLog::where('ticket_id', $ticket->id)->where('event', 'escalated')->exists(),
            'Creating an escalated ticket should log an escalation.',
        );
    }

    public function test_unknown_option_values_are_rejected(): void
    {
        Sanctum::actingAs($this->user('admin', 'admin@example.com'));

        $this->postJson('/api/tickets', [
            'customer_name'    => 'Sunita Shrestha',
            'customer_phone'   => '98XXXXXXXX',
            'delivery_address' => 'Baneshwor, Kathmandu',
            'subject'          => 'Parcel not arrived',
            'source'           => 'carrier-pigeon',
            'issue_category'   => 'made-up',
        ])->assertStatus(422)
          ->assertJsonValidationErrors(['source', 'issue_category']);
    }

    public function test_escalation_can_be_changed_and_cleared_from_an_update(): void
    {
        $admin   = $this->user('admin', 'admin@example.com');
        $manager = $this->user('manager', 'manager@example.com');
        Sanctum::actingAs($admin);

        $ticket = Ticket::create([
            'tracking_code'    => Ticket::generateTrackingCode(),
            'customer_name'    => 'Sunita Shrestha',
            'customer_phone'   => '98XXXXXXXX',
            'delivery_address' => 'Baneshwor, Kathmandu',
            'subject'          => 'Parcel not arrived',
            'status'           => 'created',
        ]);

        $this->patchJson("/api/tickets/{$ticket->id}", [
            'escalated_to'   => $manager->id,
            'issue_category' => 'damaged_parcel',
        ])->assertOk()
          ->assertJsonPath('data.escalated_to.id', $manager->id)
          ->assertJsonPath('data.issue_category', 'damaged_parcel');

        $this->assertNotNull($ticket->fresh()->escalated_at);

        $this->patchJson("/api/tickets/{$ticket->id}", ['escalated_to' => null])
            ->assertOk()
            ->assertJsonPath('data.escalated_to', null);

        $ticket->refresh();
        $this->assertNull($ticket->escalated_to);
        $this->assertNull($ticket->escalated_at);
        $this->assertSame(
            2,
            TicketLog::where('ticket_id', $ticket->id)->where('event', 'escalated')->count(),
            'Both the escalation and the clearing should be on the timeline.',
        );
    }

    public function test_board_can_be_filtered_by_channel_and_issue_category(): void
    {
        Sanctum::actingAs($this->user('admin', 'admin@example.com'));

        $base = [
            'customer_name'    => 'Sunita Shrestha',
            'customer_phone'   => '98XXXXXXXX',
            'delivery_address' => 'Baneshwor, Kathmandu',
            'status'           => 'created',
        ];

        $whatsapp = Ticket::create([...$base,
            'tracking_code'  => Ticket::generateTrackingCode(),
            'subject'        => 'WhatsApp delivery chase',
            'source'         => 'whatsapp',
            'issue_category' => 'delivery_status',
        ]);
        Ticket::create([...$base,
            'tracking_code'  => Ticket::generateTrackingCode(),
            'subject'        => 'Phoned-in refund',
            'source'         => 'phone',
            'issue_category' => 'refund_billing',
        ]);

        $this->getJson('/api/tickets?channel=whatsapp')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.tracking_code', $whatsapp->tracking_code);

        $this->getJson('/api/tickets?issue_category=refund_billing')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.issue_category', 'refund_billing');
    }
}
