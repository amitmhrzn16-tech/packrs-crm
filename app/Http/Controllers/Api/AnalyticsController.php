<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Ticket;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class AnalyticsController extends Controller
{
    /**
     * High-level KPIs: total, resolved, resolution %, avg resolution time (minutes).
     * Supports ?from=YYYY-MM-DD&to=YYYY-MM-DD for period filtering.
     */
    public function summary(Request $request): JsonResponse
    {
        [$from, $to] = $this->range($request);

        $total        = Ticket::whereBetween('created_at', [$from, $to])->count();
        $resolved     = Ticket::whereBetween('created_at', [$from, $to])->where('status', 'resolved')->count();
        $open         = Ticket::whereBetween('created_at', [$from, $to])->whereNotIn('status', ['resolved', 'cancelled'])->count();
        $urgent       = Ticket::whereBetween('created_at', [$from, $to])->where('priority', 'urgent')->whereNotIn('status', ['resolved', 'cancelled'])->count();

        $resolutionPct = $total > 0 ? round(($resolved / $total) * 100, 2) : 0.0;

        $resolvedPairs = Ticket::whereBetween('created_at', [$from, $to])
            ->whereNotNull('resolved_at')
            ->get(['created_at', 'resolved_at']);

        $avgMinutes = $resolvedPairs->count() > 0
            ? (int) round($resolvedPairs->avg(fn ($t) => $t->created_at->diffInMinutes($t->resolved_at)))
            : 0;

        return response()->json([
            'period' => [
                'from' => $from->toDateString(),
                'to'   => $to->toDateString(),
            ],
            'stats' => [
                'total_tickets'          => $total,
                'resolved_tickets'       => $resolved,
                'open_tickets'           => $open,
                'urgent_tickets'         => $urgent,
                'resolution_percent'     => $resolutionPct,
                'avg_resolution_minutes' => $avgMinutes,
                'avg_resolution_human'   => $this->humanizeMinutes($avgMinutes),
            ],
        ]);
    }

    /**
     * Per-staff performance: resolved count + avg resolution time for the bar chart.
     */
    public function staffPerformance(Request $request): JsonResponse
    {
        [$from, $to] = $this->range($request);

        $users = User::query()
            ->whereIn('role', ['agent', 'manager'])
            ->where('is_active', true)
            ->with(['assignedTickets' => function ($q) use ($from, $to) {
                $q->whereBetween('created_at', [$from, $to]);
            }])
            ->get();

        $rows = $users->map(function ($user) {
            $tickets  = $user->assignedTickets;
            $assigned = $tickets->count();
            $resolved = $tickets->where('status', 'resolved')->count();
            $resolvedWithTimes = $tickets->whereNotNull('resolved_at');
            $avgMin   = $resolvedWithTimes->count() > 0
                ? (int) round($resolvedWithTimes->avg(fn ($t) => $t->created_at->diffInMinutes($t->resolved_at)))
                : null;

            return [
                'user_id'                => $user->id,
                'name'                   => $user->name,
                'role'                   => $user->role,
                'tickets_assigned'       => $assigned,
                'tickets_resolved'       => $resolved,
                'resolution_percent'     => $assigned > 0 ? round(($resolved / $assigned) * 100, 2) : 0.0,
                'avg_resolution_minutes' => $avgMin,
            ];
        })->sortByDesc('tickets_resolved')->values();

        return response()->json(['data' => $rows]);
    }

    /**
     * Distribution of root causes — surfaces systemic issues.
     */
    public function rootCauses(Request $request): JsonResponse
    {
        [$from, $to] = $this->range($request);

        $rows = Ticket::query()
            ->whereNotNull('root_cause')
            ->whereBetween('resolved_at', [$from, $to])
            ->select('root_cause', DB::raw('COUNT(*) as count'))
            ->groupBy('root_cause')
            ->orderByDesc('count')
            ->get();

        return response()->json(['data' => $rows]);
    }

    /**
     * Daily ticket volume — for trend line chart.
     */
    public function trend(Request $request): JsonResponse
    {
        [$from, $to] = $this->range($request);

        $rows = Ticket::query()
            ->whereBetween('created_at', [$from, $to])
            ->get(['created_at', 'status'])
            ->groupBy(fn ($t) => $t->created_at->toDateString())
            ->map(fn ($day, $date) => [
                'date'     => $date,
                'created'  => $day->count(),
                'resolved' => $day->where('status', 'resolved')->count(),
            ])
            ->sortKeys()
            ->values();

        return response()->json(['data' => $rows]);
    }

    private function range(Request $request): array
    {
        $from = $request->date('from') ?? Carbon::now()->subDays(30)->startOfDay();
        $to   = $request->date('to')   ?? Carbon::now()->endOfDay();
        return [$from, $to];
    }

    private function humanizeMinutes(int $minutes): string
    {
        if ($minutes <= 0) return '—';
        if ($minutes < 60) return "{$minutes}m";
        $hours = intdiv($minutes, 60);
        $mins  = $minutes % 60;
        if ($hours < 24) return "{$hours}h {$mins}m";
        $days = intdiv($hours, 24);
        $hours = $hours % 24;
        return "{$days}d {$hours}h";
    }
}
