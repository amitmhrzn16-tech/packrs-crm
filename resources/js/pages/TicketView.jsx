import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, MessageSquare, ListChecks, FileDown } from 'lucide-react';
import { ticketsApi } from '../lib/api';
import TicketDetailPane from '../components/TicketDetailPane';
import ResolutionModal from '../components/ResolutionModal';
import LogTimeline from '../components/LogTimeline';

const TABS = [
  { id: 'detail',   label: 'Conversation', icon: MessageSquare },
  { id: 'activity', label: 'Activity',     icon: ListChecks },
  { id: 'notes',    label: 'Notes',        icon: FileDown },
];

export default function TicketView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [resolveFor, setResolveFor] = useState(null);

  const detail = useQuery({
    queryKey: ['ticket', Number(id)],
    queryFn:  () => ticketsApi.get(id),
    enabled:  Boolean(id),
  });

  const ticket = detail.data?.data;

  return (
    <div className="p-6 lg:p-8 max-w-[1400px] mx-auto space-y-5">
      <Link
        to="/tickets"
        className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft size={15} /> Back to tickets
      </Link>

      {detail.isLoading && (
        <div className="card p-10 text-center text-sm text-slate-500">Loading ticket…</div>
      )}

      {detail.isError && (
        <div className="card p-10 text-center text-sm text-red-600">Could not load this ticket.</div>
      )}

      {ticket && (
        <TicketDetailPane
          selected={ticket}
          onResolve={setResolveFor}
          onDeleted={() => navigate('/tickets')}
          fullPage
        />
      )}

      <ResolutionModal
        ticket={resolveFor}
        open={Boolean(resolveFor)}
        onClose={() => setResolveFor(null)}
        onResolved={() => navigate('/tickets')}
      />
    </div>
  );
}
