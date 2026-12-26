import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Empty, Loading, Page, Panel, State, Switch, Trouble } from '../components/ui';
import { ask } from '../components/Ask';
import { automationApi } from '../lib/api';
import { many, moment, wordsOf } from '../lib/care';

const MODES = [
  ['off', 'Off', 'Tickets are made by hand.'],
  ['practice', 'Practise', 'Shows on Today what it would do. No ticket is made.'],
  ['live', 'Live', 'Makes each ticket and gives it to somebody.'],
];

/** What runs by itself: the link to accounting, and which WhatsApp problem becomes whose ticket. */
export default function Automation() {
  const qc = useQueryClient();
  const { data: s, isLoading, error } = useQuery({ queryKey: ['automation'], queryFn: automationApi.get, retry: false });
  const change = useMutation({
    mutationFn: ({ run }) => run(),
    onSuccess: (next) => { qc.setQueryData(['automation'], next); ['problems', 'vendors', 'care', 'tickets'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })); },
  });
  const set = (payload) => change.mutate({ run: () => automationApi.update(payload) });
  if (isLoading) return <Page><Panel><Loading /></Panel></Page>;
  if (!s) return <Page><Trouble>{wordsOf(error)}</Trouble></Page>;

  return (
    <Page about="Vendors, parcels and COD come from accounting. What vendors raise on WhatsApp becomes a ticket with a name on it.">
      <Trouble>{change.isError && wordsOf(change.error)}</Trouble>
      <Accounting s={s} busy={change.isPending} set={set} change={change} />

      <Marketing s={s} busy={change.isPending} set={set} change={change} />

      <Panel title="Tickets from WhatsApp problems" aside={s.waiting > 0 ? `${many(s.waiting, 'problem')} without a ticket` : null}>
        <fieldset className="grid gap-px bg-slate-200 sm:grid-cols-3" disabled={change.isPending}>
          <legend className="sr-only">Tickets from WhatsApp problems</legend>
          {MODES.map(([key, name, about]) => (
            <label key={key} className={`flex cursor-pointer items-start gap-3 px-4 py-3.5 sm:px-5 ${s.tickets === key ? 'bg-sun-pale dark:bg-slate-100' : 'bg-surface hover:bg-slate-50'}`}>
              <input type="radio" name="tickets" className="mt-1 h-[18px] w-[18px]" checked={s.tickets === key} onChange={() => set({ tickets: key })} />
              <span><b className="block font-semibold">{name}</b><span className="soft text-sm">{about}</span></span>
            </label>
          ))}
        </fieldset>
        <div className="panel-row">
          <div className="min-w-0 flex-1">
            <span id="alerts" className="block font-semibold">Tell the team on Slack and by mail too</span>
            <span className="soft block text-sm">Off: whoever gets a ticket sees it in the bell here. A vendor is never written to.</span>
          </div>
          <Switch id="alerts" on={s.alerts_on} busy={change.isPending} onFlip={() => set({ alerts_on: !s.alerts_on })} />
        </div>
      </Panel>

      <Panel title="Who gets which ticket" aside="The one with the fewest open tickets, unless you name somebody">
        <div className="hidden grid-cols-[minmax(0,1.3fr)_110px_minmax(0,1.3fr)_minmax(0,1fr)_68px] gap-4 border-b border-slate-200 px-5 py-2 text-sm font-medium text-slate-600 md:grid" aria-hidden="true">
          <span>Problem</span><span>Urgency</span><span>Goes to</span><span>Next one to</span><span>Ticket</span>
        </div>
        {s.rules.map((r) => <Rule key={r.kind} r={r} people={s.people} busy={change.isPending} save={(p) => change.mutate({ run: () => automationApi.rule(r.kind, p) })} />)}
      </Panel>

      <Panel title="Groups with no vendor yet">
        {s.groups_without_a_vendor.length === 0 ? <Empty>{s.groups_read_at ? 'Every group with a problem has its vendor.' : 'The groups wait for the reader on the Mac, which accounting sets up under WhatsApp Labels.'}</Empty> : (
          <>
            <p className="soft px-4 pt-3 text-sm sm:px-5">A problem in these groups can't become a ticket. Choose their vendor in accounting, under WhatsApp Labels.</p>
            <ul className="flex flex-wrap gap-2 px-4 py-3.5 sm:px-5">{s.groups_without_a_vendor.map((g) => <li key={g} className="rounded-lg bg-slate-100 px-3 py-1.5 text-sm font-medium">{g}</li>)}</ul>
          </>
        )}
      </Panel>
    </Page>
  );
}

