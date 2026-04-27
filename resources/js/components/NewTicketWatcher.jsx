import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, BellOff, Sparkles, X } from 'lucide-react';
import { authApi, ticketsApi } from '../lib/api';
import { isMuted, playNewTicketBeep, setMuted } from '../lib/audio';

/**
 * Polls /api/tickets every minute, plays a "ping" + shows a toast when a new
 * ticket is detected, and invalidates the tickets cache so any open board
 * refetches immediately.
 */
export default function NewTicketWatcher() {
  const qc = useQueryClient();
  const [toast, setToast] = useState(null);
  const [muted, setMutedState] = useState(isMuted());
  const seenIdRef = useRef(null);

  // Only watch when a session token is present; otherwise authApi.me would 401.
  const me = useQuery({ queryKey: ['me'], queryFn: () => authApi.me(), retry: false });
  const enabled = Boolean(me.data?.id);

  const watch = useQuery({
    queryKey: ['ticket-watcher'],
    queryFn:  () => ticketsApi.list({ view: 'active', per_page: 1 }),
    enabled,
    refetchInterval: 60_000,    // poll every minute
    refetchOnWindowFocus: true,
    staleTime: 0,
  });

  useEffect(() => {
    const items = watch.data?.data ?? [];
    if (items.length === 0) return;
    const newest = items[0];

    // First successful fetch — set a baseline silently.
    if (seenIdRef.current === null) {
      seenIdRef.current = newest.id;
      return;
    }

    if (newest.id > seenIdRef.current) {
      seenIdRef.current = newest.id;
      playNewTicketBeep();
      qc.invalidateQueries({ queryKey: ['tickets'] });
      qc.invalidateQueries({ queryKey: ['recent-comments'] });
      qc.invalidateQueries({ queryKey: ['analytics-summary'] });
      setToast({
        id:      newest.id,
        subject: newest.subject,
        code:    newest.tracking_code,
      });
    }
  }, [watch.data, qc]);

  // Auto-dismiss toast after 6s.
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  const toggleMute = () => {
    setMuted(!muted);
    setMutedState(!muted);
  };

  if (!enabled) return null;

  return (
    <>
      {/* Mute toggle pinned bottom-right; subtle so it doesn't get in the way. */}
      <button
        type="button"
        onClick={toggleMute}
        title={muted ? 'New-ticket sound is muted — click to enable' : 'Mute new-ticket sound'}
        className="fixed bottom-4 right-4 z-40 h-9 w-9 rounded-full bg-white shadow-card border border-slate-200 grid place-items-center text-slate-500 hover:text-emerald-600 hover:border-emerald-200 transition-colors"
      >
        {muted ? <BellOff size={15} /> : <Bell size={15} />}
      </button>

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0,  scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 280, damping: 22 }}
            className="fixed bottom-16 right-4 z-50 w-80 max-w-[90vw] card p-4 border-l-4 border-l-emerald-500"
          >
            <div className="flex items-start gap-3">
              <div className="h-8 w-8 rounded-lg bg-emerald-50 text-emerald-600 grid place-items-center shrink-0">
                <Sparkles size={15} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">New ticket</p>
                <p className="mt-0.5 text-sm font-medium text-slate-900 truncate">{toast.subject}</p>
                <p className="mt-0.5 text-[11px] text-slate-500 font-mono">{toast.code}</p>
                <a
                  href={`/tickets/${toast.id}`}
                  className="mt-2 inline-block text-xs font-medium text-emerald-700 hover:text-emerald-800"
                >
                  Open →
                </a>
              </div>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="p-1 -mr-1 -mt-1 text-slate-400 hover:text-slate-700 rounded"
                aria-label="Dismiss"
              >
                <X size={14} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
