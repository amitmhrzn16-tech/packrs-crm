<?php

namespace Database\Seeders;

use App\Models\ChatChannel;
use App\Models\User;
use Illuminate\Database\Seeder;

class ChatSeeder extends Seeder
{
    public function run(): void
    {
        $general = ChatChannel::updateOrCreate(
            ['slug' => 'general'],
            ['name' => 'General', 'type' => 'general'],
        );

        $userIds = User::where('is_active', true)->pluck('id')->all();
        $general->members()->syncWithoutDetaching($userIds);
    }
}
