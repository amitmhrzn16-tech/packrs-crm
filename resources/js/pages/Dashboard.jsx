import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import MarketingNews from '../components/MarketingNews';
import NewTicketModal from '../components/NewTicketModal';
import { ParcelFinder } from '../components/Parcels';
import Problems from '../components/Problems';
import TicketBoard from '../components/TicketBoard';
import TodoList from '../components/TodoList';
import { Empty, Page, Panel, Tiles } from '../components/ui';
import { analyticsApi, careApi, ticketsApi } from '../lib/api';
import { useMe } from '../lib/me';

/** What waits for somebody now: the figures, what vendors raised on WhatsApp, and the open tickets. */
export default function Dashboard() {
  const navigate = useNavigate();
  const { admin, may } = useMe();
  const [newOpen, setNewOpen] = useState(false);
  const summary = useQuery({ queryKey: ['analytics', 'summary'], queryFn: () => analyticsApi.summary() });
  const problems = useQuery({ queryKey: ['problems'], queryFn: careApi.problems, enabled: may('tickets.view') });
  const s = summary.data?.stats ?? {};
  const waiting = problems.data?.data ?? [];
  const practising = problems.data?.tickets === 'practice';

  return (
    <Page about="What needs somebody now." action={<button type="button" onClick={() => setNewOpen(true)} className="btn-main w-full sm:w-auto"><Plus size={17} /> New ticket</button>}>
      <Tiles label="The last 30 days" items={[
        { value: s.open_tickets ?? 0, words: 'open tickets', onClick: () => navigate('/tickets') },
        { value: s.urgent_tickets ?? 0, words: 'urgent and open', warn: s.urgent_tickets > 0, onClick: () => navigate('/tickets?priority=urgent') },
        { value: waiting.length, words: 'WhatsApp problems without a ticket', warn: waiting.length > 0 },
        { value: s.avg_resolution_human ?? 'None yet', words: 'to resolve one, on average' },
        { value: `${Math.round(s.resolution_percent ?? 0)}%`, words: 'resolved' },
      ]} />

      <div className="grid items-start gap-x-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <Panel title="Raised on WhatsApp" aside={practising ? 'Practising: no ticket is made by itself' : problems.data?.tickets === 'live' ? 'Tickets make themselves' : null}>
            {waiting.length > 0 ? <Problems rows={waiting} />
              : <Empty>{problems.data?.tickets === 'off' ? <>Nothing is read yet. {admin ? <Link to="/automation" className="font-semibold text-brand-600 underline">Switch it on under Automation</Link> : 'An admin switches it on under Automation.'}</> : 'All clear. Everything vendors raised has a ticket.'}</Empty>}
          </Panel>
          {may('tickets.view') && <MarketingNews />}
          <TicketBoard onSelect={(t) => navigate(`/tickets/${t.id}`)} filters={{ view: 'active' }} />
        </div>
        <div className="mt-5 min-w-0 space-y-5 lg:mt-0">
          <Panel title="Find a parcel" className="!mb-0"><ParcelFinder /></Panel>
          <TodoList />
          <RecentCommentsCard onOpen={(id) => navigate(`/tickets/${id}`)} />
        </div>
      </div>

      <NewTicketModal open={newOpen} onClose={() => setNewOpen(false)} />
    </Page>
  );
}

function RecentCommentsCard({ onOpen }) {
  const { data, isLoading } = useQuery({
    queryKey: ['recent-comments'],
    queryFn:  () => ticketsApi.list({ per_page: 30, view: 'active' }),
    staleTime: 30_000,
  });

  const tickets = data?.data ?? [];
  const withComments = tickets
    .filter((t) => t.latest_comment?.comment)
    .sort((a, b) => {
      const ta = a.latest_comment.created_at ? new Date(a.latest_comment.created_at).getTime() : 0;
      const tb = b.latest_comment.created_at ? new Date(b.latest_comment.created_at).getTime() : 0;
      return tb - ta;
    })
    .slice(0, 6);

  return (
    <div className="panel overflow-hidden">
      <div className="flex items-center gap-2 px-5 py-4 border-b border-slate-100">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Recent comments</h2>
          <p className="text-xs text-slate-500">Latest replies across active tickets</p>
        </div>
      </div>

      {isLoading ? (
        <div className="p-5 space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-12 rounded-lg bg-slate-100 motion-safe:animate-pulse" />
          ))}
        </div>
      ) : withComments.length === 0 ? (
        <p className="p-6 text-xs text-slate-500 text-center">No recent comments.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {withComments.map((t) => (
            <li key={t.id}>
              <button type="button" onClick={() => onOpen?.(t.id)} className="w-full px-5 py-3 text-left transition-colors hover:bg-slate-50">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-0.5">
                <span className="font-mono">{t.tracking_code}</span>
                {t.latest_comment.created_at && (
                  <span>{formatRelative(t.latest_comment.created_at)}</span>
                )}
              </div>
              <p className="text-xs text-slate-800 line-clamp-2 break-words">
                {t.latest_comment.actor_name && (
                  <span className="font-medium">{t.latest_comment.actor_name}: </span>
                )}
                <span className="text-slate-700">{t.latest_comment.comment}</span>
              </p>
              <p className="mt-0.5 text-xs text-slate-500 truncate">on “{t.subject}”</p>
            </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function formatRelative(iso) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}
