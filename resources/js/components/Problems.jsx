import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { careApi } from '../lib/api';
import { saidWhen, wordsOf } from '../lib/care';
import { useMe } from '../lib/me';
import { State, Trouble } from './ui';

/** What vendors raised on WhatsApp that has no ticket yet, and who it would go to. */
export default function Problems({ rows, withVendor = true }) {
  const qc = useQueryClient();
  const nav = useNavigate();
  const { me } = useMe();
  const canAct = ['admin', 'manager', 'agent'].includes(me?.role);
  const again = () => ['problems', 'care', 'tickets', 'vendors'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
  const make = useMutation({ mutationFn: (id) => careApi.makeTicket(id), onSuccess: (r) => { again(); nav(`/tickets/${r.ticket_id}`); } });
  const settle = useMutation({ mutationFn: (id) => careApi.settle(id), onSuccess: again });
  const busy = make.isPending || settle.isPending;
  const wrong = make.error ?? settle.error;

  return (
    <>
      {wrong && <div className="px-4 pt-4 sm:px-5"><Trouble>{wordsOf(wrong)}</Trouble></div>}
      {rows.map((p) => (
        <div key={p.id} className="panel-row flex-wrap items-start sm:flex-nowrap">
          <div className="min-w-0 flex-1 basis-full sm:basis-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {withVendor && <Link to={`/vendors?open=${p.vendor?.id ?? ''}`} className="break-words font-semibold hover:underline">{p.vendor?.name ?? 'A group with no vendor'}</Link>}
              <State tone="warn">{p.label}</State>
            </div>
            <p className="soft mt-0.5 text-sm">{saidWhen(p)}{p.parcels.length > 0 && <>, parcel <span className="font-medium text-slate-900">{p.parcels.join(', ')}</span></>}</p>
            {p.words && <p className="mt-1 text-sm">“{p.words}”</p>}
            {p.would_go_to && <p className="mt-1 text-sm">Would go to <b className="font-semibold">{p.would_go_to}</b></p>}
          </div>
          {canAct && (
            <div className="flex shrink-0 gap-2">
              {p.vendor && <button type="button" className="btn" disabled={busy} onClick={() => make.mutate(p.id)}>Make ticket</button>}
              <button type="button" className="btn-quiet" disabled={busy} onClick={() => settle.mutate(p.id)}>Settled</button>
            </div>
          )}
        </div>
      ))}
    </>
  );
}
