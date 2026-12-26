import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { UserPlus, X, Mail, Phone, Shield, Pencil, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import { authApi, usersApi } from '../lib/api';
import { ask } from '../components/Ask';

const PAGE_SIZES = [25, 50, 75, 100];

const ROLE_TONES = {
  admin:   'bg-red-50 text-red-700 ring-red-100',
  manager: 'bg-brand-50 text-brand-700 ring-brand-100',
  agent:   'bg-brand-50 text-brand-700 ring-brand-100',
  rider:   'bg-amber-50 text-amber-700 ring-amber-100',
};

export default function Team() {
  const qc = useQueryClient();
  const [modal, setModal] = useState({ open: false, user: null });
  const [pageSize, setPageSize] = useState(25);
  const [page, setPage]         = useState(1);
  const { data, isLoading } = useQuery({ queryKey: ['users'], queryFn: () => usersApi.list() });
  const me = useQuery({ queryKey: ['me'], queryFn: () => authApi.me(), retry: false });
  const canDelete = me.data?.permissions?.includes('team.delete');

  const remove = useMutation({
    mutationFn: (id) => usersApi.remove(id),
    onSuccess:  () => qc.invalidateQueries({ queryKey: ['users'] }),
  });

  const allUsers = data?.data ?? [];
  const total      = allUsers.length;
  const lastPage   = Math.max(1, Math.ceil(total / pageSize));
  const safePage   = Math.min(page, lastPage);
  const sliceStart = (safePage - 1) * pageSize;
  const users      = allUsers.slice(sliceStart, sliceStart + pageSize);
  const fromIdx    = total === 0 ? 0 : sliceStart + 1;
  const toIdx      = sliceStart + users.length;

  useEffect(() => { setPage(1); }, [pageSize]);

  return (
    <div className="page space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">Admins, managers, agents and riders with access to Packrs CRM.</p>
        </div>
        <button onClick={() => setModal({ open: true, user: null })} className="btn-main">
          <UserPlus size={16} /> Add member
        </button>
      </div>

      {isLoading ? (
        <SkeletonGrid />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {users.map((u, i) => (
            <motion.div
              key={u.id}
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.03 }}
              className="panel p-5 transition-colors group"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-11 w-11 rounded-full bg-sun !text-ink grid place-items-center text-white font-semibold">
                    {u.name.split(' ').map((n) => n[0]).slice(0, 2).join('')}
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 truncate">{u.name}</div>
                    <div className="text-xs text-slate-500 truncate inline-flex items-center gap-1"><Mail size={11} /> {u.email}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setModal({ open: true, user: u })}
                    className="tap text-slate-500 hover:text-brand-600 hover:bg-brand-50 transition-colors"
                    title="Edit"
                  >
                    <Pencil size={14} />
                  </button>
                  {canDelete && me.data?.id !== u.id && (
                    <button
                      onClick={async () => {
                        if (remove.isPending) return;
                        if (await ask(`Permanently delete ${u.name}? This cannot be undone.`)) {
                          remove.mutate(u.id);
                        }
                      }}
                      disabled={remove.isPending}
                      className="tap text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-30"
                      title="Delete"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                  <span className={`capitalize px-2 py-0.5 rounded-md text-xs font-semibold ring-1 ${ROLE_TONES[u.role] ?? ROLE_TONES.agent}`}>
                    {u.role}
                  </span>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <Stat label="Open" value={u.open_count} />
                <Stat label="Resolved" value={u.resolved_count} />
              </div>

              {u.phone && (
                <div className="mt-3 text-xs text-slate-500 inline-flex items-center gap-1">
                  <Phone size={11} /> {u.phone}
                </div>
              )}
              {!u.is_active && (
                <div className="mt-3 text-xs font-medium text-amber-700 bg-amber-50 px-2 py-1 rounded-md inline-flex items-center gap-1">
                  <Shield size={11} /> Inactive
                </div>
              )}
            </motion.div>
          ))}
        </div>
      )}

      {!isLoading && total > 0 && (
        <div className="panel px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <span>Showing {fromIdx}–{toIdx} of {total}</span>
            <span className="text-slate-300">·</span>
            <label className="inline-flex items-center gap-1.5">
              <span className="text-slate-500">Rows:</span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="field !w-auto"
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
                className="btn"
              >
                <ChevronLeft size={14} /> Prev
              </button>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
                disabled={safePage >= lastPage}
                className="btn"
              >
                Next <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </div>
      )}

      <MemberModal
        open={modal.open}
        user={modal.user}
        onClose={() => setModal({ open: false, user: null })}
      />
    </div>
  );
}

