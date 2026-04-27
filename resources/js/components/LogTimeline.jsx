import { motion } from 'framer-motion';
import {
  CirclePlus, UserCheck, RefreshCcw, MessageSquare, Bell, CheckCircle2, AlertTriangle, Flag,
} from 'lucide-react';

const EVENT_META = {
  created:           { icon: CirclePlus,      color: 'bg-slate-500',   label: 'Ticket created' },
  assigned:          { icon: UserCheck,       color: 'bg-indigo-500',  label: 'Assigned' },
  status_changed:    { icon: RefreshCcw,      color: 'bg-blue-500',    label: 'Status changed' },
  priority_changed:  { icon: Flag,            color: 'bg-orange-500',  label: 'Priority changed' },
  comment:           { icon: MessageSquare,   color: 'bg-slate-700',   label: 'Comment' },
  notification_sent: { icon: Bell,            color: 'bg-amber-500',   label: 'Notification sent' },
  resolved:          { icon: CheckCircle2,    color: 'bg-emerald-500', label: 'Resolved' },
  reopened:          { icon: AlertTriangle,   color: 'bg-red-500',     label: 'Reopened' },
};

export default function LogTimeline({ logs = [] }) {
  if (!logs.length) {
    return <p className="text-sm text-slate-500 italic">No activity yet.</p>;
  }

  return (
    <ol className="relative pl-8 space-y-5">
      <span aria-hidden className="absolute left-[11px] top-1 bottom-1 w-px bg-gradient-to-b from-slate-200 via-slate-300 to-slate-100" />

      {logs.map((log, i) => {
        const meta = EVENT_META[log.event] ?? EVENT_META.status_changed;
        const Icon = meta.icon;
        return (
          <motion.li
            key={log.id}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.25, delay: i * 0.03 }}
            className="relative"
          >
            <span className={`absolute -left-[22px] top-0.5 h-6 w-6 rounded-full ${meta.color} text-white grid place-items-center shadow ring-4 ring-white`}>
              <Icon size={12} />
            </span>

            <div className="flex items-baseline justify-between gap-4">
              <div className="min-w-0">
                <div className="text-sm font-medium text-slate-900">{meta.label}</div>
                {(log.from_value || log.to_value) && log.event !== 'comment' && (
                  <div className="text-xs text-slate-500 mt-0.5">
                    {log.from_value && <span className="px-1.5 py-0.5 rounded bg-slate-100">{log.from_value}</span>}
                    {log.from_value && log.to_value && <span className="mx-1 text-slate-400">→</span>}
                    {log.to_value   && <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700">{log.to_value}</span>}
                  </div>
                )}
                {log.comment && (
                  <p className="mt-1.5 text-sm text-slate-700 bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
                    {log.comment}
                  </p>
                )}
              </div>
              <div className="text-right shrink-0">
                <div className="text-xs font-medium text-slate-600">{log.actor?.name ?? 'System'}</div>
                <div className="text-[11px] text-slate-400">{formatDate(log.created_at)}</div>
              </div>
            </div>
          </motion.li>
        );
      })}
    </ol>
  );
}

function formatDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString(undefined, {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}
