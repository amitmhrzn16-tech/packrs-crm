<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('staff_performance', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->date('period_date');

            $table->unsignedInteger('tickets_assigned')->default(0);
            $table->unsignedInteger('tickets_resolved')->default(0);
            $table->unsignedInteger('tickets_escalated')->default(0);

            // Avg. resolution time in minutes for the period.
            $table->unsignedInteger('avg_resolution_minutes')->default(0);
            // First response time avg in minutes.
            $table->unsignedInteger('avg_first_response_minutes')->default(0);

            $table->decimal('csat_score', 4, 2)->nullable();
            $table->timestamps();

            $table->unique(['user_id', 'period_date']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('staff_performance');
    }
};
