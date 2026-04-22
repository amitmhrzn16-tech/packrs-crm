import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ArrowUpRight, Clock, MapPin, User as UserIcon } from 'lucide-react';
import { ticketsApi } from '../lib/api';
import { PriorityBadge, StatusBadge } from './StatusBadge';

export default function TicketBoard({ onSelect, filters = {} }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['tickets', filters],
    queryFn: () => ticketsApi.list(filters),
  });

  if (isLoading) return <BoardSkeleton />;
  if (isError)   return <div className="card p-6 text-red-600">Failed to load tickets.</div>;

  const tickets = data?.data ?? [];

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Ticket Board</h2>
          <p className="text-xs text-slate-500">{tickets.length} tickets · sorted by most recent</p>
        </div>
      </div>

      <ul className="divide-y divide-slate-100">
        {tickets.length === 0 && (
          <li className="px-6 py-12 text-center text-sm text-slate-500">No tickets match the current filters.</li>
        )}

        {tickets.map((t, i) => (
          <motion.li
            key={t.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, delay: i * 0.02 }}
            onClick={() => onSelect?.(t)}
            className="px-6 py-4 cursor-pointer group hover:shadow-lg hover:bg-slate-50/60 transition-all"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="font-mono text-xs text-slate-500">{t.tracking_code}</span>
                  <PriorityBadge priority={t.priority} />
                </div>
                <h3 className="font-semibold text-slate-900 truncate group-hover:text-indigo-700 transition-colors">
                  {t.subject}
                </h3>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                  {t.vendor ? (
                    <span className="inline-flex items-center gap-1">
                      <span className={`h-1.5 w-1.5 rounded-full ${t.vendor.type === 'client' ? 'bg-emerald-500' : 'bg-indigo-500'}`} />
                      <span className="font-medium text-slate-700">{t.vendor.name}</span>
                      <span className="text-slate-400">·</span>
                      <span>{t.customer?.name}</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1"><UserIcon size={12} /> {t.customer?.name}</span>
                  )}
                  <span className="inline-flex items-center gap-1 truncate max-w-xs"><MapPin size={12} /> {t.delivery_address}</span>
                  <span className="inline-flex items-center gap-1"><Clock size={12} /> {formatRelative(t.created_at)}</span>
                </div>
              </div>

              <div className="flex flex-col items-end gap-2 shrink-0">
                <StatusBadge status={t.status} />
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  {t.assignee?.name ? (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-5 w-5 rounded-full bg-gradient-to-br from-indigo-400 to-indigo-600" />
                      {t.assignee.name}
                    </span>
                  ) : (
                    <span className="italic text-slate-400">Unassigned</span>
                  )}
                  <ArrowUpRight size={14} className="opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
              </div>
            </div>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

function BoardSkeleton() {
  return (
    <div className="card p-6 space-y-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="h-14 rounded-xl bg-gradient-to-r from-slate-100 via-slate-200 to-slate-100 bg-[length:800px_100%] animate-shimmer" />
      ))}
    </div>
  );
}

function formatRelative(iso) {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}
