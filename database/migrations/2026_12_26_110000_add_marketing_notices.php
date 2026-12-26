<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** What the marketing system tells the support team. Off until an admin makes its key and switches it on. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('automation', function (Blueprint $table) {
            $table->boolean('marketing_on')->default(false);
            $table->string('marketing_key', 64)->nullable(); // only its hash is kept
            $table->timestamp('marketing_heard_at')->nullable();
        });
        Schema::create('marketing_notices', function (Blueprint $table) {
            $table->id();
            $table->string('notice_id', 100)->unique(); // marketing's own, the same when it tries again
            $table->string('event', 60)->index();
            $table->string('title');
            $table->text('body')->nullable();
            $table->foreignId('vendor_id')->nullable()->constrained('vendors')->nullOnDelete();
            $table->string('vendor_name')->nullable();
            $table->boolean('urgent')->default(false);
            $table->string('sent_by')->nullable();
            $table->string('url', 500)->nullable();
            $table->timestamp('happened_at')->index();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('marketing_notices');
        Schema::table('automation', fn (Blueprint $table) => $table->dropColumn(['marketing_on', 'marketing_key', 'marketing_heard_at']));
    }
};
