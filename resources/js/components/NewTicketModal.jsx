import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { X, Plus } from 'lucide-react';
import { ticketsApi, usersApi, vendorsApi } from '../lib/api';

const EMPTY = {
  subject: '',
  description: '',
  vendor_id: '',
  customer_name: '',
  customer_phone: '',
  delivery_address: '',
  priority: 'normal',
  assigned_to: '',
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

  const create = useMutation({
    mutationFn: () => ticketsApi.create({
      ...form,
      assigned_to: form.assigned_to ? Number(form.assigned_to) : null,
      vendor_id:   form.vendor_id   ? Number(form.vendor_id)   : null,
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
      // Auto-fill customer details when a vendor/client is selected.
      if (k === 'vendor_id' && value) {
        const v = (vendors.data?.data ?? []).find((x) => String(x.id) === String(value));
        if (v) {
          next.customer_name  = v.full_name || v.name;
          next.customer_phone = v.phone;
        }
      }
      return next;
    });
  };
  const valid = form.subject && form.customer_name && form.customer_phone && form.delivery_address;

  const agents      = (users.data?.data ?? []).filter((u) => ['agent', 'manager'].includes(u.role));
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

              <Field label="Vendor / Client" span>
                <select value={form.vendor_id} onChange={set('vendor_id')} className={inputCls}>
                  <option value="">— Walk-in (no linked vendor) —</option>
                  {vendorList.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} · {v.type === 'client' ? 'Client' : 'Vendor'}{v.full_name && v.full_name !== v.name ? ` (${v.full_name})` : ''}
                    </option>
                  ))}
                </select>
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

function Field({ label, span = false, children }) {
  return (
    <label className={`block ${span ? 'md:col-span-2' : ''}`}>
      <span className="block text-xs font-medium uppercase tracking-wider text-slate-500 mb-1.5">{label}</span>
      {children}
    </label>
  );
}
