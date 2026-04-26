import { useState } from 'react';
import PageHeader from '../components/PageHeader';
import TicketBoard from '../components/TicketBoard';
import TicketDetailPane from '../components/TicketDetailPane';
import ResolutionModal from '../components/ResolutionModal';
import NewTicketModal from '../components/NewTicketModal';

export default function Tickets() {
  const [selected, setSelected]   = useState(null);
  const [query, setQuery]         = useState('');
  const [status, setStatus]       = useState('');
  const [vendor, setVendor]       = useState('');
  const [newOpen, setNewOpen]     = useState(false);
  const [resolveFor, setResolveFor] = useState(null);

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-[1600px] mx-auto">
      <PageHeader
        title="Tickets"
        subtitle="Every support request across the network — filter, assign, and close."
        query={query} setQuery={setQuery}
        status={status} setStatus={setStatus}
        vendor={vendor} setVendor={setVendor}
        showVendorFilter
        onNew={() => setNewOpen(true)}
      />

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 order-2 xl:order-1">
          <TicketBoard
            onSelect={setSelected}
            filters={{
              ...(query  && { q: query }),
              ...(status && { status }),
              ...(vendor && { vendor }),
            }}
          />
        </div>
        <div className="order-1 xl:order-2">
          <TicketDetailPane
            selected={selected}
            onResolve={setResolveFor}
            onDeleted={() => setSelected(null)}
          />
        </div>
      </div>

      <ResolutionModal ticket={resolveFor} open={Boolean(resolveFor)} onClose={() => setResolveFor(null)} />
      <NewTicketModal open={newOpen} onClose={() => setNewOpen(false)} />
    </div>
  );
}
