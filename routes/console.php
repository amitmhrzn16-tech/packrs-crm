<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Run every minute when `php artisan schedule:work` is running.
Schedule::command('accounting:read')->everyTenMinutes()->withoutOverlapping(15);
Schedule::command('tickets:check-sla')->everyMinute()->withoutOverlapping();
Schedule::command('tickets:check-inactivity')->everyMinute()->withoutOverlapping();
Schedule::command('tickets:auto-share-uncommented')->everyMinute()->withoutOverlapping();
