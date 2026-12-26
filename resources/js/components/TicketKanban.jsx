import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { statusesApi, ticketsApi, usersApi } from '../lib/api';
import { many, wordsOf } from '../lib/care';
import { useMe } from '../lib/me';
import { ask } from './Ask';
import KanbanBoard from './KanbanBoard';
import ResolutionModal from './ResolutionModal';
import { PriorityBadge, StatusBadge, useTicketStatusMap } from './StatusBadge';
import { Empty, Loading, Panel, Trouble } from './ui';

const URGENCY = ['urgent', 'high', 'normal', 'low'];
const NOBODY = 'nobody';
const RESOLVED_SHOWN = 20;
const MOST = 200;

const age = (iso) => {
  const hours = (Date.now() - new Date(iso)) / 3600e3;
  return hours < 1 ? 'Just now' : hours < 24 ? many(Math.floor(hours), 'hour') : many(Math.floor(hours / 24), 'day');
};

/** Every open ticket on a board: by its step, or by who has it. A drop changes the ticket. */
export default function TicketKanban({ filters, by, onOpen }) {
  const qc = useQueryClient();
  const { me } = useMe();
  const canMove = ['admin', 'manager', 'agent'].includes(me?.role);
  const [going, setGoing] = useState({}); // where a ticket was dropped, until the server has answered
  const [resolving, setResolving] = useState(null);
  const tones = useTicketStatusMap();
  const active = useQuery({ queryKey: ['tickets', 'board', filters], queryFn: () => ticketsApi.list({ ...filters, view: 'active', per_page: MOST }), refetchInterval: 60_000 });
  const done = useQuery({ queryKey: ['tickets', 'board-done', filters], queryFn: () => ticketsApi.list({ ...filters, view: 'resolved', per_page: RESOLVED_SHOWN }), enabled: by === 'step' });
  const statuses = useQuery({ queryKey: ['ticket-statuses'], queryFn: statusesApi.list, staleTime: 60_000 });
  const users = useQuery({ queryKey: ['users'], queryFn: () => usersApi.list(), enabled: by === 'person' });

  const change = useMutation({
    mutationFn: ({ run }) => run(),
    onSettled: async (_, __, { id }) => {
      await Promise.all(['tickets', 'analytics', 'analytics-summary'].map((k) => qc.invalidateQueries({ queryKey: [k] })));
      qc.invalidateQueries({ queryKey: ['ticket', id] });
      setGoing(({ [id]: _gone, ...rest }) => rest);
    },
  });
  const send = (t, to, run) => { setGoing((g) => ({ ...g, [t.id]: to })); change.mutate({ id: t.id, run }); };

  const tickets = useMemo(() => {
    const all = [...(active.data?.data ?? []), ...(by === 'step' ? done.data?.data ?? [] : [])];
    return all.map((t) => ({ ...t, title: `${t.subject}, ${t.vendor?.name ?? t.customer?.name}`, columnId: going[t.id] ?? (by === 'step' ? t.status : String(t.assignee?.id ?? NOBODY)) }))
      .sort((a, b) => URGENCY.indexOf(a.priority) - URGENCY.indexOf(b.priority) || a.created_at.localeCompare(b.created_at));
  }, [active.data, done.data, by, going]);

  const columns = useMemo(() => {
    if (by === 'step') {
      return (statuses.data?.data ?? []).filter((s) => s.key !== 'cancelled')
        .map((s) => ({ id: s.key, title: s.label, dot: tones[s.key]?.dot ?? 'bg-slate-500', ...(s.key === 'resolved' && done.data?.meta?.total > RESOLVED_SHOWN && { note: `last ${RESOLVED_SHOWN}` }) }));
    }
    const has = new Set(tickets.map((t) => t.columnId));
    const people = (users.data?.data ?? []).filter((u) => (u.is_active && u.role !== 'rider') || has.has(String(u.id))).map((u) => ({ id: String(u.id), title: u.name, dot: 'bg-sun-deep' }));
    return [...(has.has(NOBODY) ? [{ id: NOBODY, title: 'Nobody yet', dot: 'bg-amber-500' }] : []), ...people];
  }, [by, statuses.data, users.data, tickets, tones, done.data]);

  async function move(t, to) {
    if (by === 'person') {
      if (to === NOBODY) return;
      const name = columns.find((c) => c.id === to).title;
      // A ticket made by hand tells its customer on WhatsApp who has it.
      if (!t.automatic && !await ask(`Give it to ${name}? The customer gets a WhatsApp message about it.`, 'Give it', 'Leave it')) return;
      send(t, to, () => ticketsApi.assign(t.id, Number(to)));
    } else if (to === 'resolved') {
      setResolving(t);
    } else if (t.status === 'resolved') {
      if (await ask('Open this ticket again? What was written when it was resolved is cleared.', 'Open again', 'Leave it')) send(t, to, () => ticketsApi.reopen(t.id, { status: to }));
    } else {
      send(t, to, () => ticketsApi.update(t.id, { status: to }));
    }
  }

  const first = active.isLoading || statuses.isLoading || (by === 'person' && users.isLoading);
  const wrong = active.error ?? statuses.error ?? (by === 'person' ? users.error : null) ?? change.error;
  const more = (active.data?.meta?.total ?? 0) - (active.data?.data?.length ?? 0);

  return (
    <>
      {wrong && <div className="px-4 sm:px-8"><Trouble>{wordsOf(wrong)}</Trouble></div>}
      {first ? <div className="px-4 sm:px-8"><Panel><Loading /></Panel></div> : columns.length === 0 ? <div className="px-4 sm:px-8"><Panel><Empty>There is no step yet. An admin adds them under Settings.</Empty></Panel></div> : (
        <KanbanBoard label={by === 'step' ? 'Tickets by step' : 'Tickets by person'} columns={columns} cards={tickets} canMove={canMove} onMove={move} onOpen={(t) => onOpen(t)}>
          {(t) => <Card t={t} by={by} />}
        </KanbanBoard>
      )}
      {more > 0 && <p className="soft px-4 text-sm sm:px-8">{many(more, 'older ticket')} not shown here. Look in the list.</p>}
      <ResolutionModal ticket={resolving} open={Boolean(resolving)} onClose={() => setResolving(null)} />
    </>
  );
}

function Card({ t, by }) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5 pr-8">
        <PriorityBadge priority={t.priority} />
        {by === 'person' && <StatusBadge status={t.status} />}
      </div>
      <p className="mt-2 break-words font-semibold leading-snug">{t.subject}</p>
      <p className="break-words text-sm">{t.vendor?.name ?? t.customer?.name}</p>
      {t.automatic && <p className="mt-1 text-sm text-brand-700">From WhatsApp{t.times > 1 ? `, ${t.times} times` : ''}</p>}
      {t.parcels?.length > 0 && <p className="soft break-words text-sm">{t.parcels.slice(0, 3).join(', ')}{t.parcels.length > 3 ? ` and ${t.parcels.length - 3} more` : ''}</p>}
      <p className="soft mt-2 flex items-center justify-between gap-2 text-sm">
        {by === 'step' ? <span className={`min-w-0 truncate ${t.assignee?.name ? '' : 'font-medium text-amber-800'}`}>{t.assignee?.name ?? 'Nobody has it'}</span> : <span>{t.tracking_code}</span>}
        <span className="shrink-0">{age(t.created_at)}</span>
      </p>
    </>
  );
}
