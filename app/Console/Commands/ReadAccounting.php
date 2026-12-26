<?php

namespace App\Console\Commands;

use App\Services\Automation\Reader;
use Illuminate\Console\Command;

class ReadAccounting extends Command
{
    protected $signature = 'accounting:read';
    protected $description = 'Read vendors, parcels, COD and WhatsApp problems from accounting, and make the tickets if that is live.';

    public function handle(Reader $reader): int
    {
        $a = $reader->run();
        $this->info($a->accounting_on ? ($a->problem ?? 'Read.') : 'Switched off under Automation.');

        return self::SUCCESS;
    }
}