function Accounting({ s, busy, set, change }) {
  const [key, setKey] = useState('');
  const [url, setUrl] = useState('');
  const [asking, setAsking] = useState(false);
  const editing = asking || !s.has_key;

  function save(e) {
    e.preventDefault();
    change.mutate({ run: () => automationApi.link({ key: key.trim(), ...(url.trim() && { url: url.trim() }) }) }, { onSuccess: () => { setKey(''); setAsking(false); } });
  }

  return (
    <Panel title="Accounting" aside={s.has_key ? <State tone={s.problem ? 'warn' : s.accounting_on ? 'ok' : 'none'}>{s.problem ? 'Needs you' : s.accounting_on ? 'Reading' : 'Linked, not reading'}</State> : null}>
      {s.has_key && (
        <div className="panel-row items-start">
          <div className="min-w-0 flex-1">
            <span id="reading" className="block font-semibold">Read vendors, parcels, COD and problems</span>
            <span className="soft block text-sm">About every 10 minutes while somebody has the system open. It only reads: nothing is changed in accounting.</span>
            {s.problem ? <span className="mt-1 block text-sm font-medium text-amber-800">{s.problem}</span>
              : s.accounting_on && s.figures_read_at && <span className="soft mt-1 block text-sm">{many(s.vendors, 'vendor')} with figures, read {moment(s.figures_read_at)}.</span>}
          </div>
          <Switch id="reading" on={s.accounting_on} busy={busy} onFlip={() => set({ accounting_on: !s.accounting_on })} />
        </div>
      )}
      {editing ? (
        <form onSubmit={save} className="grid gap-4 border-t border-slate-200 px-4 py-4 first:border-t-0 sm:px-5">
          <p className="soft max-w-prose text-sm">In accounting, open Settings, then Claude, choose “Support system”, and make a key. Paste it here. It is tried before it is kept.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium">Key from accounting
              <input type="password" required autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} className="field mt-1.5" />
            </label>
            <label className="text-sm font-medium">Accounting's address
              <input type="url" placeholder={s.address} value={url} onChange={(e) => setUrl(e.target.value)} className="field mt-1.5" />
            </label>
          </div>
          <div className="flex gap-2">
            <button className="btn-main" disabled={busy || !key.trim()}>{busy ? 'Testing' : 'Save and test'}</button>
            {s.has_key && <button type="button" className="btn" onClick={() => setAsking(false)}>Keep the old one</button>}
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2 border-t border-slate-200 px-4 py-3 sm:px-5">
          <button type="button" className="btn" disabled={busy || !s.accounting_on} onClick={() => change.mutate({ run: automationApi.readNow })}>{busy ? 'Reading' : 'Read now'}</button>
          <button type="button" className="btn-quiet" onClick={() => setAsking(true)}>Change the key</button>
        </div>
      )}
    </Panel>
  );
}

