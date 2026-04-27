import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Send, Hash, MessageSquare, Ticket as TicketIcon, AtSign } from 'lucide-react';
import { chatApi, usersApi } from '../lib/api';

const ROLE_TONES = {
  admin:   'bg-red-100 text-red-700',
  manager: 'bg-emerald-100 text-emerald-700',
  agent:   'bg-emerald-100 text-emerald-700',
  rider:   'bg-amber-100 text-amber-700',
};

export default function Chat() {
  const qc = useQueryClient();
  const [search, setSearch] = useSearchParams();
  const channelParam = search.get('channel');

  const channelsQ = useQuery({ queryKey: ['chat', 'channels'], queryFn: chatApi.channels });
  const usersQ    = useQuery({ queryKey: ['users'], queryFn: () => usersApi.list() });
  const users     = usersQ.data?.data ?? [];
  const channels  = channelsQ.data?.data ?? [];

  const activeId = useMemo(() => {
    if (channelParam) return Number(channelParam);
    return channels[0]?.id ?? null;
  }, [channelParam, channels]);

  const messagesQ = useQuery({
    queryKey: ['chat', 'messages', activeId],
    queryFn:  () => chatApi.messages(activeId),
    enabled:  Boolean(activeId),
    refetchInterval: 10000,
  });

  const activeChannel = channels.find((c) => c.id === activeId);
  const messages = messagesQ.data?.data ?? [];

  const setChannel = (id) => {
    setSearch((prev) => { prev.set('channel', String(id)); return prev; });
    qc.invalidateQueries({ queryKey: ['chat', 'channels'] });
  };

  return (
    <div className="p-6 lg:p-8 max-w-[1500px] mx-auto">
      <div className="mb-4">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Team chat</h1>
        <p className="text-sm text-slate-500">Internal channel for ops coordination. Use <code className="text-xs bg-slate-100 px-1 rounded">@name</code> to mention teammates.</p>
      </div>

      <div className="card overflow-hidden flex" style={{ height: 'calc(100vh - 220px)' }}>
        <aside className="w-60 border-r border-slate-200 bg-slate-50/60 flex flex-col">
          <div className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
            Channels
          </div>
          <div className="flex-1 overflow-y-auto p-2">
            {channels.map((c) => {
              const active = c.id === activeId;
              return (
                <button
                  key={c.id}
                  onClick={() => setChannel(c.id)}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-left transition-colors ${active ? 'bg-emerald-100 text-emerald-800 font-medium' : 'text-slate-700 hover:bg-slate-100'}`}
                >
                  <Hash size={14} className="shrink-0" />
                  <span className="truncate flex-1">{c.name}</span>
                  {c.unread_count > 0 && !active && (
                    <span className="min-w-[18px] h-4 px-1 rounded-full bg-emerald-500 text-[9px] font-bold text-white grid place-items-center">
                      {c.unread_count > 99 ? '99+' : c.unread_count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </aside>

        <section className="flex-1 flex flex-col min-w-0">
          <header className="px-5 py-3 border-b border-slate-200 flex items-center gap-2">
            <Hash size={16} className="text-slate-400" />
            <div className="font-semibold text-slate-900">{activeChannel?.name ?? 'Select a channel'}</div>
            {activeChannel?.type === 'general' && (
              <span className="text-[10px] font-semibold uppercase bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">Everyone</span>
            )}
          </header>

          <MessageList messages={messages} isLoading={messagesQ.isLoading} />

          {activeId && <Composer channelId={activeId} users={users} />}
        </section>
      </div>
    </div>
  );
}

function MessageList({ messages, isLoading }) {
  const endRef = useRef(null);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages.length]);

  if (isLoading) {
    return <div className="flex-1 grid place-items-center text-sm text-slate-400">Loading messages…</div>;
  }
  if (messages.length === 0) {
    return (
      <div className="flex-1 grid place-items-center text-center p-8">
        <div>
          <MessageSquare size={32} className="text-slate-300 mx-auto mb-2" />
          <div className="text-sm font-medium text-slate-700">No messages yet</div>
          <div className="text-xs text-slate-500 mt-1">Start the conversation — mention a teammate with @name.</div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-5 space-y-4">
      {messages.map((m, i) => {
        const prev = messages[i - 1];
        const sameAuthor = prev && prev.user_id === m.user_id && (new Date(m.created_at) - new Date(prev.created_at)) < 5 * 60 * 1000;
        return (
          <motion.div
            key={m.id}
            initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}
            className={`flex gap-3 ${sameAuthor ? 'mt-1' : 'mt-4'}`}
          >
            {!sameAuthor ? (
              <div className="h-9 w-9 rounded-full bg-gradient-to-br from-emerald-400 to-emerald-700 text-white font-semibold grid place-items-center text-xs shrink-0">
                {m.user?.name?.split(' ').map((n) => n[0]).slice(0, 2).join('') ?? '?'}
              </div>
            ) : (
              <div className="w-9 shrink-0" />
            )}
            <div className="min-w-0 flex-1">
              {!sameAuthor && (
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="font-semibold text-sm text-slate-900">{m.user?.name ?? 'Unknown'}</span>
                  {m.user?.role && (
                    <span className={`text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded ${ROLE_TONES[m.user.role] ?? 'bg-slate-100 text-slate-600'}`}>
                      {m.user.role}
                    </span>
                  )}
                  <span className="text-[10px] text-slate-400">{formatTime(m.created_at)}</span>
                </div>
              )}
              <div className="text-sm text-slate-800 whitespace-pre-wrap break-words">
                {renderBody(m.body)}
              </div>
              {m.ticket && <TicketCard ticket={m.ticket} />}
            </div>
          </motion.div>
        );
      })}
      <div ref={endRef} />
    </div>
  );
}

function TicketCard({ ticket }) {
  return (
    <Link
      to={`/tickets/${ticket.id}`}
      className="mt-2 inline-flex items-center gap-2 bg-slate-50 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-200 rounded-xl px-3 py-2 max-w-full transition-colors group"
    >
      <div className="h-7 w-7 rounded-lg bg-emerald-100 text-emerald-600 grid place-items-center shrink-0">
        <TicketIcon size={13} />
      </div>
      <div className="min-w-0">
        <div className="font-mono text-[10px] text-slate-500">{ticket.tracking_code}</div>
        <div className="text-xs font-medium text-slate-900 truncate group-hover:text-emerald-700">{ticket.subject}</div>
      </div>
    </Link>
  );
}

function renderBody(body) {
  const parts = body.split(/(@[a-zA-Z0-9._-]+)/g);
  return parts.map((p, i) =>
    p.startsWith('@')
      ? <span key={i} className="bg-emerald-100 text-emerald-700 rounded px-1 font-medium">{p}</span>
      : <span key={i}>{p}</span>,
  );
}

function formatTime(iso) {
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function Composer({ channelId, users }) {
  const qc = useQueryClient();
  const [body, setBody] = useState('');
  const [mentionQ, setMentionQ] = useState(null); // { start, query }
  const inputRef = useRef(null);

  const send = useMutation({
    mutationFn: () => chatApi.send(channelId, body.trim()),
    onSuccess:  () => {
      setBody('');
      qc.invalidateQueries({ queryKey: ['chat', 'messages', channelId] });
      qc.invalidateQueries({ queryKey: ['chat', 'channels'] });
    },
  });

  const onChange = (e) => {
    const v = e.target.value;
    setBody(v);
    const cursor = e.target.selectionStart ?? v.length;
    const upToCursor = v.slice(0, cursor);
    const m = upToCursor.match(/@([a-zA-Z0-9._-]*)$/);
    if (m) setMentionQ({ start: cursor - m[0].length, query: m[1].toLowerCase() });
    else setMentionQ(null);
  };

  const pickMention = (user) => {
    const handle = user.email.split('@')[0];
    const before = body.slice(0, mentionQ.start);
    const afterStart = mentionQ.start + 1 + mentionQ.query.length;
    const after = body.slice(afterStart);
    const next = `${before}@${handle} ${after}`;
    setBody(next);
    setMentionQ(null);
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const submit = (e) => {
    e?.preventDefault?.();
    if (!body.trim() || send.isPending) return;
    send.mutate();
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  const mentionMatches = mentionQ
    ? users.filter((u) =>
        u.email.split('@')[0].toLowerCase().startsWith(mentionQ.query) ||
        u.name.toLowerCase().includes(mentionQ.query),
      ).slice(0, 6)
    : [];

  return (
    <form onSubmit={submit} className="border-t border-slate-200 p-3 relative">
      {mentionMatches.length > 0 && (
        <div className="absolute bottom-full left-3 right-3 mb-1 bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 px-3 py-1.5 bg-slate-50 flex items-center gap-1">
            <AtSign size={10} /> Mention a teammate
          </div>
          {mentionMatches.map((u) => (
            <button
              type="button"
              key={u.id}
              onClick={() => pickMention(u)}
              className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-50 text-left"
            >
              <div className="h-6 w-6 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold grid place-items-center">
                {u.name.split(' ').map((n) => n[0]).slice(0, 2).join('')}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-slate-900 truncate">{u.name}</div>
                <div className="text-[10px] text-slate-500 truncate">@{u.email.split('@')[0]} · {u.role}</div>
              </div>
            </button>
          ))}
        </div>
      )}
      <div className="flex items-end gap-2">
        <textarea
          ref={inputRef}
          value={body}
          onChange={onChange}
          onKeyDown={onKeyDown}
          rows={1}
          placeholder="Message #channel — use @ to mention"
          className="flex-1 resize-none rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          style={{ maxHeight: 120 }}
        />
        <button
          type="submit"
          disabled={!body.trim() || send.isPending}
          className="btn-primary disabled:opacity-40 h-[40px]"
        >
          <Send size={14} />
        </button>
      </div>
    </form>
  );
}
