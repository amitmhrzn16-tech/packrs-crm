import { useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';
import { authApi, chatApi, notificationsApi } from '../lib/api';
import { playChatBlip, playMentionBeep } from '../lib/audio';

/**
 * Background poller for chat:
 *  - new messages anywhere → soft "blip"
 *  - new @-mention notification → louder triple-tone
 *
 * Suppressed while the user is on /chat (they're already looking at it).
 */
export default function ChatWatcher() {
  const qc = useQueryClient();
  const location = useLocation();
  const onChatPage = location.pathname.startsWith('/chat');

  const me = useQuery({ queryKey: ['me'], queryFn: () => authApi.me(), retry: false });
  const enabled = Boolean(me.data?.id);

  const channels = useQuery({
    queryKey: ['chat-watcher'],
    queryFn:  chatApi.channels,
    enabled,
    refetchInterval: 5_000,            // chat sound within ~5s
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    staleTime: 0,
  });

  const notifications = useQuery({
    queryKey: ['notifications'],
    queryFn:  notificationsApi.list,
    enabled,
    refetchInterval: 5_000,            // mention sound within ~5s
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });

  const seenUnreadRef = useRef(null);
  const seenNotifIdRef = useRef(null);

  // Ping on plain new chat messages (sum of unread_count across channels increases).
  useEffect(() => {
    const list = channels.data?.data ?? [];
    if (list.length === 0) return;
    const total = list.reduce((s, c) => s + (Number(c.unread_count) || 0), 0);

    if (seenUnreadRef.current === null) {
      seenUnreadRef.current = total;
      return;
    }

    if (total > seenUnreadRef.current) {
      seenUnreadRef.current = total;
      if (!onChatPage) {
        playChatBlip();
        qc.invalidateQueries({ queryKey: ['chat'] });
      }
    } else if (total < seenUnreadRef.current) {
      // User opened a channel and read some messages — keep the baseline aligned.
      seenUnreadRef.current = total;
    }
  }, [channels.data, onChatPage, qc]);

  // Louder ping when a new mention notification arrives.
  useEffect(() => {
    const items = notifications.data?.data ?? [];
    if (items.length === 0) return;
    const unread = items.filter((n) => !n.read_at);
    const newestUnread = unread[0];

    if (seenNotifIdRef.current === null) {
      seenNotifIdRef.current = items[0]?.id ?? 0;
      return;
    }

    if (newestUnread && newestUnread.id > seenNotifIdRef.current) {
      seenNotifIdRef.current = newestUnread.id;
      const t = newestUnread.type ?? '';
      if (t.includes('mentioned')) {
        playMentionBeep();
      } else if (t === 'chat.message' && !onChatPage) {
        // Belt-and-braces: ensure the chat sound plays even if the per-channel
        // unread_count diff didn't fire (e.g. caches out of sync).
        playChatBlip();
      }
    } else if (items[0] && items[0].id > seenNotifIdRef.current) {
      seenNotifIdRef.current = items[0].id;
    }
  }, [notifications.data]);

  return null;
}
