import { useQuery } from '@tanstack/react-query';
import { Plus, Search, Building2, Flag } from 'lucide-react';
import { statusesApi } from '../lib/api';

export default function PageHeader({
  title, subtitle,
  query, setQuery,
  status, setStatus,
  vendor, setVendor,
  priority, setPriority,
  onNew, newLabel = 'New ticket',
  showFilters = true,
  showVendorFilter = false,
  showPriorityFilter = false,
}) {
  const statusesQ = useQuery({
    queryKey: ['ticket-statuses'],
    queryFn:  () => statusesApi.list(),
    enabled:  showFilters,
    staleTime: 60_000,
  });
  const liveStatuses = statusesQ.data?.data ?? [];

  return (
    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}
      </div>

      <div className="flex items-center gap-2">
        {showFilters && (
          <>
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={query ?? ''}
                onChange={(e) => setQuery?.(e.target.value)}
                placeholder="Search tracking code or subject…"
                className="pl-9 pr-3 py-2 w-72 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <select
              value={status ?? ''}
              onChange={(e) => setStatus?.(e.target.value)}
              className="py-2 pl-3 pr-8 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="">All statuses</option>
              {liveStatuses.length > 0
                ? liveStatuses.map((s) => (
                    <option key={s.id} value={s.key}>{s.label}</option>
                  ))
                : (
                  <>
                    <option value="created">Created</option>
                    <option value="in_transit">In transit</option>
                    <option value="delayed">Delayed</option>
                    <option value="delivered">Delivered</option>
                    <option value="resolved">Resolved</option>
                  </>
                )}
            </select>
            {showPriorityFilter && (
              <div className="relative">
                <Flag size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <select
                  value={priority ?? ''}
                  onChange={(e) => setPriority?.(e.target.value)}
                  className="py-2 pl-9 pr-8 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="">All priorities</option>
                  <option value="urgent">Urgent</option>
                  <option value="high">High</option>
                  <option value="normal">Normal</option>
                  <option value="low">Low</option>
                </select>
              </div>
            )}
            {showVendorFilter && (
              <div className="relative">
                <Building2 size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={vendor ?? ''}
                  onChange={(e) => setVendor?.(e.target.value)}
                  placeholder="Filter by vendor name…"
                  className="pl-9 pr-3 py-2 w-56 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            )}
          </>
        )}
        {onNew && (
          <button onClick={onNew} className="btn-primary">
            <Plus size={16} /> {newLabel}
          </button>
        )}
      </div>
    </div>
  );
}
