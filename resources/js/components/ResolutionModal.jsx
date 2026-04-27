import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X, CheckCircle2 } from 'lucide-react';
import { ticketsApi } from '../lib/api';

const ROOT_CAUSES = [
  { value: 'rider_error',          label: 'Rider error' },
  { value: 'traffic',              label: 'Traffic / routing' },
  { value: 'wrong_address',        label: 'Incorrect address' },
  { value: 'incorrect_phone',      label: 'Incorrect phone number' },
  { value: 'damaged_package',      label: 'Damaged package' },
  { value: 'customer_unavailable', label: 'Customer unavailable' },
  { value: 'weather',              label: 'Weather' },
  { value: 'system_error',         label: 'System / app error' },
  { value: 'other',                label: 'Other' },
];

export default function ResolutionModal({ ticket, open, onClose, onResolved }) {
  const [rootCause, setRootCause] = useState('');
  const [notes, setNotes] = useState('');
  const qc = useQueryClient();

  const resolve = useMutation({
    mutationFn: () => ticketsApi.resolve(ticket.id, { root_cause: rootCause, resolution_notes: notes }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tickets'] });
      qc.invalidateQueries({ queryKey: ['analytics'] });
      onClose?.();
      onResolved?.(ticket);
    },
  });

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 grid place-items-center p-4 bg-slate-900/40 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ type: 'spring', damping: 22, stiffness: 280 }}
            onClick={(e) => e.stopPropagation()}
            className="glass w-full max-w-lg rounded-2xl p-6"
          >
            <div className="flex items-start justify-between mb-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                  <CheckCircle2 size={18} className="text-emerald-500" />
                  Resolve ticket
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">{ticket?.tracking_code} · {ticket?.subject}</p>
              </div>
              <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-200/60 text-slate-500">
                <X size={18} />
              </button>
            </div>

            <label className="block text-sm font-medium text-slate-700 mb-1.5">Root cause</label>
            <select
              value={rootCause}
              onChange={(e) => setRootCause(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white/70 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
            >
              <option value="">Select the primary cause…</option>
              {ROOT_CAUSES.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>

            <label className="block text-sm font-medium text-slate-700 mt-4 mb-1.5">Resolution notes</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={4}
              placeholder="What was done to close this out? Include any follow-up actions."
              className="w-full rounded-xl border border-slate-200 bg-white/70 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
            />

            <div className="mt-5 flex items-center justify-end gap-2">
              <button onClick={onClose} className="btn-secondary">Cancel</button>
              <button
                onClick={() => resolve.mutate()}
                disabled={!rootCause || notes.length < 5 || resolve.isPending}
                className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {resolve.isPending ? 'Resolving…' : 'Close ticket'}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
