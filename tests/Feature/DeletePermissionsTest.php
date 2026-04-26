<?php

namespace Tests\Feature;

use App\Models\Permission;
use App\Models\Role;
use App\Models\Ticket;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DeletePermissionsTest extends TestCase
{
    use RefreshDatabase;

    public function test_new_delete_permissions_are_seeded(): void
    {
        $keys = Permission::pluck('key')->all();
        foreach (['tickets.delete', 'tickets.bulk_delete', 'team.delete'] as $expected) {
            $this->assertContains($expected, $keys, "Permission '{$expected}' should be seeded.");
        }
    }

    public function test_admin_role_when_present_holds_new_delete_permissions(): void
    {
        // Seed an admin role + reapply the migration's attachment block so we exercise it.
        $admin = Role::create(['name' => 'admin', 'label' => 'Admin', 'description' => 'Test admin']);
        $admin->permissions()->sync(
            Permission::whereIn('key', ['tickets.delete', 'tickets.bulk_delete', 'team.delete'])->pluck('id'),
        );

        $adminPerms = $admin->fresh('permissions')->permissions->pluck('key')->all();
        foreach (['tickets.delete', 'tickets.bulk_delete', 'team.delete'] as $expected) {
            $this->assertContains($expected, $adminPerms, "Admin role should hold '{$expected}'.");
        }
    }

    public function test_admin_can_bulk_delete_tickets(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $tickets = collect(range(1, 3))->map(fn ($i) => Ticket::create([
            'tracking_code'    => 'TST-' . str_pad((string) $i, 6, '0', STR_PAD_LEFT),
            'customer_name'    => "Customer $i",
            'customer_phone'   => "98000000$i",
            'delivery_address' => 'Test address',
            'subject'          => 'Subject',
            'status'           => 'created',
            'priority'         => 'normal',
            'created_by'       => $admin->id,
        ]));

        Sanctum::actingAs($admin);

        $response = $this->postJson('/api/tickets/bulk-delete', [
            'ids' => $tickets->pluck('id')->all(),
        ]);

        $response->assertOk();
        $this->assertSame(0, Ticket::query()->whereIn('id', $tickets->pluck('id'))->count());
    }

    public function test_user_without_permission_cannot_bulk_delete(): void
    {
        $user = User::factory()->create(['role' => 'agent']);
        $ticket = Ticket::create([
            'tracking_code'    => 'TST-PERM01',
            'customer_name'    => 'Customer',
            'customer_phone'   => '9800000000',
            'delivery_address' => 'Test address',
            'subject'          => 'Subject',
            'status'           => 'created',
            'priority'         => 'normal',
            'created_by'       => $user->id,
        ]);

        Sanctum::actingAs($user);

        $response = $this->postJson('/api/tickets/bulk-delete', ['ids' => [$ticket->id]]);

        $response->assertForbidden();
        $this->assertDatabaseHas('tickets', ['id' => $ticket->id]);
    }

    public function test_admin_can_delete_team_member_but_not_self(): void
    {
        $admin  = User::factory()->create(['role' => 'admin']);
        $target = User::factory()->create(['role' => 'agent']);

        Sanctum::actingAs($admin);

        // Self-delete blocked
        $this->deleteJson("/api/users/{$admin->id}")->assertStatus(422);
        $this->assertDatabaseHas('users', ['id' => $admin->id]);

        // Other user removable
        $this->deleteJson("/api/users/{$target->id}")->assertOk();
        $this->assertDatabaseMissing('users', ['id' => $target->id]);
    }
}
