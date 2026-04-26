<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('delivery_rates', function (Blueprint $table) {
            $table->id();
            $table->string('from_location')->default('Chabahil');
            $table->string('to_location');
            $table->string('service_type', 32);
            $table->decimal('base_rate', 10, 2);
            $table->decimal('base_kg_limit', 6, 2);
            $table->string('additional_kg_mode', 32)->default('flat');
            $table->decimal('additional_kg_rate', 10, 2)->nullable();
            $table->text('areas_covered')->nullable();
            $table->boolean('active')->default(true);
            $table->timestamps();

            $table->index(['to_location', 'service_type']);
        });

        $now = now();
        $seeds = [
            // Inside valley examples — base 100 up to 3 kg, +50 per extra kg
            ['to_location' => 'Boudha',     'service_type' => 'inside_valley', 'base_rate' => 100, 'base_kg_limit' => 3, 'additional_kg_mode' => 'flat',          'additional_kg_rate' => 50,   'areas_covered' => json_encode(['Boudha', 'Jorpati', 'Mahankal'])],
            ['to_location' => 'Kalanki',    'service_type' => 'inside_valley', 'base_rate' => 100, 'base_kg_limit' => 3, 'additional_kg_mode' => 'flat',          'additional_kg_rate' => 50,   'areas_covered' => json_encode(['Kalanki', 'Balkhu', 'Kalimati'])],
            ['to_location' => 'Patan',      'service_type' => 'inside_valley', 'base_rate' => 100, 'base_kg_limit' => 3, 'additional_kg_mode' => 'flat',          'additional_kg_rate' => 50,   'areas_covered' => json_encode(['Patan Dhoka', 'Lagankhel', 'Pulchowk', 'Jawalakhel'])],
            ['to_location' => 'Bhaktapur',  'service_type' => 'inside_valley', 'base_rate' => 100, 'base_kg_limit' => 3, 'additional_kg_mode' => 'flat',          'additional_kg_rate' => 50,   'areas_covered' => json_encode(['Bhaktapur Durbar Square', 'Suryabinayak', 'Thimi'])],

            // Branch delivery examples — base 70 up to 1 kg, additional = base * extra kg
            ['to_location' => 'Pokhara',    'service_type' => 'branch_delivery', 'base_rate' => 70,  'base_kg_limit' => 1, 'additional_kg_mode' => 'base_multiply', 'additional_kg_rate' => null, 'areas_covered' => json_encode(['Lakeside', 'Chipledhunga', 'Mahendrapool'])],
            ['to_location' => 'Chitwan',    'service_type' => 'branch_delivery', 'base_rate' => 70,  'base_kg_limit' => 1, 'additional_kg_mode' => 'base_multiply', 'additional_kg_rate' => null, 'areas_covered' => json_encode(['Bharatpur', 'Narayangadh'])],
            ['to_location' => 'Birgunj',    'service_type' => 'branch_delivery', 'base_rate' => 70,  'base_kg_limit' => 1, 'additional_kg_mode' => 'base_multiply', 'additional_kg_rate' => null, 'areas_covered' => json_encode(['Birgunj Bazaar', 'Adarshanagar'])],
            ['to_location' => 'Biratnagar', 'service_type' => 'branch_delivery', 'base_rate' => 70,  'base_kg_limit' => 1, 'additional_kg_mode' => 'base_multiply', 'additional_kg_rate' => null, 'areas_covered' => json_encode(['Main Road', 'Traffic Chowk'])],

            // Express home delivery examples — base up to 2 kg, +base/2 per extra kg
            ['to_location' => 'Pokhara',    'service_type' => 'express_home',   'base_rate' => 200, 'base_kg_limit' => 2, 'additional_kg_mode' => 'half_base',     'additional_kg_rate' => null, 'areas_covered' => null],
            ['to_location' => 'Chitwan',    'service_type' => 'express_home',   'base_rate' => 180, 'base_kg_limit' => 2, 'additional_kg_mode' => 'half_base',     'additional_kg_rate' => null, 'areas_covered' => null],
            ['to_location' => 'Birgunj',    'service_type' => 'express_home',   'base_rate' => 220, 'base_kg_limit' => 2, 'additional_kg_mode' => 'half_base',     'additional_kg_rate' => null, 'areas_covered' => null],
            ['to_location' => 'Biratnagar', 'service_type' => 'express_home',   'base_rate' => 250, 'base_kg_limit' => 2, 'additional_kg_mode' => 'half_base',     'additional_kg_rate' => null, 'areas_covered' => null],

            // Express branch delivery examples — base up to 2 kg, +base/2 per extra kg
            ['to_location' => 'Pokhara',    'service_type' => 'express_branch', 'base_rate' => 150, 'base_kg_limit' => 2, 'additional_kg_mode' => 'half_base',     'additional_kg_rate' => null, 'areas_covered' => null],
            ['to_location' => 'Chitwan',    'service_type' => 'express_branch', 'base_rate' => 130, 'base_kg_limit' => 2, 'additional_kg_mode' => 'half_base',     'additional_kg_rate' => null, 'areas_covered' => null],
            ['to_location' => 'Birgunj',    'service_type' => 'express_branch', 'base_rate' => 170, 'base_kg_limit' => 2, 'additional_kg_mode' => 'half_base',     'additional_kg_rate' => null, 'areas_covered' => null],
            ['to_location' => 'Biratnagar', 'service_type' => 'express_branch', 'base_rate' => 190, 'base_kg_limit' => 2, 'additional_kg_mode' => 'half_base',     'additional_kg_rate' => null, 'areas_covered' => null],
        ];

        foreach ($seeds as $row) {
            DB::table('delivery_rates')->insert([
                ...$row,
                'from_location' => 'Chabahil',
                'active'        => true,
                'created_at'    => $now,
                'updated_at'    => $now,
            ]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('delivery_rates');
    }
};
