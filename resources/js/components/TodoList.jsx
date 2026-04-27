import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Circle, Clock, AlertCircle, ListTodo, TicketCheck } from 'lucide-react';
import { todosApi } from '../lib/api';

const PRIORITY_TONES = {
  urgent: 'bg-red-50 text-red-700 ring-red-100',
  high:   'bg-orange-50 text-orange-700 ring-orange-100',
  normal: 'bg-slate-50 text-slate-700 ring-slate-200',
  low:    'bg-slate-50 text-slate-500 ring-slate-200',
};

const STATUS_TONES = {
  pending:     'bg-amber-50 text-amber-700 ring-amber-100',
  in_progress: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  completed:   'bg-emerald-50 text-emerald-700 ring-emerald-100',
};

export default function TodoList() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['todos', 'my'], queryFn: todosApi.my });

  const toggle = useMutation({
    mutationFn: ({ id, status }) => todosApi.update(id, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['todos', 'my'] }),
  });

  if (isLoading) {
    return (
      <div className="card p-6">
        <div className="h-5 w-32 rounded-md bg-slate-100 animate-shimmer bg-[length:800px_100%] bg-gradient-to-r from-slate-100 via-slate-200 to-slate-100 mb-4" />
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-14 rounded-xl bg-slate-50" />
          ))}
        </div>
      </div>
    );
  }

  const todos           = data?.todos ?? [];
  const pendingTickets  = data?.pending_tickets ?? [];
  const pendingCount    = todos.filter((t) => t.status !== 'completed').length + pendingTickets.length;

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-emerald-50 text-emerald-600 grid place-items-center">
            <ListTodo size={16} />
          </div>
          <div>
            <h2 className="font-semibold text-slate-900 text-sm">My to-do list</h2>
            <p className="text-xs text-slate-500">
              {pendingCount === 0 ? 'All caught up.' : `${pendingCount} open item${pendingCount === 1 ? '' : 's'}`}
            </p>
          </div>
        </div>
      </div>

      {pendingTickets.length > 0 && (
        <div className="mb-4">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1">
            <TicketCheck size={11} /> Pending tickets
          </div>
          <div className="space-y-1.5">
            {pendingTickets.map((t) => (
              <div key={`tk-${t.id}`} className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors">
                <Clock size={13} className="text-amber-500 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-slate-900 truncate">{t.subject}</div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {t.tracking_code} · {t.customer_name}
                  </div>
                </div>
                <span className={`px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase ring-1 ${PRIORITY_TONES[t.priority] ?? PRIORITY_TONES.normal}`}>
                  {t.priority}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1">
        <ListTodo size={11} /> Assigned to-dos
      </div>
      {todos.length === 0 ? (
        <div className="text-xs text-slate-500 italic px-3 py-4 text-center">
          No to-dos assigned yet.
        </div>
      ) : (
        <div className="space-y-1.5">
          {todos.map((t) => {
            const done = t.status === 'completed';
            const nextStatus = done ? 'pending' : (t.status === 'pending' ? 'in_progress' : 'completed');
            const overdue = !done && t.due_date && new Date(t.due_date) < new Date();
            return (
              <div
                key={t.id}
                className={`flex items-start gap-2 px-3 py-2 rounded-xl transition-colors ${done ? 'bg-emerald-50/50' : 'bg-slate-50 hover:bg-slate-100'}`}
              >
                <button
                  onClick={() => toggle.mutate({ id: t.id, status: nextStatus })}
                  className="mt-0.5 shrink-0 text-slate-400 hover:text-emerald-600"
                  title={done ? 'Reopen' : (t.status === 'pending' ? 'Start' : 'Complete')}
                >
                  {done ? <CheckCircle2 size={15} className="text-emerald-600" /> : <Circle size={15} />}
                </button>
                <div className="min-w-0 flex-1">
                  <div className={`text-sm font-medium ${done ? 'text-slate-500 line-through' : 'text-slate-900'} truncate`}>
                    {t.title}
                  </div>
                  <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                    {t.assigner?.name && <span>by {t.assigner.name}</span>}
                    {t.due_date && (
                      <span className={overdue ? 'text-red-600 font-medium inline-flex items-center gap-0.5' : ''}>
                        {overdue && <AlertCircle size={10} />}
                        due {new Date(t.due_date).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </div>
                <span className={`px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase ring-1 ${STATUS_TONES[t.status]}`}>
                  {t.status.replace('_', ' ')}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
