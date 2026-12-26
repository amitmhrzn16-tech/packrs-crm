<?php

namespace App\Services\Automation;

use App\Models\Automation;
use App\Models\Vendor;
use App\Models\VendorProblem;
use App\Support\ProblemWords;
use Illuminate\Support\Facades\Cache;

/** A known vendor writes to us directly: the same problems, sorted by the same words. */
class DirectMessages
{
    public function __construct(private readonly TicketMaker $tickets) {}

    /** @return bool true when it became a ticket, so the bot's "type ticket" answer would be out of place */
    public function heard(string $from, string $text, ?Vendor $vendor): bool
    {
        $a = Automation::current();
        // Somebody in the middle of the bot's questions is answering those.
        $talking = (Cache::get("bot:conv:whatsapp:{$from}")['step'] ?? 'idle') !== 'idle';
        if ($vendor === null || $a->tickets === Automation::OFF || $talking || in_array(mb_strtolower(trim($text)), ['ticket', 'new ticket', '/ticket', 'cancel', 'stop', 'reset'], true)) {
            return false;
        }
        $made = false;
        foreach (ProblemWords::in($text) as $kind) {
            // WhatsApp delivers a message twice now and then.
            $id = 'chat:'.sha1("{$from}|{$kind}|".mb_strtolower(trim($text)).'|'.now()->format('Y-m-d'));
            $problem = VendorProblem::firstOrCreate(['outside_id' => $id], [
                'vendor_id' => $vendor->id, 'kind' => $kind, 'via' => 'chat', 'said_at' => now(),
                'parcels' => ParcelNumbers::in($text) ?: null, 'words' => mb_substr(trim($text), 0, 1000),
            ]);
            if ($problem->wasRecentlyCreated) {
                $this->tickets->work($a);
            }
            $made = $made || $problem->refresh()->ticket_id !== null;
        }

        return $made;
    }
}
