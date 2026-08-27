import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ArrowUpCircle, ArrowUpRight, CheckCircle2, ChevronLeft, ChevronRight, Clock, Eye, Inbox, MessageSquare, Plus, Radio, Trash2, User as UserIcon, X } from 'lucide-react';
import { authApi, ticketsApi } from '../lib/api';
import { PriorityBadge, StatusBadge } from './StatusBadge';

const PAGE_SIZES = [25, 50, 75, 100];

export default function TicketBoard({ onSelect, filters = {}, embedded = false, onNewTicket }) {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [selectedIds, setSelectedIds] = useState(() => new Set());

  useEffect(() => { setPage(1); setSelectedIds(new Set()); }, [JSON.stringify(filters)]);
  useEffect(() => { setPage(1); }, [perPage]);

  const me = useQuery({ queryKey: ['me'], queryFn: () => authApi.me(), retry: false });
  const canBulkDelete = me.data?.permissions?.includes('tickets.bulk_delete');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['tickets', filters, page, perPage],
    queryFn: () => ticketsApi.list({ ...filters, page, per_page: perPage }),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,           // auto-refresh every minute
    refetchIntervalInBackground: false, // pause polling on hidden tabs
    refetchOnWindowFocus: true,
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
    <div className={embedded ? '' : 'card overflow-hidden'}>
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
            className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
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
          <li className="px-6 py-14 text-center">
            <div className="mx-auto h-14 w-14 rounded-2xl bg-emerald-50 text-emerald-500 grid place-items-center">
              <Inbox size={22} />
            </div>
            <p className="mt-3 text-sm font-medium text-slate-700">No tickets here yet</p>
            <p className="mt-1 text-xs text-slate-500">
              {hasActiveFilter(filters)
                ? 'Try clearing a filter or switching tabs.'
                : 'When a ticket is created or shared, it lands here.'}
            </p>
            {onNewTicket && !hasActiveFilter(filters) && (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); onNewTicket(); }}
                className="mt-4 btn-primary text-xs py-1.5 px-3"
              >
                <Plus size={13} /> Create your first ticket
              </button>
            )}
          </li>
        )}

        {tickets.map((t, i) => (
          <motion.li
            key={t.id}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, delay: i * 0.015 }}
            onClick={() => onSelect?.(t)}
            className={`px-5 py-3 cursor-pointer group hover:bg-slate-50 transition-colors ${selectedIds.has(t.id) ? 'bg-emerald-50/50' : ''}`}
          >
            {/* items-start so multi-line rows don't drift the right column up/down. */}
            <div className="flex items-start gap-3">
              {canBulkDelete && (
                <input
                  type="checkbox"
                  checked={selectedIds.has(t.id)}
                  onChange={() => toggleOne(t.id)}
                  onClick={(e) => e.stopPropagation()}
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 shrink-0"
                  aria-label={`Select ticket ${t.tracking_code}`}
                />
              )}

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 min-w-0">
                  <PriorityBadge priority={t.priority} />
                  <h3 className="font-medium text-slate-900 truncate group-hover:text-emerald-700 transition-colors">
                    {t.subject}
                  </h3>
                  <span className="font-mono text-[11px] text-slate-400 shrink-0">{t.tracking_code}</span>
                </div>

                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
                  {t.vendor ? (
                    <span className="inline-flex items-center gap-1.5">
                      <span className={`h-1.5 w-1.5 rounded-full ${t.vendor.type === 'client' ? 'bg-emerald-500' : 'bg-violet-500'}`} />
                      <span className="font-semibold text-slate-700">{t.vendor.name}</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-slate-600">
                      <UserIcon size={11} /> <span className="font-medium">{t.customer?.name}</span>
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 text-slate-500" title={t.created_at ? new Date(t.created_at).toLocaleString() : ''}>
                    <Clock size={11} />
                    <span className="font-medium text-slate-600">{formatDate(t.created_at)}</span>
                    <span className="text-slate-400">· {formatRelative(t.created_at)}</span>
                  </span>
                  {t.comments_count > 0 && (
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <MessageSquare size={11} /> {t.comments_count}
                    </span>
                  )}
                  {t.channel_label && (
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <Radio size={11} /> {t.channel_label}
                    </span>
                  )}
                  {t.issue_category_label && (
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                      {t.issue_category_label}
                    </span>
                  )}
                  {t.escalated_to?.name && (
                    <span
                      className="inline-flex items-center gap-1 text-violet-600 font-medium"
                      title={`Escalated to ${t.escalated_to.name}`}
                    >
                      <ArrowUpCircle size={11} /> {t.escalated_to.name}
                    </span>
                  )}
                </div>

                {t.latest_comment?.comment && (
                  <p className="mt-1 text-xs text-slate-600 line-clamp-1 break-words">
                    <span className="text-slate-400">
                      {t.latest_comment.actor_name ? `${t.latest_comment.actor_name}: ` : '“'}
                    </span>
                    <span className="italic">{t.latest_comment.comment}</span>
                  </p>
                )}
              </div>

              {/* Right column: aligned to the top of the row so it lines up with the
                  subject line regardless of whether the row has a comment line.
                  Uses a grid with fixed-width buckets so assignee / status / actions
                  line up vertically across rows like a table. */}
              <div className="hidden sm:grid grid-cols-[160px_120px_auto] items-center gap-3 shrink-0 text-xs pt-0.5">
                <div className="min-w-0 flex items-center gap-1.5">
                  {t.assignee?.name ? (
                    <>
                      <span className="h-5 w-5 rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 shrink-0" />
                      <span className="text-slate-600 truncate">{t.assignee.name}</span>
                    </>
                  ) : (
                    <span className="italic text-slate-400">Unassigned</span>
                  )}
                </div>

                <div className="min-w-0 flex justify-start">
                  <StatusBadge status={t.status} />
                </div>

                {/* Hover quick-actions — fixed width so the layout doesn't jiggle on hover */}
                <div className="flex items-center gap-0.5 w-[80px] justify-end">
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); onSelect?.(t); }}
                    title="Open ticket"
                    className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <Eye size={14} />
                  </button>
                  {t.status !== 'resolved' && (
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onSelect?.(t); }}
                      title="Resolve ticket"
                      className="p-1.5 rounded-lg text-emerald-600 hover:text-white hover:bg-emerald-500 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <CheckCircle2 size={14} />
                    </button>
                  )}
                  <ArrowUpRight size={14} className="text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
              </div>
            </div>
          </motion.li>
        ))}
      </ul>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-6 py-3 border-t border-slate-100 text-xs text-slate-500">
        <div className="flex items-center gap-2">
          <span>Page {currentPage} of {lastPage}</span>
          <span className="text-slate-300">·</span>
          <label className="inline-flex items-center gap-1.5">
            <span>Rows:</span>
            <select
              value={perPage}
              onChange={(e) => setPerPage(Number(e.target.value))}
              className="py-1 pl-2 pr-7 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
        </div>
        {lastPage > 1 && (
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
        )}
      </div>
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

function hasActiveFilter(filters) {
  // `view` is a default tab control, not a "filter" the user set.
  return Object.entries(filters).some(([k, v]) => k !== 'view' && v !== '' && v != null);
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

function formatDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}
