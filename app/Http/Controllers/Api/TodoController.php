<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Ticket;
use App\Models\Todo;
use App\Models\User;
use App\Services\NotifyService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class TodoController extends Controller
{
    public function __construct(private readonly NotifyService $notify) {}


    public function index(Request $request): JsonResponse
    {
        abort_unless($request->user()?->isAdmin() || $request->user()?->hasPermission('todos.manage'), 403);

        $query = Todo::query()->with(['user:id,name,email,role', 'assigner:id,name']);

        if ($userId = $request->query('user_id')) {
            $query->where('user_id', $userId);
        }
        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        $todos = $query->latest()->get();
        return response()->json(['data' => $todos]);
    }

    public function my(Request $request): JsonResponse
    {
        $user = $request->user();

        $statusOrder = "CASE status WHEN 'pending' THEN 1 WHEN 'in_progress' THEN 2 WHEN 'completed' THEN 3 ELSE 4 END";
        $todos = Todo::with('assigner:id,name')
            ->where('user_id', $user->id)
            ->orderByRaw($statusOrder)
            ->latest()
            ->get();

        $priorityOrder = "CASE priority WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 WHEN 'normal' THEN 3 WHEN 'low' THEN 4 ELSE 5 END";
        $pendingTickets = Ticket::with('vendor:id,name')
            ->where('assigned_to', $user->id)
            ->whereNotIn('status', ['resolved', 'cancelled', 'delivered'])
            ->orderByRaw($priorityOrder)
            ->latest()
            ->get(['id', 'tracking_code', 'subject', 'status', 'priority', 'vendor_id', 'customer_name', 'created_at']);

        return response()->json([
            'todos'            => $todos,
            'pending_tickets'  => $pendingTickets,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        abort_unless($request->user()?->isAdmin() || $request->user()?->hasPermission('todos.manage'), 403);

        $data = $request->validate([
            'user_id'     => ['required', 'exists:users,id'],
            'title'       => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'priority'    => ['required', Rule::in(['low', 'normal', 'high', 'urgent'])],
            'due_date'    => ['nullable', 'date'],
        ]);

        $todo = Todo::create([
            ...$data,
            'assigned_by' => $request->user()->id,
            'status'      => 'pending',
        ]);

        $this->notify->notify(
            recipients: (int) $data['user_id'],
            type:  'todo.assigned',
            title: "New to-do: {$todo->title}",
            body:  "Priority {$todo->priority}" . ($todo->due_date ? " · due {$todo->due_date->format('Y-m-d')}" : ''),
            url:   '/',
            targetType: 'todo',
            targetId:   $todo->id,
            actor: $request->user(),
        );

        return response()->json(['data' => $todo->load(['user:id,name,email', 'assigner:id,name'])], 201);
    }

    public function update(Request $request, Todo $todo): JsonResponse
    {
        $user    = $request->user();
        $isAdmin = $user->isAdmin() || $user->hasPermission('todos.manage');
        abort_unless($isAdmin || $todo->user_id === $user->id, 403);

        $rules = [
            'status' => ['sometimes', Rule::in(['pending', 'in_progress', 'completed'])],
        ];
        if ($isAdmin) {
            $rules = array_merge($rules, [
                'title'       => ['sometimes', 'string', 'max:255'],
                'description' => ['sometimes', 'nullable', 'string'],
                'priority'    => ['sometimes', Rule::in(['low', 'normal', 'high', 'urgent'])],
                'due_date'    => ['sometimes', 'nullable', 'date'],
                'user_id'     => ['sometimes', 'exists:users,id'],
            ]);
        }
        $data = $request->validate($rules);

        if (isset($data['status']) && $data['status'] === 'completed' && $todo->status !== 'completed') {
            $data['completed_at'] = now();
        }
        if (isset($data['status']) && $data['status'] !== 'completed') {
            $data['completed_at'] = null;
        }

        $todo->update($data);
        return response()->json(['data' => $todo->fresh(['user:id,name,email', 'assigner:id,name'])]);
    }

    public function destroy(Request $request, Todo $todo): JsonResponse
    {
        abort_unless($request->user()?->isAdmin() || $request->user()?->hasPermission('todos.manage'), 403);
        $todo->delete();
        return response()->json(null, 204);
    }

    public function report(Request $request): JsonResponse
    {
        abort_unless($request->user()?->isAdmin() || $request->user()?->hasPermission('todos.report'), 403);

        $users = User::query()
            ->withCount([
                'todos as total_todos',
                'todos as pending_todos'     => fn ($q) => $q->where('status', 'pending'),
                'todos as in_progress_todos' => fn ($q) => $q->where('status', 'in_progress'),
                'todos as completed_todos'   => fn ($q) => $q->where('status', 'completed'),
                'todos as overdue_todos'     => fn ($q) => $q->where('status', '!=', 'completed')
                    ->whereNotNull('due_date')->where('due_date', '<', now()),
            ])
            ->orderBy('name')
            ->get(['id', 'name', 'email', 'role']);

        $users = $users->map(function ($u) {
            $total = $u->total_todos ?: 0;
            $completion = $total > 0 ? round(($u->completed_todos / $total) * 100, 1) : 0.0;
            return [
                'id'                 => $u->id,
                'name'               => $u->name,
                'email'              => $u->email,
                'role'               => $u->role,
                'total_todos'        => $total,
                'pending_todos'      => $u->pending_todos ?: 0,
                'in_progress_todos'  => $u->in_progress_todos ?: 0,
                'completed_todos'    => $u->completed_todos ?: 0,
                'overdue_todos'      => $u->overdue_todos ?: 0,
                'completion_rate'    => $completion,
            ];
        });

        return response()->json([
            'data' => $users,
            'totals' => [
                'users'      => $users->count(),
                'total'      => $users->sum('total_todos'),
                'completed'  => $users->sum('completed_todos'),
                'pending'    => $users->sum('pending_todos'),
                'overdue'    => $users->sum('overdue_todos'),
            ],
        ]);
    }
}
