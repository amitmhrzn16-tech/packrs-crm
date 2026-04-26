import { useState } from 'react';
import PageHeader from '../components/PageHeader';
import PerformanceDashboard from '../components/PerformanceDashboard';
import TicketBoard from '../components/TicketBoard';
import TicketDetailPane from '../components/TicketDetailPane';
import ResolutionModal from '../components/ResolutionModal';
import NewTicketModal from '../components/NewTicketModal';
import TodoList from '../components/TodoList';

export default function Dashboard() {
  const [selected, setSelected] = useState(null);
  const [query, setQuery]       = useState('');
  const [status, setStatus]     = useState('');
  const [newOpen, setNewOpen]   = useState(false);
  const [resolveFor, setResolveFor] = useState(null);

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
            onSelect={setSelected}
            filters={{
              ...(query  && { q: query }),
              ...(status && { status }),
            }}
          />
        </div>

        <div className="space-y-6">
          <TodoList />
          <TicketDetailPane selected={selected} onResolve={setResolveFor} />
        </div>
      </div>

      <ResolutionModal ticket={resolveFor} open={Boolean(resolveFor)} onClose={() => setResolveFor(null)} />
      <NewTicketModal open={newOpen} onClose={() => setNewOpen(false)} />
    </div>
  );
}
