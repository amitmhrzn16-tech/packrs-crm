<?php

use Illuminate\Database\Migrations\Migration;

// This migration was superseded by 2026_04_26_090435_create_cache_table.php
// (introduced on main with identical schema). Kept as a no-op so existing
// install records don't break; new installs only run the canonical one.
return new class extends Migration {
    public function up(): void {}
    public function down(): void {}
};
