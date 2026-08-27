<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('tickets', function (Blueprint $table) {
            // Who is contacting us (Customer / Vendor / Rider / Internal) and
            // what the contact is about — the "Type" and "Issue Category"
            // columns of the support desk's daily ticket log. Kept as plain
            // strings validated against config/tickets.php so the taxonomy can
            // grow without a migration.
            $table->string('contact_type', 32)->nullable()->after('source')->index();
            $table->string('issue_category', 64)->nullable()->after('contact_type')->index();

            // "Escalated To" — the person the ticket was handed up to, distinct
            // from assigned_to (the agent handling it day to day).
            $table->foreignId('escalated_to')->nullable()->after('created_by')->constrained('users')->nullOnDelete();
            $table->timestamp('escalated_at')->nullable()->after('assigned_at');
        });
    }

    public function down(): void
    {
        Schema::table('tickets', function (Blueprint $table) {
            $table->dropConstrainedForeignId('escalated_to');
            $table->dropColumn(['contact_type', 'issue_category', 'escalated_at']);
        });
    }
};
