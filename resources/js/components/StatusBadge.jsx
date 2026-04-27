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

// Per Kirridesk spec: low = gray, medium/normal = blue, high = orange, urgent = red.
const PRIORITY_STYLES = {
  low:    { bg: 'bg-slate-50',  text: 'text-slate-600',   label: 'Low' },
  normal: { bg: 'bg-blue-50',   text: 'text-blue-700',    label: 'Normal' },
  high:   { bg: 'bg-orange-50', text: 'text-orange-700',  label: 'High' },
  urgent: { bg: 'bg-red-50',    text: 'text-red-700',     label: 'Urgent' },
};

export function StatusBadge({ status }) {
  const s = STATUS_STYLES[status] ?? STATUS_STYLES.created;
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
