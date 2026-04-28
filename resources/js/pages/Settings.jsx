import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Slack, MessageSquare, Building2, Save, LogOut, KeyRound, Shield, Plus, Trash2, Lock, X, ListOrdered, ArrowUp, ArrowDown, Pencil, Check, Send, AlertCircle } from 'lucide-react';
import { authApi, rolesApi, settingsApi, statusesApi } from '../lib/api';

const DEFAULT_FORM = {
  org_name:          'Packrs Courier Co.',
  support_email:     'support@packrs.co',
  slack_webhook:     '',
  slack_channel:     '#support-tickets',
  whatsapp_token:    '',
  whatsapp_from:     '',
  notify_on_new:     true,
  notify_on_resolve: true,
  notify_on_sla:     true,
};

const truthy = (v) => v === true || v === '1' || v === 1 || v === 'true';

export default function Settings() {
  const [form, setForm] = useState(DEFAULT_FORM);
  const [testResult, setTestResult] = useState(null);

  const settingsQ = useQuery({ queryKey: ['settings'], queryFn: () => settingsApi.get() });
  useEffect(() => {
    const data = settingsQ.data?.data;
    if (!data) return;
    setForm((f) => ({
      ...f,
      ...Object.fromEntries(
        Object.entries(data).map(([k, v]) => [
          k,
          k.startsWith('notify_on_') ? truthy(v) : (v ?? ''),
        ]),
      ),
    }));
  }, [settingsQ.data]);

  const save = useMutation({
    mutationFn: () => settingsApi.save({
      ...form,
      notify_on_new:     truthy(form.notify_on_new),
      notify_on_resolve: truthy(form.notify_on_resolve),
      notify_on_sla:     truthy(form.notify_on_sla),
    }),
  });

  const testSlack = useMutation({
    mutationFn: () => settingsApi.testSlack(form.slack_webhook),
    onSuccess:  (r) => setTestResult({ ok: true,  message: r?.message ?? 'Sent.' }),
    onError:    (e) => setTestResult({ ok: false, message: e?.response?.data?.message ?? 'Failed.' }),
  });

  const set = (k) => (e) => {
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [k]: v }));
    save.reset();
  };

  const logout = async () => {
    await authApi.logout();
    localStorage.removeItem('packrs_token');
    location.reload();
  };

  const onSave = (e) => {
    e.preventDefault();
    save.mutate();
  };

  return (
    <div className="p-6 lg:p-8 max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Settings</h1>
          <p className="text-sm text-slate-500">Integrations and notification rules for the operations team.</p>
        </div>
        <button onClick={logout} className="btn-secondary text-red-600">
          <LogOut size={14} /> Sign out
        </button>
      </div>

      <form onSubmit={onSave} className="space-y-5">
        <Section icon={Building2} title="Organization" subtitle="Shown on customer-facing notifications.">
          <Grid>
            <Input label="Organization name" value={form.org_name} onChange={set('org_name')} />
            <Input label="Support email" type="email" value={form.support_email} onChange={set('support_email')} />
          </Grid>
        </Section>

        <Section icon={Slack} title="Slack" subtitle="Push alerts to your ops channel when new tickets land.">
          <Grid>
            <Input span label="Webhook URL" value={form.slack_webhook} onChange={set('slack_webhook')} placeholder="https://hooks.slack.com/services/…" />
            <Input label="Channel" value={form.slack_channel} onChange={set('slack_channel')} />
          </Grid>
          <div className="mt-3 flex items-center gap-3">
            <button
              type="button"
              onClick={() => { setTestResult(null); testSlack.mutate(); }}
              disabled={testSlack.isPending}
              className="btn-secondary text-xs py-1.5 px-3 disabled:opacity-50"
            >
              <Send size={13} /> {testSlack.isPending ? 'Sending…' : 'Send test message'}
            </button>
            {testResult && (
              <span className={`text-xs inline-flex items-center gap-1 ${testResult.ok ? 'text-emerald-700' : 'text-red-600'}`}>
                {testResult.ok ? <Check size={12} /> : <AlertCircle size={12} />}
                {testResult.message}
              </span>
            )}
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            Saves to the database — no .env redeploy needed. The test button posts a real message to the channel using whatever URL is currently in the field.
          </p>
        </Section>

        <Section icon={MessageSquare} title="WhatsApp Business" subtitle="Credentials for automated customer messaging.">
          <Grid>
            <Input span label="Bearer token" type="password" value={form.whatsapp_token} onChange={set('whatsapp_token')} placeholder="EAAx… (from Meta Business)" icon={KeyRound} />
            <Input label="Sender phone ID" value={form.whatsapp_from} onChange={set('whatsapp_from')} />
          </Grid>
        </Section>

        <Section icon={Bell} title="Notifications" subtitle="Toggle which events trigger outgoing messages.">
          <div className="space-y-2">
            <Toggle label="New ticket created"    checked={form.notify_on_new}     onChange={set('notify_on_new')} />
            <Toggle label="Ticket resolved"       checked={form.notify_on_resolve} onChange={set('notify_on_resolve')} />
            <Toggle label="SLA breach (>2h open)" checked={form.notify_on_sla}     onChange={set('notify_on_sla')} />
          </div>
        </Section>

        <Section icon={ListOrdered} title="Ticket statuses" subtitle="Define the ticket process names and control which status comes first on the board.">
          <StatusesManager />
        </Section>

        <Section icon={Shield} title="Roles & permissions" subtitle="Create roles and control which modules each one can access.">
          <RolesManager />
        </Section>

        <div className="flex items-center justify-end gap-3">
          {save.isSuccess && (
            <motion.span
              initial={{ opacity: 0, x: 6 }} animate={{ opacity: 1, x: 0 }}
              className="text-sm text-emerald-600 font-medium"
            >
              ✓ Saved
            </motion.span>
          )}
          {save.isError && (
            <span className="text-sm text-red-600">{save.error?.response?.data?.message ?? 'Save failed.'}</span>
          )}
          <button type="submit" className="btn-primary" disabled={save.isPending}>
            <Save size={16} /> {save.isPending ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </form>
    </div>
  );
}

