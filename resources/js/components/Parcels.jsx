import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { careApi } from '../lib/api';
import { day, factsOf, moment, rupees, wordsOf } from '../lib/care';
import { Trouble } from './ui';

/** One vendor's figures from accounting. */
export function Facts({ figures }) {
  return (
    <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 text-[15px]">
      {factsOf(figures).map(([words, value, tone]) => (
        <div key={words} className="contents">
          <dt className="soft">{words}</dt>
          <dd className={`text-right ${tone === 'warn' ? 'font-semibold text-amber-800' : tone === 'strong' ? 'font-semibold' : ''}`}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Where some parcels are now, as accounting answers. */
export function Whereabouts({ answer, shops = false }) {
  return (
    <>
      {answer.problem && <p className="text-sm font-medium text-amber-800">{answer.problem}</p>}
      <ul className="divide-y divide-slate-200">
        {answer.parcels.map((p) => (
          <li key={p.number} className="py-2.5 first:pt-0 last:pb-0">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <b className="font-semibold">{p.number}</b>
              {p.cod !== undefined && p.cod !== null && <span className="text-sm">COD {rupees(p.cod)}</span>}
            </div>
            <p>{p.status}{p.since && <span className="soft text-sm">, since {day(p.since)}</span>}</p>
            {p.ncm_status && <p className="text-sm">NCM{p.ncm_branch ? ` ${p.ncm_branch}` : ''}: {p.ncm_status}{p.ncm_on && <span className="soft">, {moment(p.ncm_on)}</span>}</p>}
            <p className="soft text-sm">{[shops && p.shop, p.booked_on && `booked ${day(p.booked_on)}`].filter(Boolean).join(', ')}</p>
          </li>
        ))}
      </ul>
      {!answer.problem && answer.unknown.length > 0 && <p className="soft mt-2 text-sm">Accounting doesn't know {answer.unknown.join(', ')}.</p>}
    </>
  );
}

/** The parcels on a ticket, asked of accounting while somebody looks. */
export function TicketParcels({ ticket }) {
  const q = useQuery({ queryKey: ['ticket-parcels', ticket.id, ticket.parcels], queryFn: () => careApi.ticketParcels(ticket.id), enabled: ticket.parcels?.length > 0 });
  if (!ticket.parcels?.length) return null;
  return (
    <section>
      <h2 className="mb-2 font-semibold">{ticket.parcels.length > 1 ? 'Its parcels now' : 'Its parcel now'}</h2>
      {q.isLoading ? <p className="soft text-sm">Asking accounting…</p> : q.isError ? <Trouble>{wordsOf(q.error)}</Trouble> : <Whereabouts answer={q.data} />}
    </section>
  );
}

/** Any parcel by its number. */
export function ParcelFinder() {
  const [typed, setTyped] = useState('');
  const [asked, setAsked] = useState('');
  const q = useQuery({ queryKey: ['parcels', asked], queryFn: () => careApi.findParcels(asked), enabled: Boolean(asked), retry: false });
  return (
    <div className="p-4 sm:p-5">
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setAsked(typed.trim()); }}>
        <input type="search" aria-label="Parcel number" placeholder="Parcel number, like OZLDI9MH" value={typed} onChange={(e) => setTyped(e.target.value)} className="field" autoCapitalize="characters" autoComplete="off" />
        <button className="btn" disabled={!typed.trim() || q.isFetching}>{q.isFetching ? 'Looking' : 'Find'}</button>
      </form>
      <div aria-live="polite">
        {asked && q.isError && <p className="mt-3 text-sm font-medium text-amber-800">{wordsOf(q.error)}</p>}
        {asked && q.data && <div className="mt-4"><Whereabouts answer={q.data} shops /></div>}
      </div>
    </div>
  );
}