function Marketing({ s, busy, set, change }) {
  const [key, setKey] = useState(null);
  const [copied, setCopied] = useState(false);

  async function make() {
    if (s.marketing_has_key && !await ask('Make a new key? The one marketing has now stops working.', 'Make a new key', 'Keep the old one')) return;
    setCopied(false);
    change.mutate({ run: async () => { const made = await automationApi.marketingKey(); setKey(made.key); return made.state; } });
  }
  const copy = () => navigator.clipboard.writeText(key).then(() => setCopied(true), () => setCopied(false));

  return (
    <Panel title="News from the marketing system" aside={s.marketing_has_key ? <State tone={s.marketing_on ? 'ok' : 'none'}>{s.marketing_on ? 'Listening' : 'Off'}</State> : null}>
      {s.marketing_has_key && (
        <div className="panel-row items-start">
          <div className="min-w-0 flex-1">
            <span id="news" className="block font-semibold">Show it on Today and in the bell</span>
            <span className="soft block text-sm">For everybody who works on tickets. It makes no ticket and writes to nobody.</span>
            {s.marketing_heard_at && <span className="soft mt-1 block text-sm">Last heard {moment(s.marketing_heard_at)}.</span>}
          </div>
          <Switch id="news" on={s.marketing_on} busy={busy} onFlip={() => set({ marketing_on: !s.marketing_on })} />
        </div>
      )}
      {key ? (
        <div className="grid gap-3 border-t border-slate-200 px-4 py-4 first:border-t-0 sm:px-5">
          <p className="max-w-prose text-sm">Paste both in the marketing system, under Connections. <b className="font-semibold">The key is shown only this once.</b></p>
          <dl className="grid gap-2 text-sm">
            <div><dt className="soft">Address</dt><dd className="break-all font-medium">{s.own_address}</dd></div>
            <div><dt className="soft">Key</dt><dd className="break-all font-mono">{key}</dd></div>
          </dl>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn-main" onClick={copy}>{copied ? 'Copied' : 'Copy the key'}</button>
            <button type="button" className="btn-quiet" onClick={() => setKey(null)}>Done</button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-200 px-4 py-3 first:border-t-0 sm:px-5">
          {!s.marketing_has_key && <p className="soft min-w-0 flex-1 basis-64 text-sm">Marketing sends its news here with a key you make: a new shop, a shop that waits, or a problem.</p>}
          <button type="button" className={s.marketing_has_key ? 'btn-quiet' : 'btn'} disabled={busy} onClick={make}>{s.marketing_has_key ? 'Make a new key' : 'Make a key'}</button>
        </div>
      )}
    </Panel>
  );
}

const ROLE = { agent: 'An agent', manager: 'A manager', admin: 'An admin' };
const URGENCY = { low: 'Low', normal: 'Normal', high: 'High', urgent: 'Urgent' };

function Rule({ r, people, busy, save }) {
  const goes = r.user_id ? `u${r.user_id}` : r.role;
  const pick = (v) => save(v.startsWith('u') ? { user_id: Number(v.slice(1)) } : { role: v, user_id: null });
  return (
    <div className={`grid grid-cols-[minmax(0,1fr)_68px] items-center gap-x-4 gap-y-2.5 border-t border-slate-200 px-4 py-3 first:border-t-0 sm:px-5 md:grid-cols-[minmax(0,1.3fr)_110px_minmax(0,1.3fr)_minmax(0,1fr)_68px]`}>
      <span id={`rule-${r.kind}`} className="font-semibold">{r.label}</span>
      <div className="md:order-last"><Switch id={`rule-${r.kind}`} on={r.makes_ticket} busy={busy} onFlip={() => save({ makes_ticket: !r.makes_ticket })} /></div>
      <div className="col-span-2 grid grid-cols-[110px_minmax(0,1fr)] gap-2.5 md:contents">
        <select aria-label={`Urgency: ${r.label}`} className="field" value={r.priority} disabled={busy || !r.makes_ticket} onChange={(e) => save({ priority: e.target.value })}>
          {Object.entries(URGENCY).map(([k, w]) => <option key={k} value={k}>{w}</option>)}
        </select>
        <select aria-label={`Goes to: ${r.label}`} className="field" value={goes} disabled={busy || !r.makes_ticket} onChange={(e) => pick(e.target.value)}>
          <optgroup label="Whoever has fewest">{Object.entries(ROLE).map(([k, w]) => <option key={k} value={k}>{w}</option>)}</optgroup>
          <optgroup label="Always">{people.map((p) => <option key={p.id} value={`u${p.id}`}>{p.name}</option>)}</optgroup>
        </select>
      </div>
      <span className="soft col-span-2 text-sm md:col-span-1">{!r.makes_ticket ? 'No ticket' : r.next ? <><span className="md:hidden">Next one to </span>{r.next}</> : <span className="font-medium text-amber-800">Nobody has this role</span>}</span>
    </div>
  );
}
