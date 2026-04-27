<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        $now = now();

        $existing = DB::table('roles')->where('name', 'super_admin')->first();
        if (!$existing) {
            $existing = (object) [
                'id' => DB::table('roles')->insertGetId([
                    'name'        => 'super_admin',
                    'label'       => 'Super Admin',
                    'description' => 'Full unrestricted access to every module and setting.',
                    'is_system'   => true,
                    'created_at'  => $now,
                    'updated_at'  => $now,
                ]),
            ];
        }

        // Attach every permission currently in the table to the super_admin role.
        $permissionIds = DB::table('permissions')->pluck('id');
        foreach ($permissionIds as $pid) {
            $alreadyLinked = DB::table('permission_role')
                ->where('role_id', $existing->id)
                ->where('permission_id', $pid)
                ->exists();
            if (!$alreadyLinked) {
                DB::table('permission_role')->insert([
                    'role_id'       => $existing->id,
                    'permission_id' => $pid,
                ]);
            }
        }
    }

    public function down(): void
    {
        $role = DB::table('roles')->where('name', 'super_admin')->first();
        if ($role) {
            DB::table('permission_role')->where('role_id', $role->id)->delete();
            DB::table('roles')->where('id', $role->id)->delete();
        }
    }
};
