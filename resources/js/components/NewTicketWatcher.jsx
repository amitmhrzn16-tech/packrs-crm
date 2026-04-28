import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, BellOff, Sparkles, X } from 'lucide-react';
import { authApi, ticketsApi } from '../lib/api';
import { isMuted, playNewTicketBeep, setMuted, startNewTicketLoop, stopNewTicketLoop } from '../lib/audio';

/**
 * Polls /api/tickets every minute. When a new ticket arrives, plays a looping
 * "ping" until the user opens the ticket (or dismisses the toast / mutes).
 * Also invalidates the tickets cache so any open board refetches immediately.
 */
export default function NewTicketWatcher() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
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
    refetchInterval: 5_000,    // poll every 5s so a new ticket pings within ~5s
    refetchIntervalInBackground: false, // pause when the tab is hidden
    refetchOnWindowFocus: true,
    staleTime: 0,
  });

  // Detect new tickets and start the audio loop.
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
      qc.invalidateQueries({ queryKey: ['tickets'] });
      qc.invalidateQueries({ queryKey: ['recent-comments'] });
      qc.invalidateQueries({ queryKey: ['analytics-summary'] });
      setToast({
        id:      newest.id,
        subject: newest.subject,
        code:    newest.tracking_code,
      });
      startNewTicketLoop();   // pings every 2.5s until acknowledged
    }
  }, [watch.data, qc]);

  // Auto-stop the loop if the user navigates to the new ticket's page.
  useEffect(() => {
    if (!toast) return;
    if (location.pathname === `/tickets/${toast.id}`) {
      stopNewTicketLoop();
      setToast(null);
    }
  }, [location.pathname, toast]);

  // Stop the loop if the watcher unmounts (e.g. logout).
  useEffect(() => () => stopNewTicketLoop(), []);

  const acknowledge = () => {
    stopNewTicketLoop();
    setToast(null);
  };

  const openTicket = () => {
    if (!toast) return;
    stopNewTicketLoop();
    const id = toast.id;
    setToast(null);
    navigate(`/tickets/${id}`);
  };

  const toggleMute = (e) => {
    // Shift-click → test the sound without changing mute state.
    if (e?.shiftKey) {
      try { playNewTicketBeep({ force: true }); } catch {}
      return;
    }
    const next = !muted;
    setMuted(next);
    setMutedState(next);
    if (next) {
      // Muting also stops any active alert loop.
      stopNewTicketLoop();
    } else {
      // Unmute confirmation ping.
      setTimeout(() => playNewTicketBeep(), 50);
    }
  };

  if (!enabled) return null;

  return (
    <>
      <button
        type="button"
        onClick={toggleMute}
        title={muted ? 'New-ticket sound is muted — click to enable. Shift-click to test.' : 'Mute new-ticket sound. Shift-click to test.'}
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
              <motion.div
                animate={{ scale: [1, 1.08, 1] }}
                transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
                className="h-8 w-8 rounded-lg bg-emerald-50 text-emerald-600 grid place-items-center shrink-0"
              >
                <Sparkles size={15} />
              </motion.div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">New ticket</p>
                <p className="mt-0.5 text-sm font-medium text-slate-900 truncate">{toast.subject}</p>
                <p className="mt-0.5 text-[11px] text-slate-500 font-mono">{toast.code}</p>
                <button
                  type="button"
                  onClick={openTicket}
                  className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800"
                >
                  Open ticket →
                </button>
              </div>
              <button
                type="button"
                onClick={acknowledge}
                className="p-1 -mr-1 -mt-1 text-slate-400 hover:text-slate-700 rounded"
                aria-label="Dismiss and stop sound"
                title="Dismiss and stop sound"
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
