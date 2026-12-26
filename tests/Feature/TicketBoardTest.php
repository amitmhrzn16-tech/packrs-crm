<?php

namespace Tests\Feature;

use App\Models\Ticket;
use App\Models\TicketLog;
use App\Models\User;
use Database\Seeders\RolesPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** What the board asks of the server when a card is dropped. */
class TicketBoardTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_card_dropped_on_a_step_or_a_person_is_written_down_with_where_it_came_from(): void
    {
        $this->seed(RolesPermissionsSeeder::class);
        Http::preventStrayRequests();
        [$kiran, $rojina] = collect(['Kiran', 'Rojina'])->map(fn ($n) => User::create(['name' => $n, 'email' => "{$n}@example.test", 'password' => 'x', 'role' => 'agent', 'is_active' => true]));
        $ticket = Ticket::create(['tracking_code' => 'TKT-1', 'customer_name' => 'Mint Leaf', 'customer_phone' => '9800000021', 'delivery_address' => '', 'subject' => 'Pickup missed', 'description' => 'x',
            'status' => 'created', 'priority' => 'high', 'automatic' => true, 'kind' => 'pickup', 'assigned_to' => $kiran->id, 'assigned_at' => now()]);
        Sanctum::actingAs($kiran);

        $this->patchJson("/api/tickets/{$ticket->id}", ['status' => 'in_transit'])->assertOk()->assertJsonPath('data.status', 'in_transit');
        $log = TicketLog::where('event', 'status_changed')->sole();
        $this->assertSame(['created', 'in_transit'], [$log->from_value, $log->to_value]);

        $this->postJson("/api/tickets/{$ticket->id}/assign", ['assigned_to' => $rojina->id])->assertOk()->assertJsonPath('data.assignee.name', 'Rojina');
        $this->getJson('/api/tickets?view=active&per_page=5000')->assertOk()->assertJsonPath('meta.per_page', 200);
        Http::assertNothingSent();

        Sanctum::actingAs(User::create(['name' => 'Hari', 'email' => 'hari@example.test', 'password' => 'x', 'role' => 'rider', 'is_active' => true]));
        $this->patchJson("/api/tickets/{$ticket->id}", ['status' => 'created'])->assertForbidden();
    }
}
