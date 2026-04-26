<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('ticket_statuses', function (Blueprint $table) {
            $table->id();
            $table->string('key', 64)->unique();
            $table->string('label');
            $table->string('color', 32)->default('slate');
            $table->unsignedInteger('position')->default(0);
            $table->boolean('is_system')->default(false);
            $table->timestamps();
        });

        $seeds = [
            ['key' => 'created',          'label' => 'Created',          'color' => 'slate',   'is_system' => true],
            ['key' => 'picked_up',        'label' => 'Picked up',        'color' => 'blue',    'is_system' => true],
            ['key' => 'in_transit',       'label' => 'In transit',       'color' => 'indigo',  'is_system' => true],
            ['key' => 'out_for_delivery', 'label' => 'Out for delivery', 'color' => 'violet',  'is_system' => true],
            ['key' => 'delayed',          'label' => 'Delayed',          'color' => 'amber',   'is_system' => true],
            ['key' => 'delivered',        'label' => 'Delivered',        'color' => 'emerald', 'is_system' => true],
            ['key' => 'resolved',         'label' => 'Resolved',         'color' => 'green',   'is_system' => true],
            ['key' => 'cancelled',        'label' => 'Cancelled',        'color' => 'red',     'is_system' => true],
        ];

        $now = now();
        foreach ($seeds as $i => $row) {
            DB::table('ticket_statuses')->insert([
                ...$row,
                'position'   => $i,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('ticket_statuses');
    }
};
