import { useQuery } from '@tanstack/react-query';
import { statusesApi } from '../lib/api';

// Built-in fallback styles. The live label/color come from the
// `ticket_statuses` table (managed via Settings → Ticket statuses) and
// override these.
const STATUS_STYLES = {
  created:          { bg: 'bg-slate-100',   text: 'text-slate-700',   dot: 'bg-slate-500',   label: 'Created' },
  picked_up:        { bg: 'bg-violet-50',   text: 'text-violet-700',  dot: 'bg-violet-500',  label: 'Picked Up' },
  in_transit:       { bg: 'bg-blue-50',     text: 'text-blue-700',    dot: 'bg-blue-500',    label: 'In Transit' },
  out_for_delivery: { bg: 'bg-sky-50',      text: 'text-sky-700',     dot: 'bg-sky-500',     label: 'Out for Delivery' },
  delayed:          { bg: 'bg-amber-50',    text: 'text-amber-700',   dot: 'bg-amber-500',   label: 'Delayed' },
  delivered:        { bg: 'bg-teal-50',     text: 'text-teal-700',    dot: 'bg-teal-500',    label: 'Delivered' },
  resolved:         { bg: 'bg-emerald-50',  text: 'text-emerald-700', dot: 'bg-emerald-500', label: 'Resolved' },
  cancelled:        { bg: 'bg-slate-100',   text: 'text-slate-500',   dot: 'bg-slate-400',   label: 'Cancelled' },
};

const COLOR_TONES = {
  slate:   { bg: 'bg-slate-100',   text: 'text-slate-700',   dot: 'bg-slate-500'   },
  blue:    { bg: 'bg-blue-50',     text: 'text-blue-700',    dot: 'bg-blue-500'    },
  indigo:  { bg: 'bg-indigo-50',   text: 'text-indigo-700',  dot: 'bg-indigo-500'  },
  violet:  { bg: 'bg-violet-50',   text: 'text-violet-700',  dot: 'bg-violet-500'  },
  amber:   { bg: 'bg-amber-50',    text: 'text-amber-700',   dot: 'bg-amber-500'   },
  emerald: { bg: 'bg-emerald-50',  text: 'text-emerald-700', dot: 'bg-emerald-500' },
  green:   { bg: 'bg-green-50',    text: 'text-green-700',   dot: 'bg-green-500'   },
  red:     { bg: 'bg-red-50',      text: 'text-red-700',     dot: 'bg-red-500'     },
  rose:    { bg: 'bg-rose-50',     text: 'text-rose-700',    dot: 'bg-rose-500'    },
  cyan:    { bg: 'bg-cyan-50',     text: 'text-cyan-700',    dot: 'bg-cyan-500'    },
  teal:    { bg: 'bg-teal-50',     text: 'text-teal-700',    dot: 'bg-teal-500'    },
  orange:  { bg: 'bg-orange-50',   text: 'text-orange-700',  dot: 'bg-orange-500'  },
  sky:     { bg: 'bg-sky-50',      text: 'text-sky-700',     dot: 'bg-sky-500'     },
};

export function useTicketStatusMap() {
  const { data } = useQuery({
    queryKey: ['ticket-statuses'],
    queryFn:  () => statusesApi.list(),
    staleTime: 60_000,
  });
  const map = {};
  (data?.data ?? []).forEach((s) => {
    const tone = COLOR_TONES[s.color] ?? COLOR_TONES.slate;
    map[s.key] = { ...tone, label: s.label };
  });
  return map;
}

// Per Kirridesk spec: low = gray, medium/normal = blue, high = orange, urgent = red.
const PRIORITY_STYLES = {
  low:    { bg: 'bg-slate-50',  text: 'text-slate-600',   label: 'Low' },
  normal: { bg: 'bg-blue-50',   text: 'text-blue-700',    label: 'Normal' },
  high:   { bg: 'bg-orange-50', text: 'text-orange-700',  label: 'High' },
  urgent: { bg: 'bg-red-50',    text: 'text-red-700',     label: 'Urgent' },
};

export function StatusBadge({ status }) {
  const liveMap = useTicketStatusMap();
  const s = liveMap[status] ?? STATUS_STYLES[status] ?? STATUS_STYLES.created;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${s.bg} ${s.text}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  const s = PRIORITY_STYLES[priority] ?? PRIORITY_STYLES.normal;
  const ring = priority === 'urgent' ? 'ring-1 ring-red-200' : '';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold uppercase tracking-wide ${s.bg} ${s.text} ${ring}`}>
      {s.label}
    </span>
  );
}
