import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { X, Plus, ChevronDown } from 'lucide-react';
import { ticketsApi, usersApi, vendorsApi } from '../lib/api';
import { useTicketOptions } from '../lib/ticketOptions';

const EMPTY = {
  subject: '',
  description: '',
  vendor_id: '',
  customer_name: '',
  customer_phone: '',
  delivery_address: '',
  priority: 'normal',
  assigned_to: '',
  // Intake log fields: how the contact arrived, who it was, what it was about,
  // and who it was handed up to.
  source: 'whatsapp',
  contact_type: 'customer',
  issue_category: '',
  escalated_to: '',
};

export default function NewTicketModal({ open, onClose }) {
  const [form, setForm] = useState(EMPTY);
  const qc = useQueryClient();

  const users = useQuery({
    queryKey: ['users'],
    queryFn:  () => usersApi.list(),
    enabled:  open,
  });
  const vendors = useQuery({
    queryKey: ['vendors'],
    queryFn:  () => vendorsApi.list(),
    enabled:  open,
  });

  const { channels, contactTypes, issueCategories } = useTicketOptions(open);

  const create = useMutation({
    mutationFn: () => ticketsApi.create({
      ...form,
      assigned_to:    form.assigned_to  ? Number(form.assigned_to)  : null,
      escalated_to:   form.escalated_to ? Number(form.escalated_to) : null,
      vendor_id:      form.vendor_id    ? Number(form.vendor_id)    : null,
      issue_category: form.issue_category || null,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tickets'] });
      qc.invalidateQueries({ queryKey: ['analytics'] });
      // Wake the new-ticket watcher so the ping fires immediately even on the
      // browser that just created the ticket (otherwise the alert would wait
      // for the next 15s poll).
      qc.invalidateQueries({ queryKey: ['ticket-watcher'] });
      setForm(EMPTY);
      onClose?.();
    },
  });

  const set = (k) => (e) => {
    const value = e.target.value;
    setForm((f) => {
      const next = { ...f, [k]: value };
      // A ticket cannot be escalated to the person already handling it.
      if (k === 'assigned_to' && value && String(value) === String(f.escalated_to)) {
        next.escalated_to = '';
      }
      // Auto-fill customer details when a vendor/client is selected.
      if (k === 'vendor_id' && value) {
        const v = (vendors.data?.data ?? []).find((x) => String(x.id) === String(value));
        if (v) {
          next.customer_name  = v.full_name || v.name;
          next.customer_phone = v.phone;
          next.contact_type   = v.type === 'client' ? 'client' : 'vendor';
        }
      }
      return next;
    });
  };
  const valid = form.subject && form.customer_name && form.customer_phone && form.delivery_address;

  const agents      = (users.data?.data ?? []).filter((u) => ['agent', 'manager'].includes(u.role));
  // Escalations go upward, so offer managers/admins — never the picked assignee.
  const escalationTargets = (users.data?.data ?? [])
    .filter((u) => ['manager', 'admin'].includes(u.role))
    .filter((u) => String(u.id) !== String(form.assigned_to));
  const vendorList  = vendors.data?.data ?? [];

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
            className="glass w-full max-w-2xl rounded-2xl p-6 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between mb-5">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                  <Plus size={18} className="text-emerald-500" /> New support ticket
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">Capture a courier escalation and dispatch it.</p>
              </div>
              <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-200/60 text-slate-500">
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="Subject" span>
                <input value={form.subject} onChange={set('subject')} className={inputCls} placeholder="Delayed delivery — customer escalation" />
              </Field>
              <Field label="Priority">
                <select value={form.priority} onChange={set('priority')} className={inputCls}>
                  <option value="low">Low</option>
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </Field>
              <Field label="Assign to">
                <select value={form.assigned_to} onChange={set('assigned_to')} className={inputCls}>
                  <option value="">Auto-assign (least loaded)</option>
                  {agents.map((u) => (
                    <option key={u.id} value={u.id}>{u.name} · {u.role}</option>
                  ))}
                </select>
              </Field>

              <Field label="Channel">
                <select value={form.source} onChange={set('source')} className={inputCls}>
                  {channels.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              </Field>
              <Field label="Type">
                <select value={form.contact_type} onChange={set('contact_type')} className={inputCls}>
                  {contactTypes.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </Field>

              <Field label="Issue category">
                <select value={form.issue_category} onChange={set('issue_category')} className={inputCls}>
                  <option value="">— Not categorised —</option>
                  {issueCategories.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              </Field>
              <Field label="Escalate to">
                <select value={form.escalated_to} onChange={set('escalated_to')} className={inputCls}>
                  <option value="">Nobody — handled by the assignee</option>
                  {escalationTargets.map((u) => (
                    <option key={u.id} value={u.id}>{u.name} · {u.role}</option>
                  ))}
                </select>
              </Field>

              <Field label="Vendor / Client" span>
                <VendorCombobox
                  vendors={vendorList}
                  value={form.vendor_id}
                  onChange={(id) => setForm((f) => ({ ...f, vendor_id: id }))}
                />
              </Field>

              <Field label="Customer name">
                <input value={form.customer_name} onChange={set('customer_name')} className={inputCls} />
              </Field>
              <Field label="Customer phone">
                <input value={form.customer_phone} onChange={set('customer_phone')} className={inputCls} placeholder="+977-98…" />
              </Field>

              <Field label="Delivery address" span>
                <input value={form.delivery_address} onChange={set('delivery_address')} className={inputCls} />
              </Field>

              <Field label="Description" span>
                <textarea rows={3} value={form.description} onChange={set('description')} className={inputCls} />
              </Field>
            </div>

            {create.isError && (
              <p className="mt-3 text-xs text-red-600">
                {create.error?.response?.data?.message ?? 'Failed to create ticket.'}
              </p>
            )}

            <div className="mt-5 flex items-center justify-end gap-2">
              <button onClick={onClose} className="btn-secondary">Cancel</button>
              <button
                onClick={() => create.mutate()}
                disabled={!valid || create.isPending}
                className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {create.isPending ? 'Creating…' : 'Create ticket'}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const inputCls = 'w-full rounded-xl border border-slate-200 bg-white/70 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent';

function VendorCombobox({ vendors, value, onChange }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlight, setHighlight] = useState(0);
  const wrapRef = useRef(null);
  const inputRef = useRef(null);

  const selected = vendors.find((v) => String(v.id) === String(value));

  useEffect(() => {
    if (selected && !open) setQuery('');
  }, [selected, open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return vendors;
    return vendors.filter((v) => {
      const hay = `${v.name} ${v.full_name ?? ''} ${v.type ?? ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [vendors, query]);

  useEffect(() => { setHighlight(0); }, [query, open]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const pick = (v) => {
    onChange(v ? String(v.id) : '');
    setOpen(false);
    setQuery('');
    inputRef.current?.blur();
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) setOpen(true);
      setHighlight((h) => Math.min(h + 1, filtered.length)); // +1 to allow Walk-in row
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlight((h) => Math.max(0, h - 1));
    } else if (e.key === 'Enter') {
      if (open) {
        e.preventDefault();
        if (highlight === 0) pick(null);
        else pick(filtered[highlight - 1]);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  const display = open
    ? query
    : (selected
        ? `${selected.name}${selected.full_name && selected.full_name !== selected.name ? ` — ${selected.full_name}` : ''}`
        : '');

  return (
    <div ref={wrapRef} className="relative">
      <input
        ref={inputRef}
        type="text"
        value={display}
        onChange={(e) => { setQuery(e.target.value); if (!open) setOpen(true); }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder="Type to search or pick — Walk-in if blank"
        autoComplete="off"
        className={`${inputCls} pr-9`}
      />
      <button
        type="button"
        tabIndex={-1}
        onClick={() => setOpen((o) => !o)}
        className="absolute inset-y-0 right-0 px-2.5 flex items-center text-slate-400 hover:text-slate-600"
        aria-label="Toggle vendors"
      >
        <ChevronDown size={16} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <ul
          role="listbox"
          className="absolute z-30 left-0 right-0 mt-1 max-h-64 overflow-auto rounded-xl border border-slate-200 bg-white shadow-lg py-1"
        >
          <li
            role="option"
            aria-selected={highlight === 0}
            onMouseDown={(e) => { e.preventDefault(); pick(null); }}
            onMouseEnter={() => setHighlight(0)}
            className={`px-3 py-2 cursor-pointer text-sm italic ${highlight === 0 ? 'bg-emerald-50' : 'hover:bg-slate-50'}`}
          >
            — Walk-in (no linked vendor) —
          </li>
          {filtered.length === 0 && (
            <li className="px-3 py-2 text-xs text-slate-400">No matches for &ldquo;{query}&rdquo;.</li>
          )}
          {filtered.map((v, i) => {
            const idx = i + 1;
            return (
              <li
                key={v.id}
                role="option"
                aria-selected={highlight === idx}
                onMouseDown={(e) => { e.preventDefault(); pick(v); }}
                onMouseEnter={() => setHighlight(idx)}
                className={`px-3 py-2 cursor-pointer flex items-center gap-2 ${highlight === idx ? 'bg-emerald-50' : 'hover:bg-slate-50'}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${v.type === 'client' ? 'bg-emerald-500' : 'bg-violet-500'}`} />
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 truncate">{v.name}</div>
                  {v.full_name && v.full_name !== v.name && (
                    <div className="text-[11px] text-slate-500 truncate">{v.full_name}</div>
                  )}
                </div>
                <span className="ml-auto text-[10px] uppercase tracking-wider text-slate-400">
                  {v.type === 'client' ? 'Client' : 'Vendor'}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Field({ label, span = false, children }) {
  return (
    <label className={`block ${span ? 'md:col-span-2' : ''}`}>
      <span className="block text-xs font-medium uppercase tracking-wider text-slate-500 mb-1.5">{label}</span>
      {children}
    </label>
  );
}
