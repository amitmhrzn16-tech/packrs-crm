<?php

namespace Database\Seeders;

use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class AdminUserSeeder extends Seeder
{
    /**
     * Ensures admin@packrs.co exists as a super-admin with full module access.
     *
     * Idempotent. Safe to run on every deploy: it will create the user the first
     * time and only update fields on subsequent runs (without resetting the
     * password unless ADMIN_SEED_PASSWORD changes).
     *
     * Password sources, in order:
     *   1. ADMIN_SEED_PASSWORD env var  (recommended on the server)
     *   2. fallback "ChangeMe!123"      (must be rotated on first login)
     *
     * Run on the server with:
     *   php artisan db:seed --class=AdminUserSeeder
     */
    public function run(): void
    {
        $email     = 'admin@packrs.co';
        $password  = env('ADMIN_SEED_PASSWORD', 'ChangeMe!123');
        $adminRole = Role::where('name', 'admin')->first();

        $user = User::where('email', $email)->first();

        if ($user) {
            $user->name      = $user->name ?: 'Packrs Admin';
            $user->role      = 'admin';
            $user->is_active = true;
            if ($adminRole) {
                $user->role_id = $adminRole->id;
            }
            // Only reset the password if the env override is supplied — never
            // overwrite a working password with the fallback default on subsequent runs.
            if (env('ADMIN_SEED_PASSWORD') !== null) {
                $user->password = Hash::make($password);
            }
            $user->save();
            $this->command?->info("AdminUserSeeder: refreshed {$email} (id={$user->id}).");
        } else {
            $user = User::create([
                'name'      => 'Packrs Admin',
                'email'     => $email,
                'password'  => Hash::make($password),
                'role'      => 'admin',
                'role_id'   => $adminRole?->id,
                'is_active' => true,
            ]);
            $this->command?->info("AdminUserSeeder: created {$email} (id={$user->id}).");
            if (env('ADMIN_SEED_PASSWORD') === null) {
                $this->command?->warn('AdminUserSeeder: using fallback password "ChangeMe!123" — change it on first login or set ADMIN_SEED_PASSWORD before deploy.');
            }
        }
    }
}
