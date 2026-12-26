import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus, X, Upload, Building2, Download, Pencil, Trash2, Ticket as TicketIcon } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { Facts } from '../components/Parcels';
import Problems from '../components/Problems';
import { Empty, Loading, Page, Panel, State, Tiles, Trouble } from '../components/ui';
import { careApi, ticketsApi, vendorsApi } from '../lib/api';
import { many, moment, rupees, wordsOf } from '../lib/care';
import { StatusBadge, PriorityBadge } from '../components/StatusBadge';

const PER_PAGE = 30;

const SHOW = {
  '': ['Everybody', () => true],
  vendor: ['Vendors', (v) => v.type === 'vendor'],
  client: ['Clients', (v) => v.type === 'client'],
  open: ['With an open ticket', (v) => v.open_tickets_count > 0],
  late: ['With late parcels', (v) => v.figures?.late > 0],
  cod: ['COD not marked paid', (v) => v.figures?.cod_to_pay > 0],
};
const SORT = {
  name: ['By name', (a, b) => (a.name ?? '').localeCompare(b.name ?? '')],
  parcels: ['Most parcels', (a, b) => (b.figures?.parcels ?? -1) - (a.figures?.parcels ?? -1)],
  cod: ['Most COD not marked paid', (a, b) => (b.figures?.cod_to_pay ?? -1e9) - (a.figures?.cod_to_pay ?? -1e9)],
  tickets: ['Most tickets', (a, b) => (b.tickets_count ?? 0) - (a.tickets_count ?? 0)],
};

