import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { MessageSquare } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import PerformanceDashboard from '../components/PerformanceDashboard';
import TicketBoard from '../components/TicketBoard';
import NewTicketModal from '../components/NewTicketModal';
import TodoList from '../components/TodoList';
import { ticketsApi } from '../lib/api';

export default function Dashboard() {
  const navigate = useNavigate();
  const [query, setQuery]       = useState('');
  const [status, setStatus]     = useState('');
  const [newOpen, setNewOpen]   = useState(false);

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-[1600px] mx-auto">
      <PageHeader
        title="Operations Dashboard"
        subtitle="Live KPIs and the latest tickets across the courier network."
        query={query} setQuery={setQuery}
        status={status} setStatus={setStatus}
        onNew={() => setNewOpen(true)}
      />

      <PerformanceDashboard />

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2">
          <TicketBoard
            onSelect={(t) => navigate(`/tickets/${t.id}`)}
            filters={{
              view: 'active',
              ...(query  && { q: query }),
              ...(status && { status }),
            }}
          />
        </div>

        <div className="space-y-6">
          <RecentCommentsCard onOpen={(id) => navigate(`/tickets/${id}`)} />
          <TodoList />
        </div>
      </div>

      <NewTicketModal open={newOpen} onClose={() => setNewOpen(false)} />
    </div>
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
    <div className="card overflow-hidden">
      <div className="flex items-center gap-2 px-5 py-4 border-b border-slate-100">
        <div className="h-8 w-8 rounded-lg bg-emerald-50 text-emerald-600 grid place-items-center">
          <MessageSquare size={15} />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Recent comments</h3>
          <p className="text-[11px] text-slate-500">Latest replies across active tickets</p>
        </div>
      </div>

      {isLoading ? (
        <div className="p-5 space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-12 rounded-lg bg-gradient-to-r from-slate-100 via-slate-200 to-slate-100 bg-[length:800px_100%] animate-shimmer" />
          ))}
        </div>
      ) : withComments.length === 0 ? (
        <p className="p-6 text-xs text-slate-500 italic text-center">No recent comments.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {withComments.map((t, i) => (
            <motion.li
              key={t.id}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, delay: i * 0.02 }}
              onClick={() => onOpen?.(t.id)}
              className="px-5 py-3 cursor-pointer hover:bg-slate-50 transition-colors"
            >
              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 mb-0.5">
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
              <p className="mt-0.5 text-[11px] text-slate-400 truncate">on “{t.subject}”</p>
            </motion.li>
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
