import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';

const TONES = {
  emerald: { bg: 'bg-emerald-50', text: 'text-emerald-600', stroke: 'stroke-emerald-500', fill: 'fill-emerald-100' },
  amber:   { bg: 'bg-amber-50',   text: 'text-amber-600',   stroke: 'stroke-amber-500',   fill: 'fill-amber-100'   },
  red:     { bg: 'bg-red-50',     text: 'text-red-600',     stroke: 'stroke-red-500',     fill: 'fill-red-100'     },
  indigo:  { bg: 'bg-indigo-50',  text: 'text-indigo-600',  stroke: 'stroke-indigo-500',  fill: 'fill-indigo-100'  },
  blue:    { bg: 'bg-blue-50',    text: 'text-blue-600',    stroke: 'stroke-blue-500',    fill: 'fill-blue-100'    },
};

export default function TicketStatTile({
  label,
  value,
  icon: Icon,
  tone = 'emerald',
  trend,           // optional array of numbers for sparkline
  delta,           // optional string like "+12%" or "-3"
  hint,            // small descriptor below value
  onClick,         // click → run a filter
  active = false,  // when this filter is currently applied
}) {
  const t = TONES[tone] ?? TONES.emerald;
  const display = useCountUp(typeof value === 'number' ? value : 0, typeof value === 'number');

  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.98 }}
      transition={{ type: 'spring', stiffness: 280, damping: 22 }}
      className={`card text-left p-4 w-full overflow-hidden transition-all ${active ? 'ring-2 ring-emerald-400 shadow-card-hover' : 'hover:shadow-card-hover'} ${onClick ? 'cursor-pointer' : 'cursor-default'}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500 truncate">{label}</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums leading-none">
            {typeof value === 'number' ? display : value}
          </p>
          <div className="mt-1 flex items-center gap-2 text-[11px]">
            {delta && (
              <span className={`font-semibold ${delta.startsWith('-') ? 'text-red-600' : 'text-emerald-600'}`}>
                {delta}
              </span>
            )}
            {hint && <span className="text-slate-500 truncate">{hint}</span>}
          </div>
        </div>

        {Icon && (
          <div className={`h-9 w-9 rounded-xl grid place-items-center shrink-0 ${t.bg} ${t.text}`}>
            <Icon size={16} />
          </div>
        )}
      </div>

      {trend && trend.length > 1 && (
        <Sparkline points={trend} stroke={t.stroke} fill={t.fill} />
      )}
    </motion.button>
  );
}

function Sparkline({ points, stroke, fill }) {
  const w = 120;
  const h = 28;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;
  const step = points.length > 1 ? w / (points.length - 1) : w;

  const coords = points.map((v, i) => {
    const x = i * step;
    const y = h - ((v - min) / range) * (h - 2) - 1;
    return [x, y];
  });

  const linePath = coords.map(([x, y], i) => (i === 0 ? `M${x},${y}` : `L${x},${y}`)).join(' ');
  const areaPath = `${linePath} L${w},${h} L0,${h} Z`;

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      className="mt-2 w-full h-7 block"
      aria-hidden
    >
      <path d={areaPath} className={fill} opacity="0.5" />
      <path d={linePath} className={stroke} fill="none" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function useCountUp(target, enabled) {
  const [n, setN] = useState(target);
  const startRef = useRef(target);

  useEffect(() => {
    if (!enabled) { setN(target); return; }
    const from = startRef.current;
    const to   = target;
    if (from === to) { setN(to); return; }
    const duration = 600;
    const t0 = performance.now();
    let raf;
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / duration);
      const eased = 1 - Math.pow(1 - k, 3);
      const value = Math.round(from + (to - from) * eased);
      setN(value);
      if (k < 1) raf = requestAnimationFrame(tick);
      else startRef.current = to;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, enabled]);

  return n;
}
