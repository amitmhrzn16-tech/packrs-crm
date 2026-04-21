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
        $urgent       = Ticket::whereBetween('created_at', [$from, $to])->where('priority', 'urgent')->count();

        $resolutionPct = $total > 0 ? round(($resolved / $total) * 100, 2) : 0.0;

        $avgMinutes = (int) Ticket::whereBetween('created_at', [$from, $to])
            ->whereNotNull('resolved_at')
            ->selectRaw('AVG(TIMESTAMPDIFF(MINUTE, created_at, resolved_at)) AS avg_min')
            ->value('avg_min');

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

        $rows = User::query()
            ->whereIn('role', ['agent', 'manager'])
            ->where('is_active', true)
            ->leftJoin('tickets', function ($join) use ($from, $to) {
                $join->on('tickets.assigned_to', '=', 'users.id')
                     ->whereBetween('tickets.created_at', [$from, $to]);
            })
            ->selectRaw("
                users.id,
                users.name,
                users.role,
                COUNT(tickets.id) AS assigned_count,
                SUM(CASE WHEN tickets.status = 'resolved' THEN 1 ELSE 0 END) AS resolved_count,
                AVG(CASE WHEN tickets.resolved_at IS NOT NULL
                    THEN TIMESTAMPDIFF(MINUTE, tickets.created_at, tickets.resolved_at)
                    ELSE NULL END) AS avg_resolution_minutes
            ")
            ->groupBy('users.id', 'users.name', 'users.role')
            ->orderByDesc('resolved_count')
            ->get()
            ->map(function ($row) {
                $assigned = (int) $row->assigned_count;
                $resolved = (int) $row->resolved_count;
                return [
                    'user_id'                => $row->id,
                    'name'                   => $row->name,
                    'role'                   => $row->role,
                    'tickets_assigned'       => $assigned,
                    'tickets_resolved'       => $resolved,
                    'resolution_percent'     => $assigned > 0 ? round(($resolved / $assigned) * 100, 2) : 0.0,
                    'avg_resolution_minutes' => $row->avg_resolution_minutes ? (int) $row->avg_resolution_minutes : null,
                ];
            });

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
            ->selectRaw('DATE(created_at) as date, COUNT(*) as created, SUM(CASE WHEN status = "resolved" THEN 1 ELSE 0 END) as resolved')
            ->groupBy('date')
            ->orderBy('date')
            ->get();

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
