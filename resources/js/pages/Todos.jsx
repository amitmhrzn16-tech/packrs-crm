import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { ListTodo, Plus, X, Trash2, BarChart3, Filter, CheckCircle2, Clock, AlertTriangle, Users, ChevronLeft, ChevronRight } from 'lucide-react';
import { authApi, todosApi, usersApi } from '../lib/api';
import TodoList from '../components/TodoList';

const PAGE_SIZES = [25, 50, 75, 100];

const STATUS_TONES = {
  pending:     'bg-amber-50 text-amber-700 ring-amber-100',
  in_progress: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  completed:   'bg-emerald-50 text-emerald-700 ring-emerald-100',
};
const PRIORITY_TONES = {
  urgent: 'bg-red-50 text-red-700 ring-red-100',
  high:   'bg-orange-50 text-orange-700 ring-orange-100',
  normal: 'bg-slate-50 text-slate-700 ring-slate-200',
  low:    'bg-slate-50 text-slate-500 ring-slate-200',
};

export default function Todos() {
  const [tab, setTab]           = useState('list');
  const [modalOpen, setModal]   = useState(false);
  const [filterUser, setUserF]  = useState('');
  const [filterStatus, setStF]  = useState('');
  const [pageSize, setPageSize] = useState(25);
  const [page, setPage]         = useState(1);
  const qc = useQueryClient();

  const meQ = useQuery({ queryKey: ['me'], queryFn: () => authApi.me(), retry: false });
  const canManage = !!meQ.data && (
    meQ.data.is_admin ||
    meQ.data.role === 'admin' ||
    (meQ.data.permissions ?? []).includes('todos.manage')
  );

  const usersQ = useQuery({
    queryKey: ['users'],
    queryFn:  () => usersApi.list(),
    enabled:  canManage,
  });
  const listQ  = useQuery({
    queryKey: ['todos', 'admin', filterUser, filterStatus],
    queryFn:  () => todosApi.list({
      ...(filterUser && { user_id: filterUser }),
      ...(filterStatus && { status: filterStatus }),
    }),
    enabled:  canManage,
  });
  const reportQ = useQuery({
    queryKey: ['todos', 'report'],
    queryFn:  todosApi.report,
    enabled:  canManage && tab === 'report',
  });

  const del = useMutation({
    mutationFn: (id) => todosApi.remove(id),
    onSuccess:  () => qc.invalidateQueries({ queryKey: ['todos'] }),
  });

  const users     = usersQ.data?.data ?? [];
  const allTodos  = listQ.data?.data ?? [];
  const total      = allTodos.length;
  const lastPage   = Math.max(1, Math.ceil(total / pageSize));
  const safePage   = Math.min(page, lastPage);
  const sliceStart = (safePage - 1) * pageSize;
  const todos      = allTodos.slice(sliceStart, sliceStart + pageSize);
  const fromIdx    = total === 0 ? 0 : sliceStart + 1;
  const toIdx      = sliceStart + todos.length;

  useEffect(() => { setPage(1); }, [filterUser, filterStatus, pageSize]);

  if (meQ.isSuccess && !canManage) {
    return (
      <div className="p-6 lg:p-8 max-w-[800px] mx-auto space-y-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">My to-dos</h1>
          <p className="text-sm text-slate-500">Tasks assigned to you and pending tickets you own.</p>
        </div>
        <TodoList />
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8 max-w-[1400px] mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">To-dos</h1>
          <p className="text-sm text-slate-500">Assign work to team members and track completion.</p>
        </div>
        <button onClick={() => setModal(true)} className="btn-primary">
          <Plus size={16} /> Assign to-do
        </button>
      </div>

      <TodoList />

      <div className="flex items-center gap-2 border-b border-slate-200">
        <TabButton active={tab === 'list'} onClick={() => setTab('list')} icon={ListTodo}>All to-dos</TabButton>
        <TabButton active={tab === 'report'} onClick={() => setTab('report')} icon={BarChart3}>Report</TabButton>
      </div>

      {tab === 'list' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 text-xs text-slate-500"><Filter size={12} /> Filters:</div>
            <select value={filterUser} onChange={(e) => setUserF(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs">
              <option value="">All users</option>
              {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
            <select value={filterStatus} onChange={(e) => setStF(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs">
              <option value="">All statuses</option>
              <option value="pending">Pending</option>
              <option value="in_progress">In progress</option>
              <option value="completed">Completed</option>
            </select>
          </div>

          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold">Title</th>
                  <th className="text-left px-4 py-3 font-semibold">Assigned to</th>
                  <th className="text-left px-4 py-3 font-semibold">Priority</th>
                  <th className="text-left px-4 py-3 font-semibold">Due</th>
                  <th className="text-left px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {listQ.isLoading && (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400 text-xs">Loading…</td></tr>
                )}
                {!listQ.isLoading && todos.length === 0 && (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400 text-xs italic">No to-dos match these filters.</td></tr>
                )}
                {todos.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{t.title}</div>
                      {t.description && <div className="text-xs text-slate-500 mt-0.5 line-clamp-1">{t.description}</div>}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{t.user?.name ?? '—'}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ring-1 ${PRIORITY_TONES[t.priority]}`}>
                        {t.priority}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {t.due_date ? new Date(t.due_date).toLocaleDateString() : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ring-1 ${STATUS_TONES[t.status]}`}>
                        {t.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => { if (confirm(`Delete "${t.title}"?`)) del.mutate(t.id); }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {total > 0 && (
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
        </div>
      )}

      {tab === 'report' && <ReportView data={reportQ.data} isLoading={reportQ.isLoading} />}

      <AssignModal open={modalOpen} onClose={() => setModal(false)} users={users} />
    </div>
  );
}

function TabButton({ active, onClick, icon: Icon, children }) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${active ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
    >
      <Icon size={14} /> {children}
    </button>
  );
}

function ReportView({ data, isLoading }) {
  if (isLoading || !data) return <div className="card p-8 text-center text-sm text-slate-500">Loading report…</div>;
  const totals = data.totals ?? {};
  const rows   = data.data ?? [];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Stat icon={Users}          label="Team members" value={totals.users} tone="bg-slate-50 text-slate-700" />
        <Stat icon={ListTodo}       label="Total to-dos" value={totals.total} tone="bg-emerald-50 text-emerald-700" />
        <Stat icon={CheckCircle2}   label="Completed"   value={totals.completed} tone="bg-emerald-50 text-emerald-700" />
        <Stat icon={Clock}          label="Pending"     value={totals.pending} tone="bg-amber-50 text-amber-700" />
        <Stat icon={AlertTriangle}  label="Overdue"     value={totals.overdue} tone="bg-red-50 text-red-700" />
      </div>

      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500">
            <tr>
              <th className="text-left px-4 py-3 font-semibold">User</th>
              <th className="text-left px-4 py-3 font-semibold">Role</th>
              <th className="text-right px-4 py-3 font-semibold">Total</th>
              <th className="text-right px-4 py-3 font-semibold">Pending</th>
              <th className="text-right px-4 py-3 font-semibold">In progress</th>
              <th className="text-right px-4 py-3 font-semibold">Completed</th>
              <th className="text-right px-4 py-3 font-semibold">Overdue</th>
              <th className="text-right px-4 py-3 font-semibold">Completion</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((u) => (
              <tr key={u.id} className="hover:bg-slate-50/60">
                <td className="px-4 py-3">
                  <div className="font-medium text-slate-900">{u.name}</div>
                  <div className="text-xs text-slate-500">{u.email}</div>
                </td>
                <td className="px-4 py-3 text-xs text-slate-500 capitalize">{u.role}</td>
                <td className="px-4 py-3 text-right text-slate-900">{u.total_todos}</td>
                <td className="px-4 py-3 text-right text-amber-700">{u.pending_todos}</td>
                <td className="px-4 py-3 text-right text-emerald-700">{u.in_progress_todos}</td>
                <td className="px-4 py-3 text-right text-emerald-700">{u.completed_todos}</td>
                <td className="px-4 py-3 text-right text-red-700">{u.overdue_todos}</td>
                <td className="px-4 py-3 text-right">
                  <div className="flex items-center justify-end gap-2">
                    <div className="w-20 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full bg-emerald-500" style={{ width: `${u.completion_rate}%` }} />
                    </div>
                    <span className="text-xs font-medium text-slate-700 w-10 text-right">{u.completion_rate}%</span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Stat({ icon: Icon, label, value, tone }) {
  return (
    <div className="card p-4">
      <div className={`h-8 w-8 rounded-lg ${tone} grid place-items-center mb-2`}>
        <Icon size={14} />
      </div>
      <div className="text-xs text-slate-500 uppercase tracking-wider font-semibold">{label}</div>
      <div className="text-2xl font-semibold text-slate-900 mt-0.5">{value ?? 0}</div>
    </div>
  );
}

const EMPTY_TODO = { user_id: '', title: '', description: '', priority: 'normal', due_date: '' };

function AssignModal({ open, onClose, users }) {
  const qc = useQueryClient();
  const [form, setForm] = useState(EMPTY_TODO);

  useEffect(() => { if (open) setForm(EMPTY_TODO); }, [open]);

  const create = useMutation({
    mutationFn: () => todosApi.create({
      user_id:     Number(form.user_id),
      title:       form.title,
      description: form.description || null,
      priority:    form.priority,
      due_date:    form.due_date || null,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['todos'] });
      onClose();
    },
  });

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const valid = form.user_id && form.title.trim();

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
            className="glass w-full max-w-md rounded-2xl p-6"
          >
            <div className="flex items-start justify-between mb-4">
              <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                <ListTodo size={18} className="text-emerald-500" /> Assign to-do
              </h2>
              <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-200/60 text-slate-500"><X size={18} /></button>
            </div>

            <div className="space-y-3">
              <Field label="Assign to">
                <select value={form.user_id} onChange={set('user_id')} className={inputCls}>
                  <option value="">Select a team member…</option>
                  {users.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.role})</option>)}
                </select>
              </Field>
              <Field label="Title">
                <input value={form.title} onChange={set('title')} className={inputCls} placeholder="e.g. Call vendor about delayed pickups" />
              </Field>
              <Field label="Description (optional)">
                <textarea value={form.description} onChange={set('description')} rows={3} className={inputCls} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Priority">
                  <select value={form.priority} onChange={set('priority')} className={inputCls}>
                    <option value="low">Low</option>
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </Field>
                <Field label="Due date">
                  <input type="date" value={form.due_date} onChange={set('due_date')} className={inputCls} />
                </Field>
              </div>
            </div>

            {create.isError && (
              <p className="mt-3 text-xs text-red-600">
                {create.error?.response?.data?.message ?? 'Something went wrong.'}
              </p>
            )}

            <div className="mt-5 flex items-center justify-end gap-2">
              <button onClick={onClose} className="btn-secondary">Cancel</button>
              <button onClick={() => create.mutate()} disabled={!valid || create.isPending} className="btn-primary disabled:opacity-50">
                {create.isPending ? 'Assigning…' : 'Assign to-do'}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const inputCls = 'w-full rounded-xl border border-slate-200 bg-white/70 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500';

function Field({ label, children }) {
  return (
    <div>
      <label className="block text-xs font-medium uppercase tracking-wider text-slate-500 mb-1.5">{label}</label>
      {children}
    </div>
  );
}
