import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, CheckCircle2, ChevronDown, FileDown, MessageSquare, ListChecks, Share2, Check, Send, RotateCcw, X, Trash2 } from 'lucide-react';
import { authApi, chatApi, statusesApi, ticketsApi, usersApi, PRINT_URL } from '../lib/api';
import { useTicketOptions } from '../lib/ticketOptions';
import LogTimeline from './LogTimeline';
import { PriorityBadge, StatusBadge } from './StatusBadge';

const TABS = [
  { id: 'conversation', label: 'Conversation', icon: MessageSquare },
  { id: 'activity',     label: 'Activity',     icon: ListChecks },
  { id: 'notes',        label: 'Notes',        icon: FileDown },
];

export default function TicketDetailPane({ selected, onResolve, onDeleted, fullPage = false }) {
  const detail = useQuery({
    queryKey: ['ticket', selected?.id],
    queryFn:  () => ticketsApi.get(selected.id),
    enabled:  Boolean(selected?.id),
  });
  const ticket = detail.data?.data ?? selected;
  const [tab, setTab] = useState('conversation');

  return (
    <AnimatePresence mode="wait">
      {ticket ? (
        <motion.aside
          key={ticket.id}
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 16 }}
          transition={{ duration: 0.2 }}
          className={`card overflow-hidden ${fullPage ? '' : 'h-fit sticky top-6'}`}
        >
          {/* Header */}
          <div className="px-5 pt-5 pb-3 border-b border-slate-100">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-mono text-slate-400">{ticket.tracking_code}</span>
                  <PriorityBadge priority={ticket.priority} />
                  <StatusBadge status={ticket.status} />
                </div>
                <h3 className="mt-1.5 text-base font-semibold text-slate-900 leading-snug">{ticket.subject}</h3>
              </div>

              <div className="flex flex-col items-end gap-1.5 shrink-0">
                {ticket.status === 'resolved' ? (
                  <ReopenControl ticket={ticket} />
                ) : (
                  <button
                    onClick={() => onResolve?.(ticket)}
                    className="text-xs font-medium py-1.5 px-3 inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 text-white hover:bg-emerald-600 transition-colors shadow-sm"
                  >
                    <CheckCircle2 size={14} /> Submit as Closed <ChevronDown size={12} className="opacity-70" />
                  </button>
                )}
                {ticket.status !== 'resolved' && <StatusChanger ticket={ticket} compact />}
              </div>
            </div>
          </div>

          {fullPage ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-0 lg:divide-x lg:divide-slate-100">
              {/* Conversation column */}
              <div className="lg:col-span-2 p-5 space-y-5">
                <ConversationContent ticket={ticket} onDeleted={onDeleted} />
              </div>

              {/* Activity column */}
              <div className="p-5 space-y-3 bg-slate-50/40">
                <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Activity</h4>
                <LogTimeline logs={ticket.logs ?? []} />
              </div>
            </div>
          ) : (
            <>
              {/* Side-pane variant keeps tabs because of width constraints. */}
              <div className="flex items-center gap-1 px-3 border-b border-slate-100">
                {TABS.map((t) => {
                  const Icon = t.icon;
                  const active = tab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTab(t.id)}
                      className={`relative inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium transition-colors ${
                        active ? 'text-emerald-700' : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <Icon size={13} />
                      {t.label}
                      {active && (
                        <motion.span
                          layoutId="ticket-tab-underline"
                          className="absolute left-2 right-2 -bottom-px h-0.5 bg-emerald-600 rounded-full"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="p-5 space-y-5">
                {tab === 'conversation' && <ConversationContent ticket={ticket} onDeleted={onDeleted} />}
                {tab === 'activity'     && <LogTimeline logs={ticket.logs ?? []} />}
                {tab === 'notes'        && (
                  <div className="text-sm text-slate-500 italic">
                    {ticket.resolution_notes
                      ? <p className="not-italic text-slate-700 whitespace-pre-wrap">{ticket.resolution_notes}</p>
                      : 'No private notes yet. Notes captured during resolution will appear here.'}
                  </div>
                )}
              </div>
            </>
          )}
        </motion.aside>
      ) : (
        <motion.aside
          key="empty"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="card p-8 h-fit text-center"
        >
          <div className="mx-auto h-12 w-12 rounded-full bg-emerald-50 text-emerald-500 grid place-items-center">
            <Bell size={20} />
          </div>
          <p className="mt-3 font-medium text-slate-900">Select a ticket</p>
          <p className="text-sm text-slate-500 mt-1">Pick a ticket from the board to see its full history.</p>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

function ConversationContent({ ticket, onDeleted }) {
  return (
    <>
      <dl className="grid grid-cols-2 gap-3 text-xs">
        {ticket.vendor && (
          <MetaItem span label={ticket.vendor.type === 'client' ? 'Client' : 'Vendor'}
            value={`${ticket.vendor.name}${ticket.vendor.full_name && ticket.vendor.full_name !== ticket.vendor.name ? ` — ${ticket.vendor.full_name}` : ''}`} />
        )}
        <MetaItem label="Customer" value={ticket.customer?.name} />
        <MetaItem label="Phone"    value={ticket.customer?.phone} />
        <MetaItem label="Delivery" value={ticket.delivery_address} span />
        <MetaItem label="Channel"  value={ticket.channel_label} />
        <MetaItem label="Type"     value={ticket.contact_type_label} />
        <MetaItem label="Assignee" value={ticket.assignee?.name ?? '—'} />
        <MetaItem label="Escalated to" value={ticket.escalated_to?.name ?? '—'} />
        <MetaItem label="Created"  value={new Date(ticket.created_at).toLocaleString()} />
        <MetaItem
          label="Resolved"
          value={ticket.resolved_at ? new Date(ticket.resolved_at).toLocaleString() : '—'}
        />
        {ticket.root_cause && <MetaItem label="Root cause" value={formatCause(ticket.root_cause)} span />}
      </dl>

      <TriageControls ticket={ticket} />

      {ticket.description && (
        <div>
          <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">Description</h4>
          <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">{ticket.description}</p>
        </div>
      )}

      {ticket.resolution_notes && (
        <div>
          <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">Resolution notes</h4>
          <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">{ticket.resolution_notes}</p>
        </div>
      )}

      <CommentComposer ticketId={ticket.id} />
      <TicketActions ticket={ticket} onDeleted={onDeleted} />
    </>
  );
}

// Fallback options used until the live ticket-statuses query loads. Excludes
// `resolved` because that transition goes through the dedicated resolution flow.
const STATUS_OPTIONS_FALLBACK = [
  { value: 'created',          label: 'Created' },
  { value: 'picked_up',        label: 'Picked Up' },
  { value: 'in_transit',       label: 'In Transit' },
  { value: 'out_for_delivery', label: 'Out for Delivery' },
  { value: 'delayed',          label: 'Delayed' },
  { value: 'delivered',        label: 'Delivered' },
  { value: 'cancelled',        label: 'Cancelled' },
];

function useStatusOptions() {
  const { data } = useQuery({
    queryKey: ['ticket-statuses'],
    queryFn:  () => statusesApi.list(),
    staleTime: 60_000,
  });
  const live = (data?.data ?? [])
    .filter((s) => s.key !== 'resolved')
    .map((s) => ({ value: s.key, label: s.label }));
  return live.length ? live : STATUS_OPTIONS_FALLBACK;
}

function StatusChanger({ ticket }) {
  const qc = useQueryClient();
  const [error, setError] = useState(null);
  const STATUS_OPTIONS = useStatusOptions();

  const mutation = useMutation({
    mutationFn: (status) => ticketsApi.update(ticket.id, { status }),
    onSuccess: () => {
      setError(null);
      qc.invalidateQueries({ queryKey: ['ticket', ticket.id] });
      qc.invalidateQueries({ queryKey: ['tickets'] });
    },
    onError: (e) => {
      setError(e?.response?.data?.message ?? 'Could not change status.');
    },
  });

  const onChange = (e) => {
    const next = e.target.value;
    if (!next || next === ticket.status || mutation.isPending) return;
    mutation.mutate(next);
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <label className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
        Change status
      </label>
      <select
        value={ticket.status}
        onChange={onChange}
        disabled={mutation.isPending}
        className="text-xs rounded-lg border border-slate-200 bg-white px-2 py-1.5 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none disabled:opacity-60"
      >
        {STATUS_OPTIONS.map((s) => (
          <option key={s.value} value={s.value}>{s.label}</option>
        ))}
      </select>
      {error && <span className="text-[11px] text-red-600">{error}</span>}
    </div>
  );
}

function ReopenControl({ ticket }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [nextStatus, setNextStatus] = useState('in_transit');
  const [error, setError] = useState(null);
  const STATUS_OPTIONS = useStatusOptions();

  const mutation = useMutation({
    mutationFn: () => ticketsApi.reopen(ticket.id, { reason: reason.trim(), status: nextStatus }),
    onSuccess: () => {
      setOpen(false);
      setReason('');
      setError(null);
      qc.invalidateQueries({ queryKey: ['ticket', ticket.id] });
      qc.invalidateQueries({ queryKey: ['tickets'] });
    },
    onError: (e) => {
      setError(
        e?.response?.data?.message
          ?? Object.values(e?.response?.data?.errors ?? {})[0]?.[0]
          ?? 'Could not re-open the ticket.',
      );
    },
  });

  const valid = !mutation.isPending; // reason is optional now

  return (
    <>
      <div className="flex flex-col items-end gap-1">
        <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider font-semibold text-emerald-600">
          <Check size={11} /> Resolved · status locked
        </span>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="btn-secondary text-xs py-1.5 px-3"
        >
          <RotateCcw size={13} /> Re-open ticket
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => !mutation.isPending && setOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="card w-full max-w-md p-6"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">Re-open ticket</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {ticket.tracking_code} · this will clear the resolution and move the ticket back into the active board.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => !mutation.isPending && setOpen(false)}
                  className="p-1.5 -mr-1 -mt-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
                  aria-label="Close"
                >
                  <X size={16} />
                </button>
              </div>

              <label className="block mt-4 text-[11px] uppercase tracking-wider font-semibold text-slate-500">
                Reason for re-opening <span className="text-slate-400 normal-case font-normal">(optional)</span>
              </label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                placeholder="Why is this ticket being re-opened? (optional)"
                className="mt-1 w-full text-sm rounded-lg border border-slate-200 px-3 py-2 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none resize-y"
                disabled={mutation.isPending}
              />

              <label className="block mt-3 text-[11px] uppercase tracking-wider font-semibold text-slate-500">
                Move back to status
              </label>
              <select
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value)}
                disabled={mutation.isPending}
                className="mt-1 w-full text-sm rounded-lg border border-slate-200 bg-white px-3 py-2 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none"
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>

              {error && <p className="mt-2 text-xs text-red-600">{error}</p>}

              <div className="mt-5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => !mutation.isPending && setOpen(false)}
                  className="btn-secondary text-xs py-1.5 px-3"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => mutation.mutate()}
                  disabled={!valid || mutation.isPending}
                  className="btn-primary text-xs py-1.5 px-3 disabled:opacity-50"
                >
                  <RotateCcw size={13} /> {mutation.isPending ? 'Re-opening…' : 'Re-open ticket'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/**
 * Issue category and escalation on an open ticket — the two log columns that
 * get filled in after the first contact, once someone has triaged it.
 */
function TriageControls({ ticket }) {
  const qc = useQueryClient();
  const [error, setError] = useState(null);
  const { issueCategories } = useTicketOptions();
  const users = useQuery({ queryKey: ['users'], queryFn: () => usersApi.list() });

  const escalationTargets = (users.data?.data ?? [])
    .filter((u) => ['manager', 'admin'].includes(u.role))
    .filter((u) => u.id !== ticket.assignee?.id);

  const mutation = useMutation({
    mutationFn: (payload) => ticketsApi.update(ticket.id, payload),
    onSuccess: () => {
      setError(null);
      qc.invalidateQueries({ queryKey: ['ticket', ticket.id] });
      qc.invalidateQueries({ queryKey: ['tickets'] });
    },
    onError: (e) => {
      setError(
        e?.response?.data?.message
          ?? Object.values(e?.response?.data?.errors ?? {})[0]?.[0]
          ?? 'Could not save the change.',
      );
    },
  });

  const disabled = mutation.isPending || ticket.status === 'resolved';

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <label className="block">
        <span className="block text-[10px] uppercase tracking-wider font-semibold text-slate-400 mb-1">
          Issue category
        </span>
        <select
          value={ticket.issue_category ?? ''}
          onChange={(e) => mutation.mutate({ issue_category: e.target.value || null })}
          disabled={disabled}
          className={triageSelectCls}
        >
          <option value="">— Not categorised —</option>
          {issueCategories.map((c) => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </select>
      </label>

      <label className="block">
        <span className="block text-[10px] uppercase tracking-wider font-semibold text-slate-400 mb-1">
          Escalate to
        </span>
        <select
          value={ticket.escalated_to?.id ?? ''}
          onChange={(e) => mutation.mutate({ escalated_to: e.target.value ? Number(e.target.value) : null })}
          disabled={disabled}
          className={triageSelectCls}
        >
          <option value="">Nobody — handled by the assignee</option>
          {escalationTargets.map((u) => (
            <option key={u.id} value={u.id}>{u.name} · {u.role}</option>
          ))}
        </select>
      </label>

      {error && <p className="sm:col-span-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}

const triageSelectCls = 'w-full text-xs rounded-lg border border-slate-200 bg-white px-2 py-1.5 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none disabled:opacity-60';

function MetaItem({ label, value, span = false }) {
  return (
    <div className={span ? 'col-span-2' : ''}>
      <dt className="uppercase text-[10px] font-semibold tracking-wider text-slate-400">{label}</dt>
      <dd className="text-slate-900 mt-0.5">{value ?? '—'}</dd>
    </div>
  );
}

function formatCause(c) {
  return c.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function CommentComposer({ ticketId }) {
  const qc = useQueryClient();
  const [body, setBody] = useState('');
  const [error, setError] = useState(null);

  const mutation = useMutation({
    mutationFn: (text) => ticketsApi.comment(ticketId, text),
    onSuccess: () => {
      setBody('');
      setError(null);
      qc.invalidateQueries({ queryKey: ['ticket', ticketId] });
      qc.invalidateQueries({ queryKey: ['tickets'] });
    },
    onError: (e) => {
      setError(e?.response?.data?.message ?? 'Could not post the comment. Please try again.');
    },
  });

  const trimmed = body.trim();
  const submit = () => {
    if (!trimmed || mutation.isPending) return;
    mutation.mutate(trimmed);
  };

  return (
    <div>
      <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">Add a comment</h4>
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') submit();
        }}
        placeholder="Note an update, ask a teammate (use @name to mention), or paste a customer reply…"
        rows={3}
        className="w-full text-sm rounded-lg border border-slate-200 px-3 py-2 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none resize-y"
        disabled={mutation.isPending}
      />
      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="text-[11px] text-slate-400">⌘/Ctrl + Enter to send</p>
        <div className="flex items-center gap-2">
          {error && <span className="text-xs text-red-600">{error}</span>}
          <button
            type="button"
            onClick={submit}
            disabled={!trimmed || mutation.isPending}
            className="btn-primary text-xs py-1.5 px-3 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send size={13} /> {mutation.isPending ? 'Posting…' : 'Post comment'}
          </button>
        </div>
      </div>
    </div>
  );
}

function TicketActions({ ticket, onDeleted }) {
  const qc = useQueryClient();
  const [shared, setShared] = useState(false);
  const me = useQuery({ queryKey: ['me'], queryFn: () => authApi.me(), retry: false });
  const canDelete = me.data?.permissions?.includes('tickets.delete');

  const share = useMutation({
    mutationFn: () => chatApi.shareTicket(ticket.id, null, `Please take a look at this ticket.`),
    onSuccess:  () => {
      setShared(true);
      setTimeout(() => setShared(false), 2200);
    },
  });

  const remove = useMutation({
    mutationFn: () => ticketsApi.remove(ticket.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tickets'] });
      qc.removeQueries({ queryKey: ['ticket', ticket.id] });
      onDeleted?.(ticket);
    },
  });

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <a
        href={PRINT_URL(ticket.id)}
        target="_blank"
        rel="noopener noreferrer"
        className="btn-secondary text-xs py-1.5 px-3"
      >
        <FileDown size={13} /> Export PDF
      </a>
      <button
        type="button"
        onClick={() => !share.isPending && share.mutate()}
        disabled={share.isPending || shared}
        className="btn-secondary text-xs py-1.5 px-3 disabled:opacity-50"
      >
        {shared
          ? (<><Check size={13} className="text-emerald-600" /> Shared to #general</>)
          : (<><Share2 size={13} /> {share.isPending ? 'Sharing…' : 'Share to team'}</>)}
      </button>
      {canDelete && (
        <button
          type="button"
          onClick={() => {
            if (remove.isPending) return;
            if (confirm(`Permanently delete ticket ${ticket.tracking_code}? This cannot be undone.`)) {
              remove.mutate();
            }
          }}
          disabled={remove.isPending}
          className="text-xs py-1.5 px-3 inline-flex items-center gap-2 rounded-xl bg-red-50 text-red-700 font-medium hover:bg-red-100 disabled:opacity-50"
        >
          <Trash2 size={13} /> {remove.isPending ? 'Deleting…' : 'Delete ticket'}
        </button>
      )}
      {remove.isError && (
        <span className="text-xs text-red-600">{remove.error?.response?.data?.message ?? 'Could not delete.'}</span>
      )}
    </div>
  );
}
