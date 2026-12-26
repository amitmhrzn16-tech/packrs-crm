import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, CheckCheck, Megaphone, Ticket, MessageCircle, MessageSquare, ListTodo, AtSign, UserCheck } from 'lucide-react';
import { notificationsApi } from '../lib/api';
import Icon from './Icon';
import { topButton } from './ui';

const TYPE_ICONS = {
  'ticket.created':    Ticket,
  'ticket.assigned':   UserCheck,
  'ticket.commented':  MessageCircle,
  'ticket.mentioned':  AtSign,
  'todo.assigned':     ListTodo,
  'chat.mentioned':    AtSign,
  'chat.message':      MessageSquare,
};

const TYPE_TONES = {
  'ticket.created':    'bg-brand-100 text-brand-700',
  'ticket.assigned':   'bg-brand-100 text-brand-700',
  'ticket.commented':  'bg-slate-100 text-slate-700',
  'ticket.mentioned':  'bg-amber-100 text-amber-700',
  'todo.assigned':     'bg-purple-100 text-purple-700',
  'chat.mentioned':    'bg-amber-100 text-amber-700',
  'chat.message':      'bg-sky-100 text-sky-700',
};

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const qc = useQueryClient();
  const navigate = useNavigate();

  const { data } = useQuery({
    queryKey: ['notifications'],
    queryFn:  notificationsApi.list,
    refetchInterval: 30000,
  });

  const readOne = useMutation({
    mutationFn: (id) => notificationsApi.read(id),
    onSuccess:  () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
  const readAll = useMutation({
    mutationFn: () => notificationsApi.readAll(),
    onSuccess:  () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  useEffect(() => {
    if (!open) return;
    const onClick = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  const items  = data?.data ?? [];
  const unread = data?.unread_count ?? 0;

  const click = (n) => {
    if (!n.read_at) readOne.mutate(n.id);
    setOpen(false);
    const dest = resolveNotificationDestination(n);
    if (dest) navigate(dest);
  };

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className={topButton}
        aria-label="Notifications"
        aria-expanded={open}
        title="Notifications"
      >
        <Icon name="bell" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-xs font-bold text-white grid place-items-center">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.12 }}
            className="absolute right-0 top-full mt-2 w-[min(380px,calc(100vw-1.5rem))] max-h-[min(520px,70vh)] bg-surface rounded-2xl shadow-2xl border border-slate-200 overflow-hidden z-50 flex flex-col"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
              <div className="font-semibold text-slate-900 text-sm">Notifications</div>
              {unread > 0 && (
                <button
                  onClick={() => readAll.mutate()}
                  className="text-xs text-brand-600 font-medium hover:text-brand-700 inline-flex items-center gap-1"
                >
                  <CheckCheck size={12} /> Mark all read
                </button>
              )}
            </div>

            <div className="overflow-y-auto flex-1">
              {items.length === 0 ? (
                <div className="px-4 py-10 text-center text-xs text-slate-500">
                  You're all caught up.
                </div>
              ) : (
                items.map((n) => {
                  const news = n.type.startsWith('marketing.');
                  const Icon = news ? Megaphone : TYPE_ICONS[n.type] ?? Bell;
                  const tone = TYPE_TONES[n.type] ?? (news ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500');
                  const isUnread = !n.read_at;
                  return (
                    <button
                      key={n.id}
                      onClick={() => click(n)}
                      className={`w-full text-left px-4 py-3 flex items-start gap-3 border-b border-slate-50 hover:bg-slate-50 transition-colors ${isUnread ? 'bg-brand-50/30' : ''}`}
                    >
                      <div className={`h-8 w-8 rounded-lg grid place-items-center shrink-0 ${isUnread ? tone : 'bg-slate-100 text-slate-500'}`}>
                        <Icon size={14} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start gap-2">
                          <div className={`text-sm ${isUnread ? 'font-semibold text-slate-900' : 'text-slate-700'} truncate flex-1`}>
                            {n.title}
                          </div>
                          {isUnread && <span className="w-2 h-2 rounded-full bg-brand-500 mt-1.5 shrink-0" />}
                        </div>
                        {n.body && <div className="text-xs text-slate-500 mt-0.5 line-clamp-2">{n.body}</div>}
                        <div className="text-xs text-slate-500 mt-1">
                          {news ? 'Marketing' : n.actor?.name ?? 'System'} · {relativeTime(n.created_at)}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Resolve the best in-app route for a notification. Tries url first (with
// legacy /tickets?focus= rewrite), then falls back to target_type/target_id
// so notifications with a missing or stale url still open the right thing.
function resolveNotificationDestination(n) {
  // Prefer the row's target_type — it's authoritative.
  if (n.target_type === 'ticket' && n.target_id) {
    return `/tickets/${n.target_id}`;
  }

  if (n.url) {
    // Legacy /tickets?focus=42 → /tickets/42
    const m = n.url.match(/^\/tickets\?(?:[^#]*&)?focus=(\d+)/);
    if (m) return `/tickets/${m[1]}`;
    return n.url;
  }
  return null;
}

function relativeTime(iso) {
  if (!iso) return '';
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60)    return 'just now';
  if (diff < 3600)  return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return new Date(iso).toLocaleDateString();
}
