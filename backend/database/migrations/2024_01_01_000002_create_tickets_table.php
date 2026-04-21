<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('tickets', function (Blueprint $table) {
            $table->id();
            $table->string('tracking_code')->unique();
            $table->string('customer_name');
            $table->string('customer_phone');
            $table->string('customer_email')->nullable();
            $table->text('pickup_address');
            $table->text('delivery_address');

            $table->enum('status', [
                'created',
                'picked_up',
                'in_transit',
                'out_for_delivery',
                'delayed',
                'delivered',
                'resolved',
                'cancelled',
            ])->default('created')->index();

            $table->enum('priority', ['low', 'normal', 'high', 'urgent'])->default('normal')->index();

            $table->text('subject');
            $table->longText('description')->nullable();

            $table->foreignId('assigned_to')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();

            $table->enum('root_cause', [
                'rider_error',
                'traffic',
                'wrong_address',
                'incorrect_phone',
                'damaged_package',
                'customer_unavailable',
                'weather',
                'system_error',
                'other',
            ])->nullable()->index();
            $table->text('resolution_notes')->nullable();

            $table->timestamp('assigned_at')->nullable();
            $table->timestamp('resolved_at')->nullable();
            $table->timestamps();

            $table->index(['status', 'priority']);
            $table->index(['assigned_to', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tickets');
    }
};
