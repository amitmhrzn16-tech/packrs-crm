import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Plus, X, Upload, Search, Building2, User as UserIcon, Mail, Phone, MapPin, Download,
  Pencil, Trash2, ChevronLeft, ChevronRight, ArrowUpDown, Ticket as TicketIcon,
} from 'lucide-react';
import { ticketsApi, vendorsApi } from '../lib/api';
import { StatusBadge, PriorityBadge } from '../components/StatusBadge';

const PAGE_SIZES = [25, 50, 75, 100];

const SORT_OPTIONS = [
  { id: 'name',          label: 'Name (A–Z)' },
  { id: 'tickets_desc',  label: 'Most tickets' },
  { id: 'tickets_asc',   label: 'Fewest tickets' },
];

const TYPE_TONES = {
  vendor: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  client: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
};

export default function Vendors() {
  const [type, setType]     = useState('');
  const [query, setQuery]   = useState('');
  const [sort, setSort]     = useState('name');
  const [pageSize, setPageSize] = useState(25);
  const [page, setPage]     = useState(1);
  const [modal, setModal]   = useState({ open: false, vendor: null });
  const [importOpen, setImportOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [ticketsFor, setTicketsFor] = useState(null);
  const qc = useQueryClient();

  const remove = useMutation({
    mutationFn: (id) => vendorsApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['vendors'] });
      setConfirmDelete(null);
    },
  });

  const { data, isLoading } = useQuery({
    queryKey: ['vendors', { type, query }],
    queryFn:  () => vendorsApi.list({
      ...(type  && { type }),
      ...(query && { q: query }),
    }),
  });

  const vendorsAll = data?.data ?? [];

  const sortedVendors = useMemo(() => {
    const list = [...vendorsAll];
    if (sort === 'tickets_desc') {
      list.sort((a, b) => (b.tickets_count ?? 0) - (a.tickets_count ?? 0));
    } else if (sort === 'tickets_asc') {
      list.sort((a, b) => (a.tickets_count ?? 0) - (b.tickets_count ?? 0));
    } else {
      list.sort((a, b) => (a.name ?? '').localeCompare(b.name ?? ''));
    }
    return list;
  }, [vendorsAll, sort]);

  const total      = sortedVendors.length;
  const lastPage   = Math.max(1, Math.ceil(total / pageSize));
  const safePage   = Math.min(page, lastPage);
  const sliceStart = (safePage - 1) * pageSize;
  const vendors    = sortedVendors.slice(sliceStart, sliceStart + pageSize);
  const fromIdx    = total === 0 ? 0 : sliceStart + 1;
  const toIdx      = sliceStart + vendors.length;

  useEffect(() => { setPage(1); }, [type, query, sort, pageSize]);

  return (
    <div className="p-6 lg:p-8 max-w-[1400px] mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Clients &amp; Vendors</h1>
          <p className="text-sm text-slate-500">Directory of courier partners and customer accounts.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, phone, email…"
              className="pl-9 pr-3 py-2 w-64 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <select
            value={type} onChange={(e) => setType(e.target.value)}
            className="py-2 pl-3 pr-8 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="">All types</option>
            <option value="vendor">Vendors</option>
            <option value="client">Clients</option>
          </select>
          <div className="relative">
            <ArrowUpDown size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <select
              value={sort} onChange={(e) => setSort(e.target.value)}
              className="py-2 pl-7 pr-8 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              title="Sort by"
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>{o.label}</option>
              ))}
            </select>
          </div>
          <button onClick={() => setImportOpen(true)} className="btn-secondary">
            <Upload size={14} /> Bulk import
          </button>
          <button onClick={() => setModal({ open: true, vendor: null })} className="btn-primary">
            <Plus size={16} /> Add
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-36 rounded-2xl bg-gradient-to-r from-slate-100 via-slate-200 to-slate-100 bg-[length:800px_100%] animate-shimmer" />
          ))}
        </div>
      ) : vendors.length === 0 ? (
        <div className="card p-12 text-center">
          <Building2 size={32} className="mx-auto text-slate-300 mb-3" />
          <p className="font-medium text-slate-900">No {type || 'vendor/client'} yet</p>
          <p className="text-sm text-slate-500 mt-1">Add one manually or bulk import from a CSV.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {vendors.map((v, i) => (
            <motion.div
              key={v.id}
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.025 }}
              className="card p-5 hover:shadow-card-hover transition-all"
            >
              <div className="flex items-start justify-between group">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-11 w-11 rounded-xl bg-slate-900 text-white grid place-items-center font-semibold">
                    {v.type === 'client' ? <UserIcon size={18} /> : <Building2 size={18} />}
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 truncate">{v.name}</div>
                    {v.full_name && <div className="text-xs text-slate-500 truncate">{v.full_name}</div>}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setModal({ open: true, vendor: v })}
                    title="Edit"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 transition-colors opacity-0 group-hover:opacity-100"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    onClick={() => setConfirmDelete(v)}
                    title="Delete"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors opacity-0 group-hover:opacity-100"
                  >
                    <Trash2 size={14} />
                  </button>
                  <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider ring-1 ${TYPE_TONES[v.type]}`}>
                    {v.type}
                  </span>
                </div>
              </div>

              <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                <div className="inline-flex items-center gap-1.5"><Phone size={12} className="text-slate-400" /> {v.phone}</div>
                {v.email   && <div className="inline-flex items-center gap-1.5 truncate"><Mail size={12} className="text-slate-400" /> {v.email}</div>}
                {v.address && <div className="inline-flex items-start gap-1.5"><MapPin size={12} className="text-slate-400 mt-0.5 shrink-0" /> <span className="line-clamp-2">{v.address}</span></div>}
              </div>

              <button
                type="button"
                onClick={() => setTicketsFor(v)}
                className="mt-4 pt-3 border-t border-slate-100 w-full flex items-center justify-between text-xs hover:text-emerald-700 transition-colors group/link"
                title="View linked tickets"
              >
                <span className="text-slate-500 group-hover/link:text-emerald-700 inline-flex items-center gap-1.5">
                  <TicketIcon size={12} /> Linked tickets
                </span>
                <span className="font-semibold text-slate-900 group-hover/link:text-emerald-700">
                  {v.tickets_count ?? 0}
                </span>
              </button>
            </motion.div>
          ))}
        </div>
      )}

      {!isLoading && total > 0 && (
        <div className="card px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <span>Showing {fromIdx}–{toIdx} of {total}</span>
            <span className="text-slate-300">·</span>
            <label className="inline-flex items-center gap-1.5">
              <span className="text-slate-500">Rows:</span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="py-1 pl-2 pr-7 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
          </div>
          <div className="flex items-center gap-2">
            <span>Page {safePage} of {lastPage}</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={safePage <= 1}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronLeft size={14} /> Prev
              </button>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
                disabled={safePage >= lastPage}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Next <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </div>
      )}

      <LinkedTicketsModal vendor={ticketsFor} onClose={() => setTicketsFor(null)} />

      <VendorModal
        open={modal.open}
        vendor={modal.vendor}
        defaultType={type || 'vendor'}
        onClose={() => setModal({ open: false, vendor: null })}
      />
      <BulkImportModal open={importOpen} onClose={() => setImportOpen(false)} />

      <ConfirmDelete
        target={confirmDelete}
        pending={remove.isPending}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => remove.mutate(confirmDelete.id)}
      />
    </div>
  );
}

function ConfirmDelete({ target, pending, onCancel, onConfirm }) {
  return (
    <AnimatePresence>
      {target && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 grid place-items-center p-4 bg-slate-900/40 backdrop-blur-sm"
          onClick={onCancel}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }}
            onClick={(e) => e.stopPropagation()}
            className="glass w-full max-w-sm rounded-2xl p-6 text-center"
          >
            <div className="mx-auto h-12 w-12 rounded-full bg-red-50 text-red-600 grid place-items-center">
              <Trash2 size={20} />
            </div>
            <h3 className="mt-3 font-semibold text-slate-900">Delete {target.name}?</h3>
            <p className="text-sm text-slate-500 mt-1">
              This removes the {target.type}. Linked tickets are preserved but will lose the reference.
            </p>
            <div className="mt-5 flex items-center justify-center gap-2">
              <button onClick={onCancel} className="btn-secondary">Cancel</button>
              <button
                onClick={onConfirm}
                disabled={pending}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-600 text-white font-medium hover:bg-red-700 disabled:opacity-50 transition-colors"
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
          className="fixed inset-0 z-50 grid place-items-center p-4 bg-slate-900/40 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ type: 'spring', damping: 22, stiffness: 280 }}
            onClick={(e) => e.stopPropagation()}
            className="glass w-full max-w-lg rounded-2xl p-6"
          >
            <div className="flex items-start justify-between mb-4">
              <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                {editing ? <Pencil size={18} className="text-emerald-500" /> : <Plus size={18} className="text-emerald-500" />}
                {editing ? `Edit ${vendor.name}` : `Add ${form.type}`}
              </h2>
              <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-200/60 text-slate-500"><X size={18} /></button>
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
              <button onClick={onClose} className="btn-secondary">Cancel</button>
              <button onClick={() => mutation.mutate()} disabled={!valid || mutation.isPending} className="btn-primary disabled:opacity-50">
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
          className="fixed inset-0 z-50 grid place-items-center p-4 bg-slate-900/40 backdrop-blur-sm"
          onClick={reset}
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ type: 'spring', damping: 22, stiffness: 280 }}
            onClick={(e) => e.stopPropagation()}
            className="glass w-full max-w-lg rounded-2xl p-6"
          >
            <div className="flex items-start justify-between mb-4">
              <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                <Upload size={18} className="text-emerald-500" /> Bulk import
              </h2>
              <button onClick={reset} className="p-1.5 rounded-lg hover:bg-slate-200/60 text-slate-500"><X size={18} /></button>
            </div>

            <p className="text-sm text-slate-600 mb-4">
              Upload a CSV with columns:{' '}
              <code className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 text-xs">name, full_name, phone, email, address</code>.
              (From Excel: <em>File → Save As → CSV</em>.)
            </p>

            <div className="flex items-center gap-2 mb-4">
              <select value={type} onChange={(e) => setType(e.target.value)} className={inputCls + ' flex-1'}>
                <option value="vendor">Default type: Vendor</option>
                <option value="client">Default type: Client</option>
              </select>
              <button onClick={downloadTemplate} className="btn-secondary whitespace-nowrap">
                <Download size={14} /> Template
              </button>
            </div>

            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); setFile(e.dataTransfer.files[0]); }}
              onClick={() => fileRef.current?.click()}
              className="block border-2 border-dashed border-slate-300 rounded-xl p-6 text-center cursor-pointer hover:border-emerald-400 hover:bg-emerald-50/40 transition-colors"
            >
              <Upload size={24} className="mx-auto text-slate-400 mb-2" />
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
              <div className="mt-4 rounded-xl bg-emerald-50 border border-emerald-100 p-4 text-sm">
                <div className="font-medium text-emerald-800">✓ Imported {result.created} · Skipped {result.skipped}</div>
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
              <button onClick={reset} className="btn-secondary">{result ? 'Done' : 'Cancel'}</button>
              {!result && (
                <button onClick={() => run.mutate()} disabled={!file || run.isPending} className="btn-primary disabled:opacity-50">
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

const inputCls = 'w-full rounded-xl border border-slate-200 bg-white/70 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500';

function Field({ label, span = false, children }) {
  return (
    <label className={`block ${span ? 'col-span-2' : ''}`}>
      <span className="block text-xs font-medium uppercase tracking-wider text-slate-500 mb-1.5">{label}</span>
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
          className="fixed inset-0 z-50 grid place-items-center p-4 bg-slate-900/40 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ type: 'spring', damping: 22, stiffness: 280 }}
            onClick={(e) => e.stopPropagation()}
            className="glass w-full max-w-2xl max-h-[80vh] rounded-2xl p-6 flex flex-col"
          >
            <div className="flex items-start justify-between mb-4 shrink-0">
              <div className="min-w-0">
                <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2 truncate">
                  <TicketIcon size={18} className="text-emerald-500 shrink-0" />
                  Tickets for {vendor.name}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isLoading ? 'Loading…' : `${tickets.length} ticket${tickets.length === 1 ? '' : 's'} linked`}
                </p>
              </div>
              <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-200/60 text-slate-500"><X size={18} /></button>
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
                <p className="text-sm text-slate-500 italic text-center py-8">No tickets linked to this {vendor.type}.</p>
              )}
              {!isLoading && tickets.length > 0 && (
                <ul className="divide-y divide-slate-100">
                  {tickets.map((t) => (
                    <li key={t.id} className="py-2.5 flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] text-slate-500">{t.tracking_code}</span>
                          <PriorityBadge priority={t.priority} />
                          <StatusBadge status={t.status} />
                        </div>
                        <div className="text-sm font-medium text-slate-900 truncate mt-0.5">{t.subject}</div>
                        <div className="text-xs text-slate-500 truncate">
                          {t.customer_name}{t.assignee?.name ? ` · ${t.assignee.name}` : ''}
                        </div>
                      </div>
                      <div className="text-[11px] text-slate-400 shrink-0">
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
