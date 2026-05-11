<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        $now = now();
        $perms = [
            ['key' => 'rates.view',   'module' => 'rates', 'label' => 'View rate calculator'],
            ['key' => 'rates.manage', 'module' => 'rates', 'label' => 'Create / edit / bulk-upload delivery rates'],
        ];

        foreach ($perms as $row) {
            $existing = DB::table('permissions')->where('key', $row['key'])->first();
            if ($existing) continue;

            DB::table('permissions')->insert([
                ...$row,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }

        $adminRole = DB::table('roles')->where('name', 'admin')->first();
        if ($adminRole) {
            $newIds = DB::table('permissions')
                ->whereIn('key', ['rates.view', 'rates.manage'])
                ->pluck('id');

            foreach ($newIds as $pid) {
                $exists = DB::table('permission_role')
                    ->where('role_id', $adminRole->id)
                    ->where('permission_id', $pid)
                    ->exists();
                if (!$exists) {
                    DB::table('permission_role')->insert([
                        'role_id'       => $adminRole->id,
                        'permission_id' => $pid,
                    ]);
                }
            }
        }
    }

    public function down(): void
    {
        $ids = DB::table('permissions')
            ->whereIn('key', ['rates.view', 'rates.manage'])
            ->pluck('id');

        DB::table('permission_role')->whereIn('permission_id', $ids)->delete();
        DB::table('permissions')->whereIn('id', $ids)->delete();
    }
};
