<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('vendors', function (Blueprint $table) {
            $table->id();
            $table->enum('type', ['vendor', 'client'])->default('vendor')->index();
            $table->string('name')->index();       // short / display name
            $table->string('full_name')->nullable();
            $table->string('phone');
            $table->string('email')->nullable();
            $table->text('address')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->index(['name', 'phone']);
        });

        Schema::table('tickets', function (Blueprint $table) {
            $table->foreignId('vendor_id')->nullable()->after('customer_email')->constrained()->nullOnDelete();
            $table->timestamp('sla_alerted_at')->nullable()->after('resolved_at');
        });
    }

    public function down(): void
    {
        Schema::table('tickets', function (Blueprint $table) {
            $table->dropConstrainedForeignId('vendor_id');
            $table->dropColumn('sla_alerted_at');
        });
        Schema::dropIfExists('vendors');
    }
};
