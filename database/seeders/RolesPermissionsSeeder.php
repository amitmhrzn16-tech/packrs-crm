<?php

namespace Database\Seeders;

use App\Models\Permission;
use App\Models\Role;
use Illuminate\Database\Seeder;

class RolesPermissionsSeeder extends Seeder
{
    public function run(): void
    {
        $permissions = [
            ['key' => 'dashboard.view',  'module' => 'dashboard',  'label' => 'View dashboard'],
            ['key' => 'tickets.view',    'module' => 'tickets',    'label' => 'View tickets'],
            ['key' => 'tickets.manage',  'module' => 'tickets',    'label' => 'Create / edit / assign tickets'],
            ['key' => 'vendors.view',    'module' => 'vendors',    'label' => 'View vendors / clients'],
            ['key' => 'vendors.manage',  'module' => 'vendors',    'label' => 'Create / edit vendors'],
            ['key' => 'cod.view',        'module' => 'vendors',    'label' => "See vendors' COD"],
            ['key' => 'analytics.view',  'module' => 'analytics',  'label' => 'View analytics'],
            ['key' => 'team.view',       'module' => 'team',       'label' => 'View team'],
            ['key' => 'team.manage',     'module' => 'team',       'label' => 'Create / edit team members'],
            ['key' => 'todos.view',      'module' => 'todos',      'label' => 'View own to-do list'],
            ['key' => 'todos.manage',    'module' => 'todos',      'label' => 'Assign to-dos to users'],
            ['key' => 'todos.report',    'module' => 'todos',      'label' => 'View to-do completion report'],
            ['key' => 'rates.view',      'module' => 'rates',      'label' => 'View rate calculator'],
            ['key' => 'rates.manage',    'module' => 'rates',      'label' => 'Create / edit / bulk-upload delivery rates'],
            ['key' => 'settings.view',   'module' => 'settings',   'label' => 'View settings'],
            ['key' => 'settings.manage', 'module' => 'settings',   'label' => 'Manage settings and roles'],
        ];

        foreach ($permissions as $p) {
            Permission::updateOrCreate(['key' => $p['key']], $p);
        }

        $baseline = [
            'admin' => [
                'label' => 'Administrator',
                'description' => 'Full access to all modules.',
                'is_system' => true,
                'permissions' => Permission::pluck('key')->all(),
            ],
            'manager' => [
                'label' => 'Manager',
                'description' => 'Ops manager — manages tickets, vendors and to-dos.',
                'is_system' => true,
                'permissions' => [
                    'dashboard.view', 'tickets.view', 'tickets.manage',
                    'vendors.view', 'vendors.manage', 'cod.view', 'analytics.view',
                    'team.view', 'todos.view', 'todos.manage', 'todos.report',
                    'rates.view', 'rates.manage',
                ],
            ],
            'agent' => [
                'label' => 'Agent',
                'description' => 'Front-line agent — works on assigned tickets and to-dos.',
                'is_system' => true,
                'permissions' => [
                    'dashboard.view', 'tickets.view', 'tickets.manage',
                    'vendors.view', 'todos.view',
                    'rates.view',
                ],
            ],
            'rider' => [
                'label' => 'Rider',
                'description' => 'Delivery rider — minimal access.',
                'is_system' => true,
                'permissions' => ['dashboard.view', 'tickets.view', 'todos.view'],
            ],
        ];

        foreach ($baseline as $name => $attrs) {
            $role = Role::updateOrCreate(
                ['name' => $name],
                ['label' => $attrs['label'], 'description' => $attrs['description'], 'is_system' => $attrs['is_system']],
            );
            $ids = Permission::whereIn('key', $attrs['permissions'])->pluck('id');
            $role->permissions()->sync($ids);
        }

        // Backfill existing users' role_id from the enum role column.
        \App\Models\User::query()->whereNull('role_id')->each(function ($user) {
            $r = Role::where('name', $user->role)->first();
            if ($r) {
                $user->role_id = $r->id;
                $user->saveQuietly();
            }
        });
    }
}
