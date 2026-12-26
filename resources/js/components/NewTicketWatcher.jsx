import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { createPortal } from 'react-dom';
import { Ticket, X } from 'lucide-react';
import Icon from './Icon';
import { topButton } from './ui';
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
        aria-label={muted ? 'Sound for new tickets is off' : 'Sound for new tickets is on'}
        title={muted ? 'Sound for new tickets is off. Press to switch it on.' : 'Sound for new tickets is on. Press to switch it off, or hold Shift to hear it.'}
        className={topButton}
      >
        <Icon name={muted ? 'silent' : 'sound'} />
      </button>

      {createPortal(<AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0,  scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 280, damping: 22 }}
            className="fixed bottom-20 right-4 z-50 w-80 max-w-[90vw] rounded-2xl border border-slate-300 bg-surface p-4 shadow-xl lg:bottom-5"
          >
            <div className="flex items-start gap-3">
              <div
                className="h-8 w-8 rounded-lg bg-brand-50 text-brand-600 grid place-items-center shrink-0"
              >
                <Ticket size={15} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-brand-700">New ticket</p>
                <p className="mt-0.5 text-sm font-medium text-slate-900 truncate">{toast.subject}</p>
                <p className="mt-0.5 text-xs text-slate-500 font-mono">{toast.code}</p>
                <button
                  type="button"
                  onClick={openTicket}
                  className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:text-brand-800"
                >
                  Open ticket
                </button>
              </div>
              <button
                type="button"
                onClick={acknowledge}
                className="p-1 -mr-1 -mt-1 text-slate-500 hover:text-slate-700 rounded"
                aria-label="Dismiss and stop sound"
                title="Dismiss and stop sound"
              >
                <X size={14} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>, document.body)}
    </>
  );
}