/** Every vendor and client: parcels, COD and what is open, with the figures accounting gives. */
export default function Vendors() {
  const [address, setAddress] = useSearchParams();
  const [show, setShow] = useState('');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('name');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(() => Number(address.get('open')) || null);
  const [modal, setModal] = useState({ open: false, vendor: null });
  const [importOpen, setImportOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [ticketsFor, setTicketsFor] = useState(null);
  const qc = useQueryClient();

  const remove = useMutation({
    mutationFn: (id) => vendorsApi.remove(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['vendors'] }); setConfirmDelete(null); },
  });
  const { data, isLoading, isError, error } = useQuery({ queryKey: ['vendors', 'all'], queryFn: () => vendorsApi.list() });

  const all = data?.data ?? [];
  const cod = Boolean(data?.sees_cod);
  const sum = (k) => all.reduce((n, v) => n + Math.max(0, v.figures?.[k] ?? 0), 0);
  const rows = useMemo(() => {
    const words = query.trim().toLowerCase();
    return all.filter((v) => SHOW[show][1](v) && (!words || [v.name, v.full_name, v.phone, v.email].some((x) => x?.toLowerCase().includes(words)))).sort(SORT[sort][1]);
  }, [all, show, query, sort]);
  const last = Math.max(1, Math.ceil(rows.length / PER_PAGE));
  const opened = open && !query && !show ? Math.floor(rows.findIndex((v) => v.id === open) / PER_PAGE) + 1 : 0;
  const now = Math.min(page === 1 && opened > 1 ? opened : page, last);
  const pick = (k) => { setShow(show === k ? '' : k); setPage(1); setOpen(null); };
  const turn = (id) => { setOpen(open === id ? null : id); if (address.has('open')) setAddress({}, { replace: true }); };

  return (
    <Page
      about={data?.read_at ? `Parcels and COD come from accounting, read ${moment(data.read_at)}. They count the last 30 days. Check accounting before you pay anybody: the DMS doesn't mark every payout.` : 'Everybody who sends with us.'}
      action={(
        <div className="flex w-full gap-2 sm:w-auto">
          <button type="button" onClick={() => setImportOpen(true)} className="btn flex-1"><Upload size={16} /> Import</button>
          <button type="button" onClick={() => setModal({ open: true, vendor: null })} className="btn-main flex-1"><Plus size={17} /> Add</button>
        </div>
      )}
    >
      {data?.read_at && (
        <Tiles label="All vendors together" items={[
          { value: sum('parcels').toLocaleString('en-IN'), words: 'parcels' },
          { value: sum('on_the_way').toLocaleString('en-IN'), words: 'on the way' },
          { value: sum('late'), words: 'late', warn: sum('late') > 0, on: show === 'late', onClick: () => pick('late') },
          cod && { value: rupees(sum('cod_to_pay')), words: 'COD not marked paid in the DMS', on: show === 'cod', onClick: () => pick('cod') },
          { value: all.reduce((n, v) => n + (v.open_tickets_count ?? 0), 0), words: 'open tickets', on: show === 'open', onClick: () => pick('open') },
        ]} />
      )}

      <div className="mb-4 grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_210px_190px]">
        <input type="search" aria-label="Search vendors" placeholder="Shop, number or email" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} className="field" />
        <select aria-label="Show" value={show} onChange={(e) => { setShow(e.target.value); setPage(1); }} className="field">
          {Object.entries(SHOW).filter(([k]) => k !== 'cod' || cod).map(([k, [words, fits]]) => <option key={k} value={k}>{words} ({all.filter(fits).length})</option>)}
        </select>
        <select aria-label="Order" value={sort} onChange={(e) => setSort(e.target.value)} className="field">
          {Object.entries(SORT).filter(([k]) => k !== 'cod' || cod).map(([k, [words]]) => <option key={k} value={k}>{words}</option>)}
        </select>
      </div>

      {isError && <Trouble>{wordsOf(error)}</Trouble>}
      <Panel>
        {isLoading && <Loading />}
        {data && rows.length === 0 && <Empty>{query || show ? 'Nobody fits this.' : 'Nobody here yet. Add one, import a list, or let accounting fill it under Automation.'}</Empty>}
        {rows.slice((now - 1) * PER_PAGE, now * PER_PAGE).map((v) => (
          <Row key={v.id} v={v} cod={cod} open={open === v.id} onOpen={() => turn(v.id)}
            onEdit={() => setModal({ open: true, vendor: v })} onDelete={() => setConfirmDelete(v)} onTickets={() => setTicketsFor(v)} />
        ))}
      </Panel>
      {last > 1 && (
        <div className="flex items-center justify-between gap-3">
          <span className="soft text-sm">Page {now} of {last}, {rows.length} in all</span>
          <div className="flex gap-2">
            <button type="button" className="btn" disabled={now <= 1} onClick={() => { setOpen(null); setPage(now - 1); }}>Back</button>
            <button type="button" className="btn" disabled={now >= last} onClick={() => { setOpen(null); setPage(now + 1); }}>Next</button>
          </div>
        </div>
      )}

      <LinkedTicketsModal vendor={ticketsFor} onClose={() => setTicketsFor(null)} />
      <VendorModal open={modal.open} vendor={modal.vendor} defaultType={show === 'client' ? 'client' : 'vendor'} onClose={() => setModal({ open: false, vendor: null })} />
      <BulkImportModal open={importOpen} onClose={() => setImportOpen(false)} />
      <ConfirmDelete target={confirmDelete} pending={remove.isPending} onCancel={() => setConfirmDelete(null)} onConfirm={() => remove.mutate(confirmDelete.id)} />
    </Page>
  );
}

