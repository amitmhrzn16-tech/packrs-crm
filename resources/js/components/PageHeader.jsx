import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { statusesApi } from '../lib/api';

export default function PageHeader({
  subtitle,
  query, setQuery,
  status, setStatus,
  vendor, setVendor,
  priority, setPriority,
  onNew, newLabel = 'New ticket',
  showFilters = true,
  showVendorFilter = false,
  showPriorityFilter = false,
  showStatusFilter = true,
}) {
  const statusesQ = useQuery({
    queryKey: ['ticket-statuses'],
    queryFn:  () => statusesApi.list(),
    enabled:  showFilters,
    staleTime: 60_000,
  });
  const liveStatuses = statusesQ.data?.data ?? [];

  const filters = showFilters && [
    <input key="q" type="search" aria-label="Search tickets" value={query ?? ''} onChange={(e) => setQuery?.(e.target.value)} placeholder="Ticket number or subject" className="field" />,
    showVendorFilter && <input key="v" type="search" aria-label="Vendor" value={vendor ?? ''} onChange={(e) => setVendor?.(e.target.value)} placeholder="Vendor" className="field" />,
    showStatusFilter && <select key="s" aria-label="Status" value={status ?? ''} onChange={(e) => setStatus?.(e.target.value)} className="field">
      <option value="">All statuses</option>
      {(liveStatuses.length > 0 ? liveStatuses.map((s) => [s.key, s.label]) : STATUSES).map(([k, w]) => <option key={k} value={k}>{w}</option>)}
    </select>,
    showPriorityFilter && (
      <select key="p" aria-label="Urgency" value={priority ?? ''} onChange={(e) => setPriority?.(e.target.value)} className="field">
        <option value="">Any urgency</option>
        <option value="urgent">Urgent</option>
        <option value="high">High</option>
        <option value="normal">Normal</option>
        <option value="low">Low</option>
      </select>
    ),
  ].filter(Boolean);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {subtitle && <p className="soft min-w-0 flex-1 basis-72">{subtitle}</p>}
        {onNew && <button type="button" onClick={onNew} className="btn-main w-full sm:w-auto"><Plus size={17} /> {newLabel}</button>}
      </div>
      {filters && <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">{filters}</div>}
    </div>
  );
}

const STATUSES = [['created', 'Created'], ['in_transit', 'In transit'], ['delayed', 'Delayed'], ['delivered', 'Delivered'], ['resolved', 'Resolved']];
