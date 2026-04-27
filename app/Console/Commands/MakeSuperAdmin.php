<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Hash;

class MakeSuperAdmin extends Command
{
    protected $signature = 'make:super-admin
        {--email= : Email of the user to promote/create}
        {--name= : Display name (only used when creating a new user)}
        {--password= : Plaintext password (omit for an interactive prompt)}';

    protected $description = 'Create or promote a user to the admin role (super-admin).';

    public function handle(): int
    {
        $email = $this->option('email') ?: $this->ask('Email');
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $this->error('Invalid email.');
            return self::INVALID;
        }

        $user = User::where('email', $email)->first();

        $password = $this->option('password');
        if (!$user && !$password) {
            $password = $this->secret('Password (will be hashed before storage)');
        }

        if ($user) {
            $user->role      = 'admin';
            $user->is_active = true;
            if ($password) {
                $user->password = Hash::make($password);
            }
            $user->save();
            $this->info("Promoted {$email} (id={$user->id}) to admin.");
        } else {
            $name = $this->option('name') ?: $this->ask('Display name', 'Super Admin');
            if (!$password) {
                $password = $this->secret('Password (will be hashed before storage)');
            }
            if (strlen($password) < 6) {
                $this->error('Password must be at least 6 characters.');
                return self::INVALID;
            }
            $user = User::create([
                'name'      => $name,
                'email'     => $email,
                'password'  => Hash::make($password),
                'role'      => 'admin',
                'is_active' => true,
            ]);
            $this->info("Created super-admin {$email} (id={$user->id}).");
        }

        return self::SUCCESS;
    }
}
