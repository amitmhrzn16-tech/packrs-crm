<?php

namespace App\Services\Automation;

use App\Models\Automation;
use App\Models\Vendor;
use App\Models\VendorFigure;
use App\Models\VendorProblem;
use App\Support\Phone;
use App\Support\ProblemWords;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/** Brings accounting's vendors, their figures and their group problems in here. */
class Reader
{
    public function __construct(private readonly Accounting $accounting, private readonly TicketMaker $tickets) {}

    public function run(): Automation
    {
        $a = Automation::current();
        if (! $a->accounting_on) {
            return $a;
        }
        $lock = Cache::lock('automation:read', 120);
        if (! $lock->get()) {
            return $a;
        }
        try {
            $a->update(['tried_at' => now()]);
            $answer = $this->accounting->vendors($a);
            $new = ['problem' => $answer['problem'] ?? null];
            if (($answer['read_at'] ?? null) !== null) {
                $this->keep($answer['vendors']);
                $new += ['figures_read_at' => $this->time($answer['read_at']), 'figures_from' => $answer['from'] ?? null];
            } else {
                // It reads the DMS only after the first ask.
                $new['problem'] ??= 'Accounting is reading the DMS for the first time. The figures come within the hour.';
            }
            $groups = (array) ($answer['groups'] ?? []);
            $this->problems((array) ($groups['list'] ?? []));
            $a->update($new + [
                'groups_read_at' => $this->time($groups['read_at'] ?? null) ?? $a->groups_read_at,
                'groups_without_a_vendor' => array_slice(array_map('strval', (array) ($groups['groups_without_a_vendor'] ?? [])), 0, 100),
            ]);
            $this->tickets->work($a);
        } catch (RuntimeException $e) {
            $a->update(['problem' => mb_substr($e->getMessage(), 0, 500)]);
        } finally {
            $lock->release();
        }

        return $a->refresh();
    }

    public static function nameKey(string $name): string
    {
        return mb_substr(mb_strtolower(trim((string) preg_replace(['/\s*\([^()]*\)\s*$/u', '/\s+/u'], ['', ' '], trim($name)))), 0, 255);
    }

    /** What somebody typed here stays. Accounting only fills what is empty, and adds the vendors missing here. */
    private function keep(array $lines): void
    {
        DB::transaction(function () use ($lines) {
            $all = Vendor::query()->get(['id', 'name', 'phone', 'accounting_name']);
            $linked = $all->whereNotNull('accounting_name')->keyBy('accounting_name');
            $loose = $all->whereNull('accounting_name');
            // A name or a number that two share decides nothing.
            $only = fn ($by) => $loose->groupBy($by)->filter(fn ($same, $k) => $k !== '' && $same->count() === 1)->map->first();
            $byName = $only(fn (Vendor $v) => self::nameKey($v->name));
            $byPhone = $only(fn (Vendor $v) => Phone::canonical($v->phone) ?? '');

            $kept = [];
            foreach ($lines as $line) {
                $name = trim((string) ($line['name'] ?? ''));
                $key = self::nameKey($name);
                if ($key === '' || isset($kept[$key])) {
                    continue;
                }
                $phone = Phone::canonical($line['phone'] ?? null);
                $vendor = $linked[$key] ?? $byName[$key] ?? ($phone ? $byPhone[$phone] ?? null : null);
                if ($vendor !== null && $vendor->accounting_name !== null && $vendor->accounting_name !== $key) {
                    $vendor = null; // taken by another line of this same answer
                }
                $vendor ??= new Vendor(['type' => 'vendor', 'name' => mb_substr($name, 0, 255), 'phone' => $phone ?? '']);
                $vendor->accounting_name = $key;
                if (blank($vendor->phone) && $phone) {
                    $vendor->phone = $phone;
                }
                $vendor->save();
                $kept[$key] = $vendor->id;
                VendorFigure::updateOrCreate(['vendor_id' => $vendor->id], [
                    'parcels' => (int) ($line['parcels'] ?? 0), 'cancelled' => (int) ($line['cancelled'] ?? 0), 'on_the_way' => (int) ($line['on_the_way'] ?? 0),
                    'late' => isset($line['late']) ? (int) $line['late'] : null,
                    'cod_paid' => (float) ($line['cod_paid'] ?? 0), 'cod_on_the_way' => (float) ($line['cod_on_the_way'] ?? 0),
                    'cod_delivered' => (float) ($line['cod_delivered'] ?? 0), 'charges_due' => (float) ($line['charges_due'] ?? 0),
                    'last_parcel_on' => $line['last_parcel_on'] ?? null,
                ]);
            }
            // Accounting lists every vendor of the month. One that left the list has no figures any more, and stays a vendor.
            if ($kept !== []) {
                VendorFigure::query()->whereNotIn('vendor_id', array_values($kept))->delete();
            }
        });
    }

    private function problems(array $list): void
    {
        $vendors = Vendor::query()->whereNotNull('accounting_name')->pluck('id', 'accounting_name');
        foreach ($list as $p) {
            $said = $this->time($p['said_at'] ?? null);
            if (! isset($p['id'], $p['vendor'], ProblemWords::KINDS[$p['kind'] ?? '']) || $said === null) {
                continue;
            }
            VendorProblem::updateOrCreate(['outside_id' => 'group:'.mb_substr((string) $p['id'], 0, 60)], [
                'vendor_id' => $vendors[self::nameKey((string) $p['vendor'])] ?? null, 'kind' => $p['kind'], 'via' => 'group',
                'times' => max(1, min(999, (int) ($p['times'] ?? 1))), 'said_at' => $said,
                'parcels' => ParcelNumbers::from((array) ($p['parcels'] ?? [])) ?: null,
            ]);
        }
    }

    private function time(mixed $iso): ?Carbon
    {
        try {
            return is_string($iso) && $iso !== '' ? Carbon::parse($iso)->setTimezone(config('app.timezone')) : null;
        } catch (\Throwable) {
            return null;
        }
    }
}
