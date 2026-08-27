import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Ticket as TicketIcon, Inbox, CheckCircle2, Clock, Inbox as InboxIcon, Archive, Flame } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import TicketStatTile from '../components/TicketStatTile';
import TicketBoard from '../components/TicketBoard';
import NewTicketModal from '../components/NewTicketModal';
import { analyticsApi } from '../lib/api';
import { useTicketOptions } from '../lib/ticketOptions';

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
  const [bucket, setBucket]     = useState('active');
  const [period, setPeriod]     = useState('30d');
  const [query, setQuery]       = useState('');
  const [status, setStatus]     = useState('');
  const [vendor, setVendor]     = useState('');
  const [priority, setPriority] = useState('');
  const [channel, setChannel]   = useState('');
  const [category, setCategory] = useState('');
  const [newOpen, setNewOpen]   = useState(false);

  const { channels, issueCategories } = useTicketOptions();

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
    <div className="p-6 lg:p-8 space-y-5 max-w-[1600px] mx-auto">
      <PageHeader
        title="Tickets"
        subtitle="Every support request across the network — filter, assign, and close."
        query={query} setQuery={setQuery}
        status={bucket === 'resolved' ? '' : status}
        setStatus={bucket === 'resolved' ? () => {} : setStatus}
        vendor={vendor} setVendor={setVendor}
        priority={priority} setPriority={setPriority}
        showVendorFilter
        showPriorityFilter
        onNew={() => setNewOpen(true)}
      />

      {/* Period selector */}
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-700">Performance · {PERIODS.find((p) => p.id === period)?.label}</h2>
        <div className="inline-flex rounded-xl bg-slate-100 p-0.5">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriod(p.id)}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                period === p.id ? 'bg-white shadow-sm text-emerald-700' : 'text-slate-500 hover:text-slate-800'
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
          onClick={() => { setBucket('active'); setStatus(''); }}
        />
        <TicketStatTile
          label="Resolved"
          value={stats.resolved_tickets ?? 0}
          icon={CheckCircle2}
          tone="emerald"
          trend={trendResolved}
          hint="Tap to view resolved"
          active={bucket === 'resolved'}
          onClick={() => setBucket('resolved')}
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

      <div className="card overflow-hidden">
        <div className="flex items-center gap-1 px-2 pt-2 border-b border-slate-100">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = bucket === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setBucket(t.id)}
                className={`relative inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium rounded-t-lg transition-colors ${
                  active ? 'text-emerald-700 bg-emerald-50/50' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon size={14} />
                {t.label}
                {active && (
                  <span className="absolute left-2 right-2 -bottom-px h-0.5 bg-emerald-600 rounded-full" />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 px-4 py-2.5 border-b border-slate-100 bg-slate-50/50">
          <span className="text-[11px] uppercase tracking-wider font-semibold text-slate-400">Intake</span>
          <select
            value={channel}
            onChange={(e) => setChannel(e.target.value)}
            className={filterCls}
          >
            <option value="">All channels</option>
            {channels.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className={filterCls}
          >
            <option value="">All issue categories</option>
            {issueCategories.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
          {(channel || category) && (
            <button
              type="button"
              onClick={() => { setChannel(''); setCategory(''); }}
              className="text-xs text-slate-500 hover:text-slate-700"
            >
              Clear
            </button>
          )}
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
            ...(channel   && { channel }),
            ...(category  && { issue_category: category }),
          }}
        />
      </div>

      <NewTicketModal open={newOpen} onClose={() => setNewOpen(false)} />
    </div>
  );
}

const filterCls = 'text-xs rounded-lg border border-slate-200 bg-white px-2 py-1.5 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none';

// Lightweight summary bar — sits as a row beneath the four tiles.
function ResolutionBar({ avgResolution, rate }) {
  const pct = Math.max(0, Math.min(100, Number(rate) || 0));
  return (
    <div className="card p-4 flex items-center gap-4 flex-wrap">
      <div className="flex items-center gap-2 text-sm">
        <Clock size={15} className="text-slate-500" />
        <span className="text-slate-500">Avg. resolution</span>
        <span className="font-semibold text-slate-900">{avgResolution ?? '—'}</span>
      </div>
      <div className="h-4 w-px bg-slate-200 hidden sm:block" />
      <div className="flex-1 flex items-center gap-3 min-w-[200px]">
        <span className="text-sm text-slate-500">Resolution rate</span>
        <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-emerald-400 to-emerald-600 transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
        <span className="text-sm font-semibold text-emerald-700 tabular-nums w-12 text-right">{pct.toFixed(0)}%</span>
      </div>
    </div>
  );
}

// Attach as a static so the JSX above stays compact.
TicketStatTile.Resolution = ResolutionBar;
