import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Ticket as TicketIcon, Inbox, CheckCircle2, Clock, Inbox as InboxIcon, Archive } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import StatCard from '../components/StatCard';
import TicketBoard from '../components/TicketBoard';
import NewTicketModal from '../components/NewTicketModal';
import { analyticsApi } from '../lib/api';

const TABS = [
  { id: 'active',   label: 'Active tickets',   icon: InboxIcon },
  { id: 'resolved', label: 'Resolved tickets', icon: Archive },
];

export default function Tickets() {
  const navigate = useNavigate();
  const [bucket, setBucket]     = useState('active');
  const [query, setQuery]       = useState('');
  const [status, setStatus]     = useState('');
  const [vendor, setVendor]     = useState('');
  const [priority, setPriority] = useState('');
  const [newOpen, setNewOpen]   = useState(false);

  const summary = useQuery({ queryKey: ['analytics-summary'], queryFn: () => analyticsApi.summary() });
  const stats = summary.data?.stats ?? {};

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-[1600px] mx-auto">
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

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="Total tickets"  value={stats.total_tickets    ?? '—'} icon={TicketIcon}   tone="indigo"  />
        <StatCard label="Open"           value={stats.open_tickets     ?? '—'} icon={Inbox}        tone="amber"   />
        <StatCard label="Resolved"       value={stats.resolved_tickets ?? '—'} icon={CheckCircle2} tone="emerald" />
        <StatCard label="Avg resolution" value={stats.avg_resolution_human ?? '—'} icon={Clock}    tone="indigo"  />
      </div>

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

        <TicketBoard
          embedded
          onSelect={(t) => navigate(`/tickets/${t.id}`)}
          filters={{
            view:     bucket,
            ...(query     && { q: query }),
            ...(bucket === 'active' && status && { status }),
            ...(vendor    && { vendor }),
            ...(priority  && { priority }),
          }}
        />
      </div>

      <NewTicketModal open={newOpen} onClose={() => setNewOpen(false)} />
    </div>
  );
}