function Row({ v, cod, open, onOpen, onEdit, onDelete, onTickets }) {
  const f = v.figures;
  const el = useRef(null);
  useEffect(() => { if (open) el.current?.scrollIntoView({ block: 'nearest' }); }, [open]);
  return (
    <div ref={el} className="border-t border-slate-200 first:border-t-0">
      <button type="button" aria-expanded={open} onClick={onOpen} className="flex w-full flex-wrap items-center gap-x-5 gap-y-1.5 px-4 py-3 text-left hover:bg-slate-50 sm:flex-nowrap sm:px-5">
        <span className="min-w-0 flex-1 basis-[60%] sm:basis-0">
          <span className="block break-words font-semibold">{v.name}</span>
          <span className="soft block text-sm">{f ? `${many(f.parcels, 'parcel')}, ${f.on_the_way} on the way` : v.type === 'client' ? 'Client' : 'No parcels in the last 30 days'}</span>
        </span>
        <span className="order-last flex basis-full flex-wrap gap-1.5 empty:hidden sm:order-none sm:basis-auto sm:justify-end">
          {v.open_tickets_count > 0 && <State tone="warn">{many(v.open_tickets_count, 'open ticket')}</State>}
          {f?.late > 0 && <State tone="warn">{f.late} late</State>}
        </span>
        {cod && f && <span className="shrink-0 text-right sm:w-32"><b className="block font-semibold">{rupees(Math.max(0, f.cod_to_pay))}</b><span className="soft text-sm">not marked paid</span></span>}
        <span className={`soft shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}><Icon name="fold" size={16} /></span>
      </button>
      {open && <Opened v={v} onEdit={onEdit} onDelete={onDelete} onTickets={onTickets} />}
    </div>
  );
}

function Opened({ v, onEdit, onDelete, onTickets }) {
  const care = useQuery({ queryKey: ['care', v.id], queryFn: () => careApi.vendor(v.id) });
  const problems = care.data?.problems ?? [];
  return (
    <div className="grid gap-5 px-4 pb-5 pt-2 sm:grid-cols-2 sm:px-5">
      <div className="min-w-0 space-y-4">
        <div>
          <h2 className="mb-1.5 font-semibold">Raised on WhatsApp</h2>
          {care.isLoading ? <p className="soft text-sm">Looking…</p> : problems.length > 0 ? <div className="rounded-xl border border-slate-200"><Problems rows={problems} withVendor={false} /></div> : <p className="soft">Nothing without a ticket.</p>}
        </div>
        <div className="soft space-y-0.5 text-sm">
          {v.full_name && v.full_name !== v.name && <p>{v.full_name}</p>}
          <p>{[v.phone, v.email].filter(Boolean).join(', ')}</p>
          {v.address && <p>{v.address}</p>}
          {v.from_accounting && <p>Its name and figures come from accounting.</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn" onClick={onTickets}>{many(v.tickets_count ?? 0, 'ticket')}</button>
          <button type="button" className="btn" onClick={onEdit}>Edit</button>
          <button type="button" className="btn-quiet !text-red-700" onClick={onDelete}>Delete</button>
        </div>
      </div>
      {v.figures && <div><h2 className="mb-2 font-semibold">Parcels and COD</h2><Facts figures={v.figures} /></div>}
    </div>
  );
}

function ConfirmDelete({ target, pending, onCancel, onConfirm }) {
  return (
    <AnimatePresence>
      {target && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          data-modal role="dialog" aria-modal="true"
 className="fixed inset-0 z-50 grid place-items-center p-4 bg-ink/60"
          onClick={onCancel}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }}
            onClick={(e) => e.stopPropagation()}
            className="dialog w-full max-w-sm text-center"
          >
            <div className="mx-auto h-12 w-12 rounded-full bg-red-50 text-red-600 grid place-items-center">
              <Trash2 size={20} />
            </div>
            <h3 className="mt-3 font-semibold text-slate-900">Delete {target.name}?</h3>
            <p className="text-sm text-slate-500 mt-1">
              This removes the {target.type}. Linked tickets are preserved but will lose the reference.
            </p>
            <div className="mt-5 flex items-center justify-center gap-2">
              <button onClick={onCancel} className="btn">Cancel</button>
              <button
                onClick={onConfirm}
                disabled={pending}
                className="btn-danger disabled:opacity-50 transition-colors"
              >
                {pending ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------------- Add / Edit modal ---------------- */

const EMPTY = { type: 'vendor', name: '', full_name: '', phone: '', email: '', address: '' };

function VendorModal({ open, vendor, defaultType, onClose }) {
  const editing = Boolean(vendor);
  const [form, setForm] = useState({ ...EMPTY, type: defaultType });
  const qc = useQueryClient();

  useEffect(() => {
    if (vendor) {
      setForm({
        type:      vendor.type ?? 'vendor',
        name:      vendor.name ?? '',
        full_name: vendor.full_name ?? '',
        phone:     vendor.phone ?? '',
        email:     vendor.email ?? '',
        address:   vendor.address ?? '',
      });
    } else {
      setForm({ ...EMPTY, type: defaultType });
    }
  }, [vendor, defaultType, open]);

  const mutation = useMutation({
    mutationFn: () => editing
      ? vendorsApi.update(vendor.id, form)
      : vendorsApi.create(form),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['vendors'] });
      onClose();
    },
  });

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const valid = form.name && form.phone;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          data-modal role="dialog" aria-modal="true"
 className="fixed inset-0 z-50 grid place-items-center p-4 bg-ink/60"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ type: 'spring', damping: 22, stiffness: 280 }}
            onClick={(e) => e.stopPropagation()}
            className="dialog w-full max-w-lg"
          >
            <div className="flex items-start justify-between mb-4">
              <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                {editing ? <Pencil size={18} className="text-brand-500" /> : <Plus size={18} className="text-brand-500" />}
                {editing ? `Edit ${vendor.name}` : `Add ${form.type}`}
              </h2>
              <button onClick={onClose} className="tap hover:bg-slate-200/60 text-slate-500" aria-label="Close"><X size={18} /></button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Type">
                <select value={form.type} onChange={set('type')} className={inputCls}>
                  <option value="vendor">Vendor</option>
                  <option value="client">Client</option>
                </select>
              </Field>
              <Field label="Short name"><input value={form.name} onChange={set('name')} className={inputCls} placeholder="Packrs Express" /></Field>
              <Field span label="Full / legal name"><input value={form.full_name} onChange={set('full_name')} className={inputCls} placeholder="Packrs Express Pvt. Ltd." /></Field>
              <Field label="Phone"><input value={form.phone} onChange={set('phone')} className={inputCls} placeholder="+977-98…" /></Field>
              <Field label="Email"><input type="email" value={form.email} onChange={set('email')} className={inputCls} /></Field>
              <Field span label="Address"><textarea rows={2} value={form.address} onChange={set('address')} className={inputCls} /></Field>
            </div>

            {mutation.isError && (
              <p className="mt-3 text-xs text-red-600">
                {mutation.error?.response?.data?.message
                  ?? Object.values(mutation.error?.response?.data?.errors ?? {})[0]?.[0]
                  ?? 'Something went wrong.'}
              </p>
            )}

            <div className="mt-5 flex items-center justify-end gap-2">
              <button onClick={onClose} className="btn">Cancel</button>
              <button onClick={() => mutation.mutate()} disabled={!valid || mutation.isPending} className="btn-main disabled:opacity-50">
                {mutation.isPending ? 'Saving…' : (editing ? 'Save changes' : `Create ${form.type}`)}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------------- Bulk import modal ---------------- */

function BulkImportModal({ open, onClose }) {
  const [file, setFile] = useState(null);
  const [type, setType] = useState('vendor');
  const [result, setResult] = useState(null);
  const fileRef = useRef(null);
  const qc = useQueryClient();

  const run = useMutation({
    mutationFn: () => vendorsApi.bulkImport(file, type),
    onSuccess: (res) => {
      setResult(res);
      qc.invalidateQueries({ queryKey: ['vendors'] });
    },
  });

  const reset = () => { setFile(null); setResult(null); setType('vendor'); onClose(); };

  const downloadTemplate = () => {
    const csv = 'name,full_name,phone,email,address\nPackrs Express,Packrs Express Pvt. Ltd.,+977-9800000000,hello@packrs.co,Kupondole Lalitpur\n';
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'vendors-template.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          data-modal role="dialog" aria-modal="true"
 className="fixed inset-0 z-50 grid place-items-center p-4 bg-ink/60"
          onClick={reset}
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ type: 'spring', damping: 22, stiffness: 280 }}
            onClick={(e) => e.stopPropagation()}
            className="dialog w-full max-w-lg"
          >
            <div className="flex items-start justify-between mb-4">
              <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                <Upload size={18} className="text-brand-500" /> Bulk import
              </h2>
              <button onClick={reset} className="tap hover:bg-slate-200/60 text-slate-500" aria-label="Close"><X size={18} /></button>
            </div>

            <p className="text-sm text-slate-600 mb-4">
              Upload a CSV with columns:{' '}
              <code className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 text-xs">name, full_name, phone, email, address</code>.
              (From Excel: <em>File, Save As, CSV</em>.)
            </p>

            <div className="flex items-center gap-2 mb-4">
              <select value={type} onChange={(e) => setType(e.target.value)} className={inputCls + ' flex-1'}>
                <option value="vendor">Default type: Vendor</option>
                <option value="client">Default type: Client</option>
              </select>
              <button onClick={downloadTemplate} className="btn whitespace-nowrap">
                <Download size={14} /> Template
              </button>
            </div>

            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); setFile(e.dataTransfer.files[0]); }}
              onClick={() => fileRef.current?.click()}
              className="block border-2 border-dashed border-slate-300 rounded-xl p-6 text-center cursor-pointer hover:border-brand-400 hover:bg-brand-50/40 transition-colors"
            >
              <Upload size={24} className="mx-auto text-slate-500 mb-2" />
              {file ? (
                <div className="text-sm font-medium text-slate-900">{file.name} · {(file.size / 1024).toFixed(1)} KB</div>
              ) : (
                <div className="text-sm text-slate-500">Drop a CSV here or click to choose</div>
              )}
              <input
                ref={fileRef} type="file" accept=".csv,text/csv" className="hidden"
                onChange={(e) => { setFile(e.target.files?.[0] ?? null); setResult(null); }}
              />
            </label>

            {result && (
              <div className="mt-4 rounded-xl bg-brand-50 border border-brand-100 p-4 text-sm">
                <div className="font-medium text-brand-800">✓ Imported {result.created} · Skipped {result.skipped}</div>
                {result.errors?.length > 0 && (
                  <ul className="mt-2 text-xs text-amber-700 list-disc pl-4 space-y-0.5">
                    {result.errors.slice(0, 5).map((e, i) => <li key={i}>{e}</li>)}
                  </ul>
                )}
              </div>
            )}

            {run.isError && (
              <p className="mt-3 text-xs text-red-600">
                {run.error?.response?.data?.message ?? 'Import failed.'}
              </p>
            )}

            <div className="mt-5 flex items-center justify-end gap-2">
              <button onClick={reset} className="btn">{result ? 'Done' : 'Cancel'}</button>
              {!result && (
                <button onClick={() => run.mutate()} disabled={!file || run.isPending} className="btn-main disabled:opacity-50">
                  {run.isPending ? 'Importing…' : 'Start import'}
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const inputCls = 'field';

function Field({ label, span = false, children }) {
  return (
    <label className={`block ${span ? 'col-span-2' : ''}`}>
      <span className="block text-xs font-medium text-slate-500 mb-1.5">{label}</span>
      {children}
    </label>
  );
}

/* ---------------- Linked tickets modal ---------------- */

function LinkedTicketsModal({ vendor, onClose }) {
  const open = Boolean(vendor);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['vendor-tickets', vendor?.id],
    queryFn:  () => ticketsApi.list({ vendor_id: vendor.id, per_page: 100 }),
    enabled:  open,
  });

  const tickets = data?.data ?? [];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          data-modal role="dialog" aria-modal="true"
 className="fixed inset-0 z-50 grid place-items-center p-4 bg-ink/60"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ type: 'spring', damping: 22, stiffness: 280 }}
            onClick={(e) => e.stopPropagation()}
            className="dialog w-full max-w-2xl max-h-[80vh] flex flex-col"
          >
            <div className="flex items-start justify-between mb-4 shrink-0">
              <div className="min-w-0">
                <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2 truncate">
                  <TicketIcon size={18} className="text-brand-500 shrink-0" />
                  Tickets for {vendor.name}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isLoading ? 'Loading…' : `${tickets.length} ticket${tickets.length === 1 ? '' : 's'} linked`}
                </p>
              </div>
              <button onClick={onClose} className="tap hover:bg-slate-200/60 text-slate-500" aria-label="Close"><X size={18} /></button>
            </div>

            <div className="overflow-y-auto -mx-2 px-2 flex-1">
              {isLoading && (
                <div className="space-y-2">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="h-14 rounded-xl bg-slate-100 animate-pulse" />
                  ))}
                </div>
              )}
              {isError && <p className="text-sm text-red-600">Failed to load tickets.</p>}
              {!isLoading && !isError && tickets.length === 0 && (
                <p className="text-sm text-slate-500 text-center py-8">No tickets linked to this {vendor.type}.</p>
              )}
              {!isLoading && tickets.length > 0 && (
                <ul className="divide-y divide-slate-100">
                  {tickets.map((t) => (
                    <li key={t.id} className="py-2.5 flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-slate-500">{t.tracking_code}</span>
                          <PriorityBadge priority={t.priority} />
                          <StatusBadge status={t.status} />
                        </div>
                        <div className="text-sm font-medium text-slate-900 truncate mt-0.5">{t.subject}</div>
                        <div className="text-xs text-slate-500 truncate">
                          {t.customer_name}{t.assignee?.name ? ` · ${t.assignee.name}` : ''}
                        </div>
                      </div>
                      <div className="text-xs text-slate-500 shrink-0">
                        {t.created_at ? new Date(t.created_at).toLocaleDateString() : ''}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
