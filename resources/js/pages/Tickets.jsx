import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Ticket as TicketIcon, Inbox, CheckCircle2, Clock, Inbox as InboxIcon, Archive, Flame } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import TicketStatTile from '../components/TicketStatTile';
import TicketBoard from '../components/TicketBoard';
import TicketKanban from '../components/TicketKanban';
import NewTicketModal from '../components/NewTicketModal';
import { analyticsApi } from '../lib/api';

const VIEWS = [['step', 'By step'], ['person', 'By person'], ['list', 'List']];
const VIEW_KEY = 'packrs_tickets_view';

const TABS = [
  { id: 'active',   label: 'Active tickets',   icon: InboxIcon },
  { id: 'resolved', label: 'Resolved tickets', icon: Archive },
];

const PERIODS = [
  { id: '1d',  label: 'Today',   days: 1  },
  { id: '7d',  label: '7 days',  days: 7  },
  { id: '30d', label: '30 days', days: 30 },
];

function isoDays(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

export default function Tickets() {
  const navigate = useNavigate();
  const [address] = useSearchParams();
  const [bucket, setBucket]     = useState('active');
  const [period, setPeriod]     = useState('30d');
  const [query, setQuery]       = useState('');
  const [status, setStatus]     = useState('');
  const [vendor, setVendor]     = useState('');
  const [priority, setPriority] = useState(() => address.get('priority') ?? '');
  const [made, setMade] = useState(false);
  const [view, setView] = useState(() => VIEWS.find(([id]) => id === localStorage.getItem(VIEW_KEY))?.[0] ?? 'step');
  const look = (id) => { setView(id); localStorage.setItem(VIEW_KEY, id); };
  const boardFilters = useMemo(() => ({ ...(query && { q: query }), ...(vendor && { vendor }), ...(priority && { priority }), ...(made && { automatic: 1 }) }), [query, vendor, priority, made]);
  const [newOpen, setNewOpen]   = useState(false);

  const days = PERIODS.find((p) => p.id === period)?.days ?? 30;
  const range = useMemo(() => ({ from: isoDays(days - 1), to: isoDays(0) }), [days]);

  const summary = useQuery({
    queryKey: ['analytics-summary', period],
    queryFn:  () => analyticsApi.summary(range),
  });
  const trend = useQuery({
    queryKey: ['analytics-trend', period],
    queryFn:  () => analyticsApi.trend(range),
  });

  const stats = summary.data?.stats ?? {};
  const trendRows = trend.data?.data ?? [];
  const trendCreated  = trendRows.map((r) => Number(r.created)  || 0);
  const trendResolved = trendRows.map((r) => Number(r.resolved) || 0);
  const trendOpen = trendCreated.map((c, i) => Math.max(0, c - (trendResolved[i] || 0)));

  const togglePriority = (p) => setPriority((curr) => (curr === p ? '' : p));

  return (
    <div className="page space-y-5">
      <PageHeader
        subtitle="Every problem, who has it, and what is left to do."
        query={query} setQuery={setQuery}
        showStatusFilter={view === 'list'}
        status={bucket === 'resolved' ? '' : status}
        setStatus={bucket === 'resolved' ? () => {} : setStatus}
        vendor={vendor} setVendor={setVendor}
        priority={priority} setPriority={setPriority}
        showVendorFilter
        showPriorityFilter
        onNew={() => setNewOpen(true)}
      />

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div role="group" aria-label="Show the tickets" className="grid w-full grid-cols-3 rounded-xl bg-slate-100 p-1 sm:inline-grid sm:w-auto">
          {VIEWS.map(([id, words]) => (
            <button key={id} type="button" aria-pressed={view === id} onClick={() => look(id)} className={`min-h-[44px] rounded-lg px-4 text-sm font-semibold ${view === id ? 'bg-surface text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>{words}</button>
          ))}
        </div>
        <label className="flex min-h-[44px] items-center gap-2 text-sm font-medium"><input type="checkbox" checked={made} onChange={(e) => setMade(e.target.checked)} className="h-[18px] w-[18px]" /> Only from WhatsApp</label>
        {view !== 'list' && <span className="soft text-sm">{view === 'step' ? 'Drag a ticket to its next step.' : 'Drag a ticket to whoever should have it.'}</span>}
      </div>

      {view !== 'list' ? <div className="-mx-4 sm:-mx-8"><TicketKanban by={view} filters={boardFilters} onOpen={(t) => navigate(`/tickets/${t.id}`)} /></div> : (
        <div className="panel overflow-hidden">
          <div className="flex flex-wrap items-center gap-1 border-b px-2 pt-2 border-slate-100">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = bucket === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setBucket(t.id)}
                  className={`relative inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium rounded-t-lg transition-colors ${
   active ? 'text-brand-700 bg-brand-50/50' : 'text-slate-500 hover:text-slate-800'
   }`}
                >
                  <Icon size={14} />
                  {t.label}
                  {active && (
                    <span className="absolute left-2 right-2 -bottom-px h-0.5 bg-brand-600 rounded-full" />
                  )}
                </button>
              );
            })}
          </div>

          <TicketBoard
            embedded
            onSelect={(t) => navigate(`/tickets/${t.id}`)}
            onNewTicket={() => setNewOpen(true)}
            filters={{
              view:     bucket,
              ...(query     && { q: query }),
              ...(bucket === 'active' && status && { status }),
              ...(vendor    && { vendor }),
              ...(priority  && { priority }),
              ...(made      && { automatic: 1 }),
            }}
          />
        </div>
      )}

      {/* Period selector */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-700">Performance · {PERIODS.find((p) => p.id === period)?.label}</h2>
        <div className="inline-flex rounded-xl bg-slate-100 p-0.5">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriod(p.id)}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
 period === p.id ? 'bg-surface text-brand-700' : 'text-slate-500 hover:text-slate-800'
 }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <TicketStatTile
          label="Total tickets"
          value={stats.total_tickets ?? 0}
          icon={TicketIcon}
          tone="indigo"
          trend={trendCreated}
          hint={`${days} day${days === 1 ? '' : 's'}`}
        />
        <TicketStatTile
          label="Open"
          value={stats.open_tickets ?? 0}
          icon={Inbox}
          tone="amber"
          trend={trendOpen}
          hint="Tap to view active"
          active={bucket === 'active' && !status}
          onClick={() => { look('list'); setBucket('active'); setStatus(''); }}
        />
        <TicketStatTile
          label="Resolved"
          value={stats.resolved_tickets ?? 0}
          icon={CheckCircle2}
          tone="emerald"
          trend={trendResolved}
          hint="Tap to view resolved"
          active={bucket === 'resolved'}
          onClick={() => { look('list'); setBucket('resolved'); }}
        />
        <TicketStatTile
          label="Urgent open"
          value={stats.urgent_tickets ?? 0}
          icon={Flame}
          tone="red"
          trend={trendOpen}
          delta={stats.urgent_tickets > 0 ? 'Needs attention' : 'All calm'}
          active={priority === 'urgent'}
          onClick={() => togglePriority('urgent')}
        />
      </div>

      <TicketStatTile.Resolution
        avgResolution={stats.avg_resolution_human}
        rate={stats.resolution_percent}
      />

      <NewTicketModal open={newOpen} onClose={() => setNewOpen(false)} />
    </div>
  );
}

// Lightweight summary bar — sits as a row beneath the four tiles.
function ResolutionBar({ avgResolution, rate }) {
  const pct = Math.max(0, Math.min(100, Number(rate) || 0));
  return (
    <div className="panel p-4 flex items-center gap-4 flex-wrap">
      <div className="flex items-center gap-2 text-sm">
        <Clock size={15} className="text-slate-500" />
        <span className="text-slate-500">Avg. resolution</span>
        <span className="font-semibold text-slate-900">{avgResolution ?? 'None yet'}</span>
      </div>
      <div className="h-4 w-px bg-slate-200 hidden sm:block" />
      <div className="flex-1 flex items-center gap-3 min-w-[200px]">
        <span className="text-sm text-slate-500">Resolution rate</span>
        <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full bg-brand-600 transition-colors"
            style={{ width: `${pct}%` }}
          />
        </div>
        <span className="text-sm font-semibold text-brand-700 tabular-nums w-12 text-right">{pct.toFixed(0)}%</span>
      </div>
    </div>
  );
}

// Attach as a static so the JSX above stays compact.
TicketStatTile.Resolution = ResolutionBar;
