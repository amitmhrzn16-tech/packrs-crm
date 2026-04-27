import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { AlertTriangle, Flag, TrendingUp } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import PerformanceDashboard from '../components/PerformanceDashboard';
import { analyticsApi, ticketsApi } from '../lib/api';

const CAUSE_LABELS = {
  rider_error:          'Rider error',
  traffic:              'Traffic / routing',
  wrong_address:        'Incorrect address',
  incorrect_phone:      'Incorrect phone',
  damaged_package:      'Damaged package',
  customer_unavailable: 'Customer unavailable',
  weather:              'Weather',
  system_error:         'System error',
  other:                'Other',
};

export default function Analytics() {
  const causes  = useQuery({ queryKey: ['analytics', 'causes'], queryFn: () => analyticsApi.causes() });
  const trend   = useQuery({ queryKey: ['analytics', 'trend'],  queryFn: () => analyticsApi.trend() });
  const tickets = useQuery({ queryKey: ['analytics', 'priority-snapshot'], queryFn: () => ticketsApi.list({ per_page: 200 }) });

  const priorityCounts = (tickets.data?.data ?? []).reduce((acc, t) => {
    acc[t.priority] = (acc[t.priority] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-[1600px] mx-auto">
      <PageHeader
        title="Reports"
        subtitle="30-day view of resolution performance, priority mix, root causes, and daily volume."
        showFilters={false}
      />

      <PerformanceDashboard />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <PriorityDonutCard counts={priorityCounts} loading={tickets.isLoading} />
        <RootCausesCard data={causes.data?.data ?? []} loading={causes.isLoading} />
      </div>

      <TrendCard data={trend.data?.data ?? []} loading={trend.isLoading} />
    </div>
  );
}

const PRIORITY_COLORS = {
  urgent: '#ef4444',
  high:   '#f97316',
  normal: '#3b82f6',
  low:    '#94a3b8',
};
const PRIORITY_LABELS = { urgent: 'Urgent', high: 'High', normal: 'Normal', low: 'Low' };

function PriorityDonutCard({ counts, loading }) {
  const order = ['urgent', 'high', 'normal', 'low'];
  const items = order
    .map((k) => ({ key: k, label: PRIORITY_LABELS[k], value: counts[k] || 0, color: PRIORITY_COLORS[k] }))
    .filter((d) => d.value > 0);
  const total = items.reduce((s, d) => s + d.value, 0);

  // Build the donut segments as a single conic-gradient string.
  let acc = 0;
  const stops = items.map((d) => {
    const start = total ? (acc / total) * 360 : 0;
    acc += d.value;
    const end = total ? (acc / total) * 360 : 0;
    return `${d.color} ${start}deg ${end}deg`;
  });
  const gradient = total
    ? `conic-gradient(${stops.join(', ')})`
    : `conic-gradient(#e2e8f0 0deg 360deg)`;

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-semibold text-slate-900">Tickets by priority</h3>
          <p className="text-xs text-slate-500">Snapshot of the most recent 200 tickets</p>
        </div>
        <Flag size={18} className="text-blue-500" />
      </div>

      {loading ? (
        <div className="h-44 rounded-xl bg-gradient-to-r from-slate-100 via-slate-200 to-slate-100 bg-[length:800px_100%] animate-shimmer" />
      ) : total === 0 ? (
        <Empty label="No tickets in the snapshot yet." />
      ) : (
        <div className="flex items-center gap-6">
          <div className="relative h-36 w-36 shrink-0" style={{ background: gradient, borderRadius: '50%' }} aria-hidden>
            <div className="absolute inset-3 rounded-full bg-white grid place-items-center">
              <div className="text-center">
                <div className="text-2xl font-bold text-slate-900 leading-none">{total}</div>
                <div className="text-[10px] uppercase tracking-wider text-slate-500 mt-1">Tickets</div>
              </div>
            </div>
          </div>
          <ul className="flex-1 space-y-2 text-sm">
            {items.map((d) => {
              const pct = total > 0 ? (d.value / total) * 100 : 0;
              return (
                <li key={d.key} className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: d.color }} />
                  <span className="font-medium text-slate-700 flex-1">{d.label}</span>
                  <span className="text-slate-500 tabular-nums">{d.value}</span>
                  <span className="text-slate-400 text-xs tabular-nums w-12 text-right">{pct.toFixed(0)}%</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

function RootCausesCard({ data, loading }) {
  const total = data.reduce((s, r) => s + Number(r.count), 0);

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-semibold text-slate-900">Root causes</h3>
          <p className="text-xs text-slate-500">What drove ticket resolutions (systemic-issue view)</p>
        </div>
        <AlertTriangle size={18} className="text-amber-500" />
      </div>

      {loading ? (
        <SkeletonBars />
      ) : data.length === 0 ? (
        <Empty label="No resolved tickets have root-cause data yet." />
      ) : (
        <div className="space-y-3">
          {data.map((row) => {
            const pct = total > 0 ? (Number(row.count) / total) * 100 : 0;
            return (
              <div key={row.root_cause}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-medium text-slate-800">{CAUSE_LABELS[row.root_cause] ?? row.root_cause}</span>
                  <span className="text-slate-500">{row.count} · {pct.toFixed(0)}%</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }} animate={{ width: `${pct}%` }}
                    transition={{ duration: 0.6 }}
                    className="h-full bg-gradient-to-r from-amber-400 to-red-500"
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function TrendCard({ data, loading }) {
  const max = Math.max(1, ...data.map((d) => Number(d.created)));

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-semibold text-slate-900">Daily volume</h3>
          <p className="text-xs text-slate-500">Tickets created vs resolved, by day</p>
        </div>
        <TrendingUp size={18} className="text-emerald-500" />
      </div>

      {loading ? (
        <SkeletonBars />
      ) : data.length === 0 ? (
        <Empty label="No activity in the selected period." />
      ) : (
        <div className="h-52 flex items-end gap-2">
          {data.map((d) => {
            const createdH  = (Number(d.created)  / max) * 100;
            const resolvedH = (Number(d.resolved) / max) * 100;
            return (
              <div key={d.date} className="flex-1 flex flex-col items-center gap-1.5 group">
                <div className="w-full flex-1 flex items-end gap-0.5">
                  <motion.div
                    initial={{ height: 0 }} animate={{ height: `${createdH}%` }}
                    transition={{ duration: 0.5 }}
                    className="flex-1 rounded-t bg-emerald-500/80 group-hover:bg-emerald-600 transition-colors"
                    title={`${d.created} created`}
                  />
                  <motion.div
                    initial={{ height: 0 }} animate={{ height: `${resolvedH}%` }}
                    transition={{ duration: 0.5, delay: 0.05 }}
                    className="flex-1 rounded-t bg-emerald-500/80 group-hover:bg-emerald-600 transition-colors"
                    title={`${d.resolved} resolved`}
                  />
                </div>
                <span className="text-[10px] text-slate-500">{d.date.slice(5)}</span>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-4 flex items-center gap-4 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded bg-emerald-500" /> Created</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded bg-emerald-500" /> Resolved</span>
      </div>
    </div>
  );
}

function SkeletonBars() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="h-4 rounded-md bg-gradient-to-r from-slate-100 via-slate-200 to-slate-100 bg-[length:800px_100%] animate-shimmer" />
      ))}
    </div>
  );
}

function Empty({ label }) {
  return <p className="text-sm text-slate-500 italic py-6 text-center">{label}</p>;
}
