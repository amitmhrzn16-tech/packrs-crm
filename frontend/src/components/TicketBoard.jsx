import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ArrowUpRight, ChevronLeft, ChevronRight, Clock, MapPin, MessageSquare, Trash2, User as UserIcon, X } from 'lucide-react';
import { authApi, ticketsApi } from '../lib/api';
import { PriorityBadge, StatusBadge } from './StatusBadge';

export default function TicketBoard({ onSelect, filters = {} }) {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState(() => new Set());

  useEffect(() => { setPage(1); setSelectedIds(new Set()); }, [JSON.stringify(filters)]);

  const me = useQuery({ queryKey: ['me'], queryFn: () => authApi.me(), retry: false });
  const canBulkDelete = me.data?.permissions?.includes('tickets.bulk_delete');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['tickets', filters, page],
    queryFn: () => ticketsApi.list({ ...filters, page }),
    placeholderData: keepPreviousData,
  });

  const bulkDelete = useMutation({
    mutationFn: (ids) => ticketsApi.bulkDelete(ids),
    onSuccess: () => {
      setSelectedIds(new Set());
      qc.invalidateQueries({ queryKey: ['tickets'] });
    },
  });

  if (isLoading) return <BoardSkeleton />;
  if (isError)   return <div className="card p-6 text-red-600">Failed to load tickets.</div>;

  const tickets = data?.data ?? [];
  const meta = data?.meta ?? {};
  const currentPage = meta.current_page ?? page;
  const lastPage = meta.last_page ?? 1;
  const total = meta.total ?? tickets.length;
  const from = meta.from ?? (tickets.length ? 1 : 0);
  const to = meta.to ?? tickets.length;

  const allOnPageSelected = tickets.length > 0 && tickets.every((t) => selectedIds.has(t.id));
  const selectionCount = selectedIds.size;

  const toggleOne = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const togglePage = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allOnPageSelected) {
        tickets.forEach((t) => next.delete(t.id));
      } else {
        tickets.forEach((t) => next.add(t.id));
      }
      return next;
    });
  };

  const runBulkDelete = () => {
    if (!selectionCount || bulkDelete.isPending) return;
    if (!confirm(`Delete ${selectionCount} ticket(s) permanently? This cannot be undone.`)) return;
    bulkDelete.mutate(Array.from(selectedIds));
  };

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-slate-100">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900">Ticket Board</h2>
          <p className="text-xs text-slate-500">
            Showing {from}–{to} of {total} · sorted by most recent
          </p>
        </div>
        {canBulkDelete && (
          <div className="flex items-center gap-2 shrink-0">
            {selectionCount > 0 && (
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="text-xs text-slate-500 hover:text-slate-700 inline-flex items-center gap-1"
              >
                <X size={12} /> Clear ({selectionCount})
              </button>
            )}
            <button
              type="button"
              onClick={runBulkDelete}
              disabled={!selectionCount || bulkDelete.isPending}
              className="text-xs py-1.5 px-3 inline-flex items-center gap-2 rounded-xl bg-red-50 text-red-700 font-medium hover:bg-red-100 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Trash2 size={13} /> {bulkDelete.isPending ? 'Deleting…' : `Delete selected${selectionCount ? ` (${selectionCount})` : ''}`}
            </button>
          </div>
        )}
      </div>

      {canBulkDelete && tickets.length > 0 && (
        <div className="px-6 py-2 border-b border-slate-100 flex items-center gap-2 bg-slate-50/60">
          <input
            type="checkbox"
            checked={allOnPageSelected}
            onChange={togglePage}
            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            aria-label="Select all on page"
          />
          <span className="text-[11px] uppercase tracking-wider font-semibold text-slate-500">
            {allOnPageSelected ? 'Deselect all on this page' : 'Select all on this page'}
          </span>
        </div>
      )}

      {bulkDelete.isError && (
        <div className="px-6 py-2 text-xs text-red-700 bg-red-50 border-b border-red-100">
          {bulkDelete.error?.response?.data?.message ?? 'Bulk delete failed.'}
        </div>
      )}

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
            className={`px-6 py-4 cursor-pointer group hover:shadow-lg hover:bg-slate-50/60 transition-all ${selectedIds.has(t.id) ? 'bg-indigo-50/40' : ''}`}
          >
            <div className="flex items-start justify-between gap-4">
              {canBulkDelete && (
                <input
                  type="checkbox"
                  checked={selectedIds.has(t.id)}
                  onChange={() => toggleOne(t.id)}
                  onClick={(e) => e.stopPropagation()}
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 shrink-0"
                  aria-label={`Select ticket ${t.tracking_code}`}
                />
              )}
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
                  {t.comments_count > 0 && (
                    <span className="inline-flex items-center gap-1 text-slate-600">
                      <MessageSquare size={12} /> {t.comments_count}
                    </span>
                  )}
                </div>
                {t.latest_comment && (
                  <div className="mt-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
                    <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                      Latest comment
                      {t.latest_comment.actor_name && (
                        <span className="ml-1 normal-case tracking-normal text-slate-500 font-medium">
                          · {t.latest_comment.actor_name}
                        </span>
                      )}
                      {t.latest_comment.created_at && (
                        <span className="ml-1 normal-case tracking-normal text-slate-400 font-normal">
                          · {formatRelative(t.latest_comment.created_at)}
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-700 line-clamp-2 whitespace-pre-wrap break-words">
                      {t.latest_comment.comment}
                    </p>
                  </div>
                )}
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

      {lastPage > 1 && (
        <div className="flex items-center justify-between px-6 py-3 border-t border-slate-100 text-xs text-slate-500">
          <span>Page {currentPage} of {lastPage}</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={currentPage <= 1}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronLeft size={14} /> Prev
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
              disabled={currentPage >= lastPage}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Next <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}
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
