import { motion } from 'framer-motion';

export default function StatCard({ label, value, trend, icon: Icon, tone = 'indigo' }) {
  const tones = {
    indigo:  { bg: 'bg-brand-50',  text: 'text-brand-600',  ring: 'ring-brand-100' },
    emerald: { bg: 'bg-brand-50', text: 'text-brand-600', ring: 'ring-brand-100' },
    amber:   { bg: 'bg-amber-50',   text: 'text-amber-600',   ring: 'ring-amber-100' },
    red:     { bg: 'bg-red-50',     text: 'text-red-600',     ring: 'ring-red-100' },
  };
  const t = tones[tone] ?? tones.indigo;

  return (
    <motion.div
      transition={{ type: 'spring', stiffness: 300, damping: 22 }}
      className="panel p-5 transition-colors"
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">{label}</p>
          <p className="mt-2 text-3xl font-semibold text-slate-900 tracking-tight">{value}</p>
          {trend && (
            <p className={`mt-1 text-xs font-medium ${trend.startsWith('+') ? 'text-brand-600' : 'text-red-600'}`}>
              {trend}
            </p>
          )}
        </div>
        {Icon && (
          <div className={`h-11 w-11 rounded-xl grid place-items-center ring-1 ${t.bg} ${t.text} ${t.ring}`}>
            <Icon size={20} />
          </div>
        )}
      </div>
    </motion.div>
  );
}
