<?php

namespace App\Services\Automation;

use App\Models\Automation;
use App\Models\ProblemRule;
use App\Models\Ticket;
use App\Models\TicketLog;
use App\Models\User;
use App\Models\VendorProblem;
use App\Services\TicketAssignmentService;
use App\Support\ProblemWords;
use Illuminate\Support\Facades\DB;

/**
 * Turns what a vendor raised into a ticket with somebody on it.
 *
 * One vendor has one open ticket per kind: what it raises again goes onto that
 * one. Nothing here writes to a vendor.
 */
class TicketMaker
{
    public function __construct(private readonly TicketAssignmentService $assignments) {}

    /** @return int how many problems found their ticket */
    public function work(Automation $a): int
    {
        if ($a->tickets !== Automation::LIVE || $a->live_since === null) {
            return 0;
        }
        $rules = ProblemRule::with('user')->where('makes_ticket', true)->get()->keyBy('kind');
        // What was raised before it went live is history: nobody wants a hundred old tickets at once.
        $new = VendorProblem::open()->with('vendor')->whereNotNull('vendor_id')->whereIn('kind', $rules->keys())
            ->where('said_at', '>=', $a->live_since)->orderBy('said_at')->orderBy('id')->get();
        foreach ($new as $problem) {
            $this->ticketFor($problem, $rules[$problem->kind], null, $a->alerts_on);
        }

        return $new->count();
    }

    public function ticketFor(VendorProblem $problem, ?ProblemRule $rule = null, ?User $by = null, bool $alerts = false): ?Ticket
    {
        $rule ??= ProblemRule::with('user')->firstOrCreate(['kind' => $problem->kind]);

        return DB::transaction(function () use ($problem, $rule, $by, $alerts) {
            $problem = VendorProblem::with('vendor')->lockForUpdate()->find($problem->id);
            if ($problem === null || $problem->vendor === null || $problem->ticket_id !== null) {
                return $problem?->ticket;
            }
            $ticket = $this->sameTicket($problem);
            $fresh = $ticket === null;
            if ($fresh) {
                $ticket = $this->make($problem, $rule, $alerts);
            }
            $problem->update(['ticket_id' => $ticket->id]);

            if (! $fresh && $ticket->status !== 'resolved') {
                $numbers = ParcelNumbers::from(array_merge($ticket->parcels ?? [], $problem->parcels ?? []));
                $added = array_values(array_diff($numbers, $ticket->parcels ?? []));
                $ticket->update(['times' => ($ticket->times ?? 0) + $problem->times, 'said_at' => $problem->said_at->max($ticket->said_at ?? $problem->said_at), 'parcels' => $numbers ?: null]);
                $this->log($ticket, 'comment', 'Raised again '.$this->where($problem).'.'.($added ? ' New parcels: '.implode(', ', $added).'.' : '').($problem->words ? "\n\n\"{$problem->words}\"" : ''));
            }
            if ($fresh) {
                $this->log($ticket, 'created', $by ? "Made from a WhatsApp problem by {$by->name}" : 'Made by itself from WhatsApp', 'created');
                if ($who = $rule->pick()) {
                    $ticket = $this->assignments->assign($ticket, $who->id, $by);
                }
            }

            return $ticket;
        });
    }

    /** The open one, or one that was resolved after this was said: the reading comes some hours late. */
    private function sameTicket(VendorProblem $p): ?Ticket
    {
        return Ticket::query()->where('automatic', true)->where('vendor_id', $p->vendor_id)->where('kind', $p->kind)
            ->where(fn ($q) => $q->whereNotIn('status', ['resolved', 'cancelled'])->orWhere(fn ($q) => $q->where('status', 'resolved')->where('resolved_at', '>=', $p->said_at)))
            ->orderByRaw("CASE WHEN status = 'resolved' THEN 1 ELSE 0 END")->latest('id')->lockForUpdate()->first();
    }

    private function make(VendorProblem $p, ProblemRule $rule, bool $alerts): Ticket
    {
        $quiet = $alerts ? [] : ['sla_alerted_at' => now(), 'inactivity_alerted_at' => now(), 'team_shared_at' => now()];

        return Ticket::create([
            'tracking_code' => Ticket::generateTrackingCode(), 'source' => $p->via === 'group' ? 'whatsapp_group' : 'whatsapp', 'automatic' => true,
            'vendor_id' => $p->vendor_id, 'customer_name' => $p->vendor->name, 'customer_phone' => $p->vendor->phone, 'delivery_address' => '',
            'subject' => ProblemWords::KINDS[$p->kind], 'priority' => $rule->priority, 'status' => 'created',
            'kind' => $p->kind, 'times' => $p->times, 'said_at' => $p->said_at, 'parcels' => $p->parcels,
            'description' => "{$p->vendor->name} raised this ".$this->where($p).'.'
                .($p->words ? "\n\n\"{$p->words}\"" : ' Open the group to read what was written.'),
        ] + $quiet);
    }

    private function where(VendorProblem $p): string
    {
        $times = $p->times > 1 ? "{$p->times} times " : '';
        $when = $p->said_at->copy()->setTimezone(config('services.accounting.timezone'))->format('j M, g:i A');

        return $times.($p->via === 'group' ? 'in its WhatsApp group' : 'in its chat with us').', '.($p->times > 1 ? 'the last one ' : '')."on {$when}";
    }

    private function log(Ticket $ticket, string $event, string $words, ?string $to = null): void
    {
        TicketLog::create(['ticket_id' => $ticket->id, 'event' => $event, 'to_value' => $to, 'comment' => $words, 'meta' => ['automatic' => true]]);
    }
}
