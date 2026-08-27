<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreTicketRequest;
use App\Http\Requests\UpdateTicketRequest;
use App\Http\Resources\TicketResource;
use App\Models\Ticket;
use App\Models\TicketLog;
use App\Models\User;
use App\Services\NotifyService;
use App\Services\TicketAssignmentService;
use App\Services\WhatsAppService;
use App\Support\TicketOptions;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class TicketController extends Controller
{
    public function __construct(
        private readonly TicketAssignmentService $assignments,
        private readonly WhatsAppService $whatsapp,
        private readonly NotifyService $notify,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $query = Ticket::query()
            ->with(['assignee', 'creator', 'vendor', 'escalatedTo', 'latestComment.actor'])
            ->withCount(['logs as comments_count' => fn ($q) => $q->where('event', 'comment')]);

        $view = $request->query('view'); // active | resolved | null
        if ($view === 'active') {
            $query->whereNotIn('status', ['resolved', 'cancelled']);
        } elseif ($view === 'resolved') {
            $query->where('status', 'resolved');
        } elseif ($status = $request->query('status')) {
            $query->where('status', $status);
        }
        if ($priority = $request->query('priority')) {
            $query->where('priority', $priority);
        }
        if ($assignee = $request->query('assigned_to')) {
            $query->where('assigned_to', $assignee);
        }
        if ($channel = $request->query('channel')) {
            $query->where('source', $channel);
        }
        if ($contactType = $request->query('contact_type')) {
            $query->where('contact_type', $contactType);
        }
        if ($category = $request->query('issue_category')) {
            $query->where('issue_category', $category);
        }
        if ($escalatedTo = $request->query('escalated_to')) {
            $query->where('escalated_to', $escalatedTo);
        }
        if ($vendorId = $request->query('vendor_id')) {
            $query->where('vendor_id', $vendorId);
        }
        if ($vendorName = $request->query('vendor')) {
            $query->whereHas('vendor', function ($q) use ($vendorName) {
                $q->where('name', 'like', "%{$vendorName}%");
            });
        }
        if ($search = $request->query('q')) {
            $query->where(function ($q) use ($search) {
                $q->where('tracking_code', 'like', "%{$search}%")
                  ->orWhere('customer_name', 'like', "%{$search}%")
                  ->orWhere('subject', 'like', "%{$search}%");
            });
        }

        $tickets = $query->latest()->paginate($request->integer('per_page', 20));

        return TicketResource::collection($tickets)->response();
    }

    /**
     * Intake taxonomy (channels, contact types, issue categories) so the UI
     * renders the same option lists the API validates against.
     */
    public function options(): JsonResponse
    {
        return response()->json(['data' => TicketOptions::all()]);
    }

    public function show(Ticket $ticket): TicketResource
    {
        $ticket->load(['assignee', 'creator', 'vendor', 'escalatedTo', 'logs.actor']);
        return new TicketResource($ticket);
    }

    public function store(StoreTicketRequest $request): JsonResponse
    {
        $ticket = DB::transaction(function () use ($request) {
            $payload = $request->validated();
            // Defer assignment to the assignment service so it can fire the
            // ticket.assigned notification on the first assignee change.
            unset($payload['assigned_to']);

            $ticket = Ticket::create([
                ...$payload,
                'tracking_code' => Ticket::generateTrackingCode(),
                'created_by'    => $request->user()->id,
                'status'        => 'created',
                'escalated_at'  => !empty($payload['escalated_to']) ? now() : null,
            ]);

            TicketLog::create([
                'ticket_id'  => $ticket->id,
                'actor_type' => User::class,
                'actor_id'   => $request->user()->id,
                'event'      => 'created',
                'to_value'   => 'created',
                'comment'    => "Ticket created by {$request->user()->name}",
            ]);

            if (!empty($payload['escalated_to'])) {
                $this->logEscalation($ticket, null, (int) $payload['escalated_to'], $request->user());
            }

            if ($request->filled('assigned_to')) {
                $ticket = $this->assignments->assign(
                    $ticket,
                    $request->integer('assigned_to'),
                    $request->user(),
                );
            } else {
                // Round-robin auto-assign when no explicit assignee given.
                $ticket = $this->assignments->assign($ticket, null, $request->user());
            }

            return $ticket;
        });

        $this->notify->notifyWithPermission(
            permission: 'tickets.view',
            type:  'ticket.created',
            title: "New ticket: {$ticket->subject}",
            body:  "{$ticket->tracking_code} · {$ticket->customer_name} · priority {$ticket->priority}",
            url:   "/tickets/{$ticket->id}",
            targetType: 'ticket',
            targetId:   $ticket->id,
            actor: $request->user(),
        );

        return (new TicketResource($ticket->load(['assignee', 'creator', 'vendor', 'escalatedTo', 'logs.actor'])))
            ->response()
            ->setStatusCode(201);
    }

    public function update(UpdateTicketRequest $request, Ticket $ticket): TicketResource
    {
        $data = $request->validated();

        if (isset($data['status']) && $data['status'] !== $ticket->status && $ticket->status === 'resolved') {
            abort(422, 'Resolved tickets cannot be re-categorised. Use the re-open action instead.');
        }

        DB::transaction(function () use ($ticket, $data, $request) {
            $originalStatus     = $ticket->status;
            $originalPriority   = $ticket->priority;
            $originalEscalation = $ticket->escalated_to;

            if (array_key_exists('escalated_to', $data) && (int) $data['escalated_to'] !== (int) $originalEscalation) {
                $data['escalated_at'] = $data['escalated_to'] ? now() : null;
            }

            $ticket->fill($data)->save();

            if (array_key_exists('escalated_to', $data) && (int) $data['escalated_to'] !== (int) $originalEscalation) {
                $this->logEscalation($ticket, $originalEscalation, $data['escalated_to'] ? (int) $data['escalated_to'] : null, $request->user());
            }

            if (isset($data['status']) && $data['status'] !== $originalStatus) {
                $this->assignments->transitionStatus(
                    $ticket,
                    $data['status'],
                    $request->user(),
                    $data['resolution_notes'] ?? null,
                );
            }

            if (isset($data['priority']) && $data['priority'] !== $originalPriority) {
                TicketLog::create([
                    'ticket_id'  => $ticket->id,
                    'actor_type' => User::class,
                    'actor_id'   => $request->user()->id,
                    'event'      => 'priority_changed',
                    'from_value' => $originalPriority,
                    'to_value'   => $data['priority'],
                ]);
            }
        });

        return new TicketResource($ticket->fresh(['assignee', 'creator', 'vendor', 'escalatedTo', 'logs.actor']));
    }

    public function destroy(Ticket $ticket): JsonResponse
    {
        $user = auth()->user();
        abort_unless($user?->isAdmin() || $user?->hasPermission('tickets.delete'), 403, 'You do not have permission to delete tickets.');
        $ticket->delete();
        return response()->json(null, 204);
    }

    public function bulkDelete(Request $request): JsonResponse
    {
        $user = auth()->user();
        abort_unless(
            $user?->isAdmin() || $user?->hasPermission('tickets.bulk_delete'),
            403,
            'You do not have permission to bulk-delete tickets.',
        );

        $data = $request->validate([
            'ids'   => ['required', 'array', 'min:1'],
            'ids.*' => ['integer', 'exists:tickets,id'],
        ]);

        $deleted = Ticket::whereIn('id', $data['ids'])->delete();

        return response()->json([
            'message' => "Deleted {$deleted} ticket(s).",
            'data'    => ['deleted' => $deleted],
        ]);
    }

    public function assign(Request $request, Ticket $ticket): TicketResource
    {
        $data = $request->validate([
            'assigned_to' => ['required', 'exists:users,id'],
        ]);

        $ticket = $this->assignments->assign(
            $ticket,
            (int) $data['assigned_to'],
            $request->user(),
        );

        return new TicketResource($ticket->load(['assignee', 'logs.actor']));
    }

    public function resolve(Request $request, Ticket $ticket): TicketResource
    {
        $data = $request->validate([
            'root_cause'       => ['required', 'in:rider_error,traffic,wrong_address,incorrect_phone,damaged_package,customer_unavailable,weather,system_error,other'],
            'resolution_notes' => ['nullable', 'string'],
        ]);

        $ticket->fill([
            'root_cause'       => $data['root_cause'],
            'resolution_notes' => $data['resolution_notes'] ?? null,
        ]);

        $ticket = $this->assignments->transitionStatus(
            $ticket,
            'resolved',
            $request->user(),
            $data['resolution_notes'] ?? null,
        );

        $this->whatsapp->sendResolutionConfirmation($ticket);

        return new TicketResource($ticket->load(['assignee', 'creator', 'vendor', 'escalatedTo', 'logs.actor']));
    }

    public function reopen(Request $request, Ticket $ticket): TicketResource
    {
        if ($ticket->status !== 'resolved') {
            abort(422, 'Only resolved tickets can be re-opened.');
        }

        $data = $request->validate([
            'reason' => ['nullable', 'string'],
            // Allow any key currently in the ticket_statuses table, except "resolved"
            // (the ticket is leaving that state).
            'status' => ['nullable', \Illuminate\Validation\Rule::exists('ticket_statuses', 'key')->where(fn ($q) => $q->where('key', '!=', 'resolved'))],
        ]);

        $nextStatus = $data['status'] ?? 'in_transit';
        $reason     = trim((string) ($data['reason'] ?? '')) ?: 'Re-opened';

        DB::transaction(function () use ($ticket, $nextStatus, $reason, $request) {
            $ticket->fill([
                'root_cause'       => null,
                'resolution_notes' => null,
            ])->save();

            $this->assignments->transitionStatus(
                $ticket,
                $nextStatus,
                $request->user(),
                "Re-opened: {$reason}",
            );

            TicketLog::create([
                'ticket_id'  => $ticket->id,
                'actor_type' => User::class,
                'actor_id'   => $request->user()?->id,
                'event'      => 'reopened',
                'from_value' => 'resolved',
                'to_value'   => $nextStatus,
                'comment'    => $reason,
            ]);
        });

        return new TicketResource($ticket->fresh(['assignee', 'creator', 'vendor', 'escalatedTo', 'logs.actor']));
    }

    public function comment(Request $request, Ticket $ticket): JsonResponse
    {
        $data = $request->validate([
            'comment' => ['required', 'string', 'min:1'],
        ]);

        TicketLog::create([
            'ticket_id'  => $ticket->id,
            'actor_type' => User::class,
            'actor_id'   => $request->user()->id,
            'event'      => 'comment',
            'comment'    => $data['comment'],
        ]);

        $recipients = collect([$ticket->assigned_to, $ticket->created_by])
            ->filter()
            ->unique()
            ->values()
            ->all();

        $mentionIds = $this->extractMentions($data['comment']);

        $this->notify->notify(
            recipients: $recipients,
            type:   'ticket.commented',
            title:  "New comment on {$ticket->tracking_code}",
            body:   \Illuminate\Support\Str::limit($data['comment'], 140),
            url:    "/tickets/{$ticket->id}",
            targetType: 'ticket',
            targetId:   $ticket->id,
            actor:  $request->user(),
        );

        if (!empty($mentionIds)) {
            $this->notify->notify(
                recipients: $mentionIds,
                type:   'ticket.mentioned',
                title:  "You were mentioned on {$ticket->tracking_code}",
                body:   \Illuminate\Support\Str::limit($data['comment'], 140),
                url:    "/tickets/{$ticket->id}",
                targetType: 'ticket',
                targetId:   $ticket->id,
                actor:  $request->user(),
            );
        }

        return response()->json([
            'message' => 'Comment recorded.',
            'ticket'  => new TicketResource($ticket->fresh(['assignee', 'logs.actor'])),
        ]);
    }

    /**
     * Record an escalation on the timeline and ping the person it landed on.
     * A null $toId means the escalation was cleared.
     */
    private function logEscalation(Ticket $ticket, ?int $fromId, ?int $toId, User $actor): void
    {
        $names = User::whereIn('id', array_filter([$fromId, $toId]))->pluck('name', 'id');

        TicketLog::create([
            'ticket_id'  => $ticket->id,
            'actor_type' => User::class,
            'actor_id'   => $actor->id,
            'event'      => 'escalated',
            'from_value' => $fromId ? $names[$fromId] ?? null : null,
            'to_value'   => $toId ? $names[$toId] ?? null : null,
            'comment'    => $toId
                ? "Escalated to {$names[$toId]}"
                : 'Escalation cleared',
        ]);

        if (!$toId) {
            return;
        }

        $this->notify->notify(
            recipients: [$toId],
            type:   'ticket.escalated',
            title:  "Ticket escalated to you: {$ticket->tracking_code}",
            body:   "{$ticket->subject} · priority {$ticket->priority}",
            url:    "/tickets/{$ticket->id}",
            targetType: 'ticket',
            targetId:   $ticket->id,
            actor:  $actor,
        );
    }

    private function extractMentions(string $body): array
    {
        if (!preg_match_all('/@([a-zA-Z0-9._-]+)/', $body, $m)) {
            return [];
        }
        $handles = array_unique($m[1]);
        if (empty($handles)) return [];

        return User::query()
            ->where(function ($q) use ($handles) {
                foreach ($handles as $h) {
                    $q->orWhere('email', 'like', $h . '@%')
                      ->orWhere('name', 'like', str_replace('_', ' ', $h) . '%')
                      ->orWhere('name', 'like', str_replace('.', ' ', $h) . '%');
                }
            })
            ->pluck('id')
            ->all();
    }
}
