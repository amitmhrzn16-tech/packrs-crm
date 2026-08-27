<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    /**
     * ticket_logs.event is an enum; escalations need their own entry so the
     * activity timeline can tell them apart from ordinary status changes.
     */
    private const EVENTS = [
        'created',
        'assigned',
        'status_changed',
        'priority_changed',
        'comment',
        'notification_sent',
        'resolved',
        'reopened',
        'escalated',
    ];

    public function up(): void
    {
        $this->setEvents(self::EVENTS);
    }

    public function down(): void
    {
        $this->setEvents(array_values(array_diff(self::EVENTS, ['escalated'])));
    }

    private function setEvents(array $events): void
    {
        Schema::table('ticket_logs', function (Blueprint $table) use ($events) {
            $table->enum('event', $events)->change();
        });
    }
};
