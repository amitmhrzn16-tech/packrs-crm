<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Vendors, parcels and COD from accounting, and tickets that make themselves
 * from what vendors write on WhatsApp.
 *
 *   automation       one row: the switches, accounting's key, how the last reading went
 *   vendor_figures   each vendor's parcels and COD of the last month
 *   problem_rules    per kind of problem: a ticket or not, how urgent, whose
 *   vendor_problems  what vendors raised, and the ticket it became
 *
 * Everything starts switched off, so deploying this reads nothing and makes no ticket.
 */
return new class extends Migration {
    public function up(): void
    {
        Schema::create('automation', function (Blueprint $table) {
            $table->id();
            $table->boolean('accounting_on')->default(false);
            $table->string('accounting_url')->nullable();
            $table->text('accounting_key')->nullable(); // encrypted
            $table->string('tickets', 10)->default('off'); // off | practice | live
            $table->timestamp('live_since')->nullable();
            $table->boolean('alerts_on')->default(false);  // Slack and mail for automatic tickets
            $table->timestamp('tried_at')->nullable();
            $table->timestamp('figures_read_at')->nullable();
            $table->date('figures_from')->nullable();
            $table->timestamp('groups_read_at')->nullable();
            $table->json('groups_without_a_vendor')->nullable();
            $table->string('problem', 500)->nullable();
            $table->timestamps();
        });
        DB::table('automation')->insert(['created_at' => now(), 'updated_at' => now()]);

        Schema::table('vendors', function (Blueprint $table) {
            // The vendor's name in accounting, in small letters and without the branch.
            $table->string('accounting_name')->nullable()->unique()->after('type');
        });

        Schema::create('vendor_figures', function (Blueprint $table) {
            $table->id();
            $table->foreignId('vendor_id')->unique()->constrained()->cascadeOnDelete();
            $table->unsignedInteger('parcels')->default(0);
            $table->unsignedInteger('cancelled')->default(0);
            $table->unsignedInteger('on_the_way')->default(0);
            $table->unsignedInteger('late')->nullable(); // null: nobody counts it
            $table->decimal('cod_paid', 14, 2)->default(0);
            $table->decimal('cod_on_the_way', 14, 2)->default(0);
            $table->decimal('cod_delivered', 14, 2)->default(0);
            $table->decimal('charges_due', 14, 2)->default(0);
            $table->date('last_parcel_on')->nullable();
            $table->timestamps();
        });

        Schema::create('problem_rules', function (Blueprint $table) {
            $table->id();
            $table->string('kind', 20)->unique();
            $table->boolean('makes_ticket')->default(true);
            $table->string('priority', 10)->default('normal');
            // One person, or whoever of this role has the fewest open tickets.
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('role', 20)->default('agent');
            $table->timestamps();
        });
        foreach ([
            'cod' => ['high', 'manager'], 'damage' => ['high', 'manager'], 'complaint' => ['high', 'manager'],
            'pickup' => ['high', 'agent'], 'where' => ['normal', 'agent'], 'wrong' => ['normal', 'agent'], 'return' => ['normal', 'agent'],
        ] as $kind => [$priority, $role]) {
            DB::table('problem_rules')->insert(['kind' => $kind, 'priority' => $priority, 'role' => $role, 'created_at' => now(), 'updated_at' => now()]);
        }

        Schema::table('tickets', function (Blueprint $table) {
            $table->boolean('automatic')->default(false)->after('source');
            $table->string('kind', 20)->nullable()->index()->after('automatic');
            $table->unsignedInteger('times')->nullable()->after('kind');
            $table->json('parcels')->nullable()->after('times');
            $table->timestamp('said_at')->nullable()->after('parcels');
        });

        Schema::create('vendor_problems', function (Blueprint $table) {
            $table->id();
            // Accounting's own number for a group problem, or the chat message.
            $table->string('outside_id', 80)->unique();
            $table->foreignId('vendor_id')->nullable()->constrained()->cascadeOnDelete();
            $table->string('kind', 20);
            $table->string('via', 10)->default('group'); // group | chat
            $table->unsignedInteger('times')->default(1);
            $table->dateTime('said_at'); // MariaDB would move a timestamp here at every change
            $table->json('parcels')->nullable();
            $table->text('words')->nullable(); // only of a chat with us: a group's words stay on the Mac
            $table->foreignId('ticket_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamp('settled_at')->nullable();
            $table->timestamps();

            $table->index(['settled_at', 'said_at']);
        });

        $perm = DB::table('permissions')->where('key', 'cod.view')->value('id')
            ?? DB::table('permissions')->insertGetId(['key' => 'cod.view', 'module' => 'vendors', 'label' => "See vendors' COD", 'created_at' => now(), 'updated_at' => now()]);
        foreach (DB::table('roles')->whereIn('name', ['admin', 'manager'])->pluck('id') as $role) {
            DB::table('permission_role')->insertOrIgnore(['role_id' => $role, 'permission_id' => $perm]);
        }
    }

    public function down(): void
    {
        $ids = DB::table('permissions')->where('key', 'cod.view')->pluck('id');
        DB::table('permission_role')->whereIn('permission_id', $ids)->delete();
        DB::table('permissions')->whereIn('id', $ids)->delete();
        Schema::dropIfExists('vendor_problems');
        Schema::table('tickets', function (Blueprint $table) {
            $table->dropIndex(['kind']);
            $table->dropColumn(['automatic', 'kind', 'times', 'parcels', 'said_at']);
        });
        Schema::dropIfExists('problem_rules');
        Schema::dropIfExists('vendor_figures');
        Schema::table('vendors', function (Blueprint $table) {
            $table->dropUnique(['accounting_name']);
            $table->dropColumn('accounting_name');
        });
        Schema::dropIfExists('automation');
    }
};