function Section({ icon: Icon, title, subtitle, children }) {
  return (
    <div className="card p-6">
      <div className="flex items-start gap-3 mb-5">
        <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-600 grid place-items-center">
          <Icon size={18} />
        </div>
        <div>
          <h2 className="font-semibold text-slate-900">{title}</h2>
          <p className="text-xs text-slate-500">{subtitle}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

function Grid({ children }) {
  return <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{children}</div>;
}

const inputCls = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500';

function Input({ label, span = false, icon: Icon, ...props }) {
  return (
    <label className={`block ${span ? 'md:col-span-2' : ''}`}>
      <span className="block text-xs font-medium uppercase tracking-wider text-slate-500 mb-1.5">{label}</span>
      <div className="relative">
        {Icon && <Icon size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />}
        <input className={`${inputCls} ${Icon ? 'pl-9' : ''}`} {...props} />
      </div>
    </label>
  );
}

function Toggle({ label, checked, onChange }) {
  return (
    <label className="flex items-center justify-between px-4 py-3 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer">
      <span className="text-sm font-medium text-slate-800">{label}</span>
      <span className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${checked ? 'bg-emerald-600' : 'bg-slate-300'}`}>
        <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transform transition-transform ${checked ? 'translate-x-4' : 'translate-x-0.5'}`} />
        <input type="checkbox" className="sr-only" checked={checked} onChange={onChange} />
      </span>
    </label>
  );
}

function RolesManager() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['roles'], queryFn: rolesApi.list });
  const [editor, setEditor] = useState({ open: false, role: null });

  const del = useMutation({
    mutationFn: (id) => rolesApi.remove(id),
    onSuccess:  () => qc.invalidateQueries({ queryKey: ['roles'] }),
  });

  if (isLoading) return <div className="text-xs text-slate-500">Loading roles…</div>;

  const roles       = data?.data ?? [];
  const permissions = data?.permissions ?? [];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-500">
          {roles.length} role{roles.length === 1 ? '' : 's'} · {permissions.length} permissions available
        </p>
        <button type="button" onClick={() => setEditor({ open: true, role: null })} className="btn-secondary text-emerald-600">
          <Plus size={14} /> New role
        </button>
      </div>

      <div className="space-y-2">
        {roles.map((r) => (
          <div key={r.id} className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-900">{r.label}</span>
                  <code className="text-[10px] font-mono text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">{r.name}</code>
                  {r.is_system && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded ring-1 ring-slate-200">
                      <Lock size={9} /> System
                    </span>
                  )}
                </div>
                {r.description && <p className="text-xs text-slate-500 mt-1">{r.description}</p>}
                <div className="text-[11px] text-slate-500 mt-2">
                  {r.permission_ids?.length ?? 0} permission{(r.permission_ids?.length ?? 0) === 1 ? '' : 's'} · {r.users_count} user{r.users_count === 1 ? '' : 's'}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditor({ open: true, role: r })}
                  className="text-xs px-2.5 py-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 font-medium"
                >
                  Edit permissions
                </button>
                {!r.is_system && r.users_count === 0 && (
                  <button
                    type="button"
                    onClick={() => { if (confirm(`Delete role "${r.label}"?`)) del.mutate(r.id); }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      <RoleEditor
        open={editor.open}
        role={editor.role}
        permissions={permissions}
        onClose={() => setEditor({ open: false, role: null })}
      />
    </div>
  );
}

function RoleEditor({ open, role, permissions, onClose }) {
  const qc = useQueryClient();
  const editing = Boolean(role);
  const [form, setForm] = useState({ name: '', label: '', description: '', permission_ids: [] });

  useEffect(() => {
    if (open) {
      setForm({
        name:           role?.name ?? '',
        label:          role?.label ?? '',
        description:    role?.description ?? '',
        permission_ids: role?.permission_ids ? [...role.permission_ids] : [],
      });
    }
  }, [open, role]);

  const save = useMutation({
    mutationFn: () => {
      const payload = {
        label:          form.label,
        description:    form.description || null,
        permission_ids: form.permission_ids,
      };
      if (editing) return rolesApi.update(role.id, payload);
      return rolesApi.create({ ...payload, name: form.name });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['roles'] });
      onClose();
    },
  });

  const togglePerm = (id) => {
    setForm((f) => ({
      ...f,
      permission_ids: f.permission_ids.includes(id)
        ? f.permission_ids.filter((x) => x !== id)
        : [...f.permission_ids, id],
    }));
  };

  const byModule = permissions.reduce((acc, p) => {
    (acc[p.module] ??= []).push(p);
    return acc;
  }, {});

  const adminLocked = editing && role?.is_system && role?.name === 'admin';
  const valid = form.label.trim() && (editing || /^[a-z0-9_\-]+$/.test(form.name));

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
            className="glass w-full max-w-2xl rounded-2xl p-6 max-h-[85vh] overflow-auto"
          >
            <div className="flex items-start justify-between mb-4">
              <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                <Shield size={18} className="text-emerald-500" />
                {editing ? `Edit role — ${role.label}` : 'Create role'}
              </h2>
              <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-200/60 text-slate-500"><X size={18} /></button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
              {!editing && (
                <div>
                  <label className="block text-xs font-medium uppercase tracking-wider text-slate-500 mb-1.5">Key</label>
                  <input
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value.toLowerCase() }))}
                    placeholder="e.g. dispatch_lead"
                    className={inputCls}
                  />
                  <p className="text-[10px] text-slate-400 mt-1">Lowercase letters, digits, underscores, hyphens.</p>
                </div>
              )}
              <div className={editing ? 'md:col-span-2' : ''}>
                <label className="block text-xs font-medium uppercase tracking-wider text-slate-500 mb-1.5">Label</label>
                <input
                  value={form.label}
                  onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium uppercase tracking-wider text-slate-500 mb-1.5">Description</label>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  rows={2}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="mb-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">Module permissions</h3>
              {adminLocked && (
                <p className="text-xs text-amber-700 bg-amber-50 px-3 py-2 rounded-lg mb-3 inline-flex items-center gap-1.5">
                  <Lock size={11} /> The admin role automatically has every permission and can't be restricted.
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {Object.entries(byModule).map(([module, perms]) => (
                <div key={module} className="rounded-xl border border-slate-200 p-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-2 capitalize">{module}</div>
                  <div className="space-y-1.5">
                    {perms.map((p) => {
                      const checked = adminLocked ? true : form.permission_ids.includes(p.id);
                      return (
                        <label key={p.id} className={`flex items-center gap-2 text-sm text-slate-700 ${adminLocked ? 'opacity-70' : 'cursor-pointer'}`}>
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={adminLocked}
                            onChange={() => togglePerm(p.id)}
                            className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                          />
                          <span>{p.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {save.isError && (
              <p className="mt-3 text-xs text-red-600">
                {save.error?.response?.data?.message
                  ?? Object.values(save.error?.response?.data?.errors ?? {})[0]?.[0]
                  ?? 'Something went wrong.'}
              </p>
            )}

            <div className="mt-5 flex items-center justify-end gap-2">
              <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
              <button
                type="button"
                onClick={() => save.mutate()}
                disabled={!valid || save.isPending}
                className="btn-primary disabled:opacity-50"
              >
                {save.isPending ? 'Saving…' : (editing ? 'Save changes' : 'Create role')}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const STATUS_COLORS = ['slate', 'blue', 'indigo', 'violet', 'amber', 'emerald', 'green', 'red', 'rose', 'cyan', 'teal', 'orange'];

const swatch = {
  slate:    'bg-slate-100 text-slate-700 ring-slate-200',
  blue:     'bg-blue-100 text-blue-700 ring-blue-200',
  indigo:   'bg-emerald-100 text-emerald-700 ring-emerald-200',
  violet:   'bg-violet-100 text-violet-700 ring-violet-200',
  amber:    'bg-amber-100 text-amber-700 ring-amber-200',
  emerald:  'bg-emerald-100 text-emerald-700 ring-emerald-200',
  green:    'bg-green-100 text-green-700 ring-green-200',
  red:      'bg-red-100 text-red-700 ring-red-200',
  rose:     'bg-rose-100 text-rose-700 ring-rose-200',
  cyan:     'bg-cyan-100 text-cyan-700 ring-cyan-200',
  teal:     'bg-teal-100 text-teal-700 ring-teal-200',
  orange:   'bg-orange-100 text-orange-700 ring-orange-200',
};

function StatusesManager() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['ticket-statuses'], queryFn: statusesApi.list });
  const [draft, setDraft] = useState({ label: '', color: 'slate' });
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState({ label: '', color: 'slate' });

  const create = useMutation({
    mutationFn: () => statusesApi.create({ label: draft.label.trim(), color: draft.color }),
    onSuccess:  () => {
      setDraft({ label: '', color: 'slate' });
      qc.invalidateQueries({ queryKey: ['ticket-statuses'] });
    },
  });

  const update = useMutation({
    mutationFn: ({ id, payload }) => statusesApi.update(id, payload),
    onSuccess:  () => {
      setEditingId(null);
      qc.invalidateQueries({ queryKey: ['ticket-statuses'] });
    },
  });

  const remove = useMutation({
    mutationFn: (id) => statusesApi.remove(id),
    onSuccess:  () => qc.invalidateQueries({ queryKey: ['ticket-statuses'] }),
  });

  const reorder = useMutation({
    mutationFn: (ids) => statusesApi.reorder(ids),
    onSuccess:  () => qc.invalidateQueries({ queryKey: ['ticket-statuses'] }),
  });

  const startEdit = (s) => {
    setEditingId(s.id);
    setEditDraft({ label: s.label, color: s.color });
  };

  const saveEdit = (id) => {
    const label = editDraft.label.trim();
    if (!label) return;
    update.mutate({ id, payload: { label, color: editDraft.color } });
  };

  if (isLoading) return <div className="text-xs text-slate-500">Loading statuses…</div>;

  const statuses = data?.data ?? [];

  const move = (idx, dir) => {
    const next = [...statuses];
    const swap = idx + dir;
    if (swap < 0 || swap >= next.length) return;
    [next[idx], next[swap]] = [next[swap], next[idx]];
    reorder.mutate(next.map((s) => s.id));
  };

  const valid = draft.label.trim().length > 0;

  return (
    <div className="space-y-4">
      <p className="text-xs text-slate-500">
        Use the arrows to set which status appears first on the board. {statuses.length} status{statuses.length === 1 ? '' : 'es'}.
      </p>

      <div className="space-y-2">
        {statuses.map((s, idx) => {
          const isEditing = editingId === s.id;
          return (
            <div key={s.id} className="rounded-xl border border-slate-200 bg-white p-3 flex items-center gap-3">
              <div className="text-xs font-mono text-slate-400 w-6 text-right">{idx + 1}</div>

              {isEditing ? (
                <>
                  <input
                    value={editDraft.label}
                    onChange={(e) => setEditDraft((d) => ({ ...d, label: e.target.value }))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') saveEdit(s.id);
                      if (e.key === 'Escape') setEditingId(null);
                    }}
                    autoFocus
                    placeholder="Status name"
                    className="px-2 py-1 rounded-md border border-slate-200 bg-white text-xs flex-1 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <select
                    value={editDraft.color}
                    onChange={(e) => setEditDraft((d) => ({ ...d, color: e.target.value }))}
                    className="px-2 py-1 rounded-md border border-slate-200 bg-white text-xs w-28 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {STATUS_COLORS.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </>
              ) : (
                <>
                  <span className={`inline-flex items-center text-xs font-semibold px-2 py-1 rounded-md ring-1 ${swatch[s.color] ?? swatch.slate}`}>
                    {s.label}
                  </span>
                  <code className="text-[10px] font-mono text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">{s.key}</code>
                  {s.is_system && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded ring-1 ring-slate-200">
                      <Lock size={9} /> System
                    </span>
                  )}
                </>
              )}

              <div className="ml-auto flex items-center gap-1">
                {isEditing ? (
                  <>
                    <button
                      type="button"
                      onClick={() => saveEdit(s.id)}
                      disabled={!editDraft.label.trim() || update.isPending}
                      className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 disabled:opacity-40"
                      title="Save"
                    >
                      <Check size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
                      title="Cancel"
                    >
                      <X size={14} />
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => move(idx, -1)}
                      disabled={idx === 0 || reorder.isPending}
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                      title="Move up"
                    >
                      <ArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => move(idx, 1)}
                      disabled={idx === statuses.length - 1 || reorder.isPending}
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                      title="Move down"
                    >
                      <ArrowDown size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(s)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50"
                      title="Edit"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => { if (confirm(`Delete status "${s.label}"?`)) remove.mutate(s.id); }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                      title="Delete"
                    >
                      <Trash2 size={14} />
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-xl border border-dashed border-slate-300 p-3">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">Add status</div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            value={draft.label}
            onChange={(e) => setDraft((d) => ({ ...d, label: e.target.value }))}
            placeholder="e.g. Waiting on customer"
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 flex-1"
          />
          <select
            value={draft.color}
            onChange={(e) => setDraft((d) => ({ ...d, color: e.target.value }))}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 sm:w-40"
          >
            {STATUS_COLORS.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => create.mutate()}
            disabled={!valid || create.isPending}
            className="btn-primary disabled:opacity-50"
          >
            <Plus size={14} /> {create.isPending ? 'Adding…' : 'Add'}
          </button>
        </div>
        {create.isError && (
          <p className="mt-2 text-xs text-red-600">
            {create.error?.response?.data?.message
              ?? Object.values(create.error?.response?.data?.errors ?? {})[0]?.[0]
              ?? 'Could not create status.'}
          </p>
        )}
      </div>
    </div>
  );
}
