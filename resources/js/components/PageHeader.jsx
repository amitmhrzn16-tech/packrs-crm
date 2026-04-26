import { Plus, Search, Building2 } from 'lucide-react';

export default function PageHeader({
  title, subtitle,
  query, setQuery,
  status, setStatus,
  vendor, setVendor,
  onNew, newLabel = 'New ticket',
  showFilters = true,
  showVendorFilter = false,
}) {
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
                className="pl-9 pr-3 py-2 w-72 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <select
              value={status ?? ''}
              onChange={(e) => setStatus?.(e.target.value)}
              className="py-2 pl-3 pr-8 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">All statuses</option>
              <option value="created">Created</option>
              <option value="in_transit">In transit</option>
              <option value="delayed">Delayed</option>
              <option value="delivered">Delivered</option>
              <option value="resolved">Resolved</option>
            </select>
            {showVendorFilter && (
              <div className="relative">
                <Building2 size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={vendor ?? ''}
                  onChange={(e) => setVendor?.(e.target.value)}
                  placeholder="Filter by vendor name…"
                  className="pl-9 pr-3 py-2 w-56 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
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
