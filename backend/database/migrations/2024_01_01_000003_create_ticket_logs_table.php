<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('ticket_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('ticket_id')->constrained()->cascadeOnDelete();

            // Polymorphic actor — could be a User, a System job, an external webhook, etc.
            $table->nullableMorphs('actor');

            $table->enum('event', [
                'created',
                'assigned',
                'status_changed',
                'priority_changed',
                'comment',
                'notification_sent',
                'resolved',
                'reopened',
            ])->index();

            $table->string('from_value')->nullable();
            $table->string('to_value')->nullable();
            $table->text('comment')->nullable();
            $table->json('meta')->nullable();

            $table->timestamps();

            $table->index(['ticket_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ticket_logs');
    }
};
