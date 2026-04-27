import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Ticket as TicketIcon, CheckCircle2, Clock, AlertOctagon, TrendingUp,
} from 'lucide-react';
import { analyticsApi } from '../lib/api';
import StatCard from './StatCard';

export default function PerformanceDashboard() {
  const summary = useQuery({ queryKey: ['analytics', 'summary'], queryFn: () => analyticsApi.summary() });
  const staff   = useQuery({ queryKey: ['analytics', 'staff'],   queryFn: () => analyticsApi.staff() });

  const s = summary.data?.stats;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Tickets"
          value={s?.total_tickets ?? '—'}
          icon={TicketIcon}
          tone="indigo"
        />
        <StatCard
          label="Resolution Rate"
          value={s ? `${s.resolution_percent}%` : '—'}
          trend={s?.resolution_percent >= 80 ? '+ healthy' : undefined}
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          label="Avg. Resolution"
          value={s?.avg_resolution_human ?? '—'}
          icon={Clock}
          tone="amber"
        />
        <StatCard
          label="Urgent Open"
          value={s?.urgent_tickets ?? 0}
          icon={AlertOctagon}
          tone="red"
        />
      </div>

      <div className="card p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-semibold text-slate-900">Staff Resolution Speed</h3>
            <p className="text-xs text-slate-500">Avg. minutes to resolve by agent (last 30 days)</p>
          </div>
          <TrendingUp size={18} className="text-emerald-500" />
        </div>

        <StaffBarChart data={staff.data?.data ?? []} loading={staff.isLoading} />
      </div>
    </div>
  );
}

function StaffBarChart({ data, loading }) {
  if (loading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-8 rounded-md bg-gradient-to-r from-slate-100 via-slate-200 to-slate-100 bg-[length:800px_100%] animate-shimmer" />
        ))}
      </div>
    );
  }

  if (!data.length) {
    return <p className="text-sm text-slate-500 italic">No staff performance data for this period.</p>;
  }

  const max = Math.max(...data.map((r) => r.avg_resolution_minutes ?? 0), 1);

  return (
    <div className="space-y-3">
      {data.map((row) => {
        const pct = ((row.avg_resolution_minutes ?? 0) / max) * 100;
        return (
          <div key={row.user_id} className="flex items-center gap-4">
            <div className="w-32 shrink-0">
              <div className="text-sm font-medium text-slate-900 truncate">{row.name}</div>
              <div className="text-xs text-slate-500">{row.tickets_resolved}/{row.tickets_assigned} resolved</div>
            </div>

            <div className="flex-1 h-8 rounded-lg bg-slate-100 relative overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.7, ease: 'easeOut' }}
                className="h-full bg-gradient-to-r from-emerald-500 to-emerald-600"
              />
              <span className="absolute inset-y-0 right-2 flex items-center text-xs font-medium text-slate-700">
                {row.avg_resolution_minutes ? `${row.avg_resolution_minutes}m` : '—'}
              </span>
            </div>

            <div className="w-16 shrink-0 text-right">
              <span className="text-sm font-semibold text-slate-900">{row.resolution_percent}%</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
