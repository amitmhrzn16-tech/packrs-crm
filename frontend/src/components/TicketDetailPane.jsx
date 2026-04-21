import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, CheckCircle2 } from 'lucide-react';
import { ticketsApi } from '../lib/api';
import LogTimeline from './LogTimeline';
import { PriorityBadge, StatusBadge } from './StatusBadge';

export default function TicketDetailPane({ selected, onResolve }) {
  const detail = useQuery({
    queryKey: ['ticket', selected?.id],
    queryFn:  () => ticketsApi.get(selected.id),
    enabled:  Boolean(selected?.id),
  });
  const ticket = detail.data?.data ?? selected;

  return (
    <AnimatePresence mode="wait">
      {ticket ? (
        <motion.aside
          key={ticket.id}
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 24 }}
          transition={{ duration: 0.25 }}
          className="card p-6 h-fit sticky top-6"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="font-mono text-xs text-slate-500 mb-1">{ticket.tracking_code}</p>
              <h3 className="text-lg font-semibold text-slate-900">{ticket.subject}</h3>
              <div className="mt-2 flex items-center gap-2">
                <StatusBadge status={ticket.status} />
                <PriorityBadge priority={ticket.priority} />
              </div>
            </div>
            {ticket.status !== 'resolved' && (
              <button onClick={() => onResolve?.(ticket)} className="btn-primary text-xs py-1.5 px-3">
                <CheckCircle2 size={14} /> Resolve
              </button>
            )}
          </div>

          <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
            {ticket.vendor && (
              <MetaItem span label={ticket.vendor.type === 'client' ? 'Client' : 'Vendor'}
                value={`${ticket.vendor.name}${ticket.vendor.full_name && ticket.vendor.full_name !== ticket.vendor.name ? ` — ${ticket.vendor.full_name}` : ''}`} />
            )}
            <MetaItem label="Customer" value={ticket.customer?.name} />
            <MetaItem label="Phone"    value={ticket.customer?.phone} />
            <MetaItem label="Delivery" value={ticket.delivery_address} span />
            <MetaItem label="Assignee" value={ticket.assignee?.name ?? '—'} />
            <MetaItem label="Created"  value={new Date(ticket.created_at).toLocaleString()} />
            {ticket.root_cause && <MetaItem label="Root cause" value={formatCause(ticket.root_cause)} span />}
          </dl>

          <hr className="my-5 border-slate-100" />

          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-4">Activity</h4>
          <LogTimeline logs={ticket.logs ?? []} />
        </motion.aside>
      ) : (
        <motion.aside
          key="empty"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="card p-8 h-fit text-center"
        >
          <div className="mx-auto h-12 w-12 rounded-full bg-indigo-50 text-indigo-500 grid place-items-center">
            <Bell size={20} />
          </div>
          <p className="mt-3 font-medium text-slate-900">Select a ticket</p>
          <p className="text-sm text-slate-500 mt-1">Pick a ticket from the board to see its full history.</p>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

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
