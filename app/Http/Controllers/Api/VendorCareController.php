<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Automation;
use App\Models\ProblemRule;
use App\Models\Ticket;
use App\Models\Vendor;
use App\Models\VendorProblem;
use App\Services\Automation\Accounting;
use App\Services\Automation\ParcelNumbers;
use App\Services\Automation\TicketMaker;
use App\Support\ProblemWords;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

/** What the team sees of accounting beside a vendor and a ticket, and the problems that wait for a ticket. */
class VendorCareController extends Controller
{
    private const SHOWN_DAYS = 7;

    public function vendor(Request $request, Vendor $vendor): JsonResponse
    {
        abort_unless($request->user()->hasPermission('vendors.view') || $request->user()->hasPermission('tickets.view'), 403);

        return response()->json([
            'figures' => $vendor->figures?->forPerson($request->user()),
            'read_at' => Automation::current()->figures_read_at?->toIso8601String(),
            'problems' => $this->rows(VendorProblem::open()->where('vendor_id', $vendor->id)),
        ]);
    }

    public function problems(Request $request): JsonResponse
    {
        abort_unless($request->user()->hasPermission('tickets.view'), 403);

        return response()->json(['tickets' => Automation::current()->tickets, 'data' => $this->rows(VendorProblem::open())]);
    }

    /** Somebody makes the ticket by hand, for instance while it only practises. */
    public function ticket(Request $request, VendorProblem $problem, TicketMaker $maker): JsonResponse
    {
        abort_unless($request->user()->canManageTickets(), 403);
        abort_if($problem->vendor_id === null, 422, 'This problem has no vendor here yet.');

        return response()->json(['ticket_id' => $maker->ticketFor($problem, null, $request->user())->id]);
    }

    public function settle(Request $request, VendorProblem $problem): JsonResponse
    {
        abort_unless($request->user()->canManageTickets(), 403);
        $problem->update(['settled_at' => now()]);

        return response()->json(['message' => 'Settled.']);
    }

    /** Where a ticket's parcels are now, asked of accounting while somebody looks. */
    public function ticketParcels(Request $request, Ticket $ticket, Accounting $accounting): JsonResponse
    {
        abort_unless($request->user()->hasPermission('tickets.view'), 403);

        return $this->parcels($request, $ticket->parcels ?? [], $accounting);
    }

    public function find(Request $request, Accounting $accounting): JsonResponse
    {
        abort_unless($request->user()->hasPermission('tickets.view'), 403);
        $numbers = ParcelNumbers::from(preg_split('/[\s,]+/', strtoupper((string) $request->string('numbers'))));
        abort_if($numbers === [], 422, 'Type a parcel number: eight letters and digits, like OZLDI9MH.');

        return $this->parcels($request, $numbers, $accounting);
    }

    private function parcels(Request $request, array $numbers, Accounting $accounting): JsonResponse
    {
        $a = Automation::current();
        if ($numbers === [] || ! $a->accounting_on) {
            return response()->json(['parcels' => [], 'unknown' => $numbers, 'problem' => $numbers === [] ? null : 'The link to accounting is switched off.']);
        }
        try {
            $found = $accounting->parcels($a, $numbers);
        } catch (RuntimeException $e) {
            return response()->json(['parcels' => [], 'unknown' => $numbers, 'problem' => $e->getMessage()]);
        }
        if (! $request->user()->hasPermission('cod.view')) {
            $found = array_map(fn (array $p) => array_diff_key($p, ['cod' => 1]), $found);
        }

        return response()->json(['parcels' => $found, 'unknown' => array_values(array_diff($numbers, array_column($found, 'number'))), 'problem' => null]);
    }

    private function rows($query): array
    {
        $rules = ProblemRule::with('user')->get()->keyBy('kind');
        $who = $rules->map(fn (ProblemRule $r) => $r->makes_ticket ? $r->pick()?->name : null);

        return $query->with('vendor:id,name,phone')->where('said_at', '>=', now()->subDays(self::SHOWN_DAYS))->latest('said_at')->limit(100)->get()
            ->map(fn (VendorProblem $p) => [
                'id' => $p->id, 'kind' => $p->kind, 'label' => ProblemWords::KINDS[$p->kind] ?? $p->kind, 'via' => $p->via, 'times' => $p->times,
                'said_at' => $p->said_at->toIso8601String(), 'parcels' => $p->parcels ?? [], 'words' => $p->words,
                'vendor' => $p->vendor ? ['id' => $p->vendor->id, 'name' => $p->vendor->name] : null,
                'priority' => $rules[$p->kind]->priority ?? 'normal', 'would_go_to' => $who[$p->kind] ?? null,
            ])->all();
    }
}