function SkeletonGrid() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="h-32 rounded-2xl bg-slate-100 motion-safe:animate-pulse" />
      ))}
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="bg-slate-50 rounded-lg px-3 py-2">
      <div className="text-xs text-slate-500 font-semibold">{label}</div>
      <div className="text-base font-semibold text-slate-900">{value ?? 0}</div>
    </div>
  );
}

const EMPTY = { name: '', email: '', phone: '', role: 'agent', password: '', is_active: true };

function MemberModal({ open, user, onClose }) {
  const editing = Boolean(user);
  const [form, setForm] = useState(EMPTY);
  const qc = useQueryClient();

  useEffect(() => {
    if (user) {
      setForm({
        name:      user.name ?? '',
        email:     user.email ?? '',
        phone:     user.phone ?? '',
        role:      user.role ?? 'agent',
        password:  '',
        is_active: user.is_active ?? true,
      });
    } else {
      setForm(EMPTY);
    }
  }, [user, open]);

  const mutation = useMutation({
    mutationFn: () => {
      const payload = { ...form };
      if (editing && !payload.password) delete payload.password;
      return editing ? usersApi.update(user.id, payload) : usersApi.create(payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] });
      onClose();
    },
  });

  const set = (k) => (e) => {
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [k]: v }));
  };

  const valid = form.name && form.email && (editing || form.password.length >= 6);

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
            className="dialog w-full max-w-md"
          >
            <div className="flex items-start justify-between mb-4">
              <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                {editing ? <Pencil size={18} className="text-brand-500" /> : <UserPlus size={18} className="text-brand-500" />}
                {editing ? `Edit ${user.name}` : 'Add team member'}
              </h2>
              <button onClick={onClose} className="tap hover:bg-slate-200/60 text-slate-500" aria-label="Close"><X size={18} /></button>
            </div>

            <div className="space-y-3">
              <Input label="Full name" value={form.name} onChange={set('name')} />
              <Input label="Email" type="email" value={form.email} onChange={set('email')} />
              <Input label="Phone" value={form.phone} onChange={set('phone')} placeholder="+977-98…" />
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">Role</label>
                <select value={form.role} onChange={set('role')} className={inputCls}>
                  <option value="admin">Admin</option>
                  <option value="manager">Manager</option>
                  <option value="agent">Agent</option>
                  <option value="rider">Rider</option>
                </select>
              </div>

              <Input
                label={editing ? 'Reset password (leave blank to keep)' : 'Temporary password'}
                type="password"
                value={form.password}
                onChange={set('password')}
              />

              {editing && (
                <label className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-slate-50 cursor-pointer">
                  <span className="text-sm font-medium text-slate-800">Active</span>
                  <span className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${form.is_active ? 'bg-brand-600' : 'bg-slate-300'}`}>
                    <span className={`inline-block h-4 w-4 rounded-full bg-surface shadow transform transition-transform ${form.is_active ? 'translate-x-4' : 'translate-x-0.5'}`} />
                    <input type="checkbox" className="sr-only" checked={form.is_active} onChange={set('is_active')} />
                  </span>
                </label>
              )}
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
                {mutation.isPending ? 'Saving…' : (editing ? 'Save changes' : 'Create member')}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const inputCls = 'field';

function Input({ label, ...props }) {
  return (
    <div>
      <label className="block text-xs font-medium text-slate-500 mb-1.5">{label}</label>
      <input className={inputCls} {...props} />
    </div>
  );
}
