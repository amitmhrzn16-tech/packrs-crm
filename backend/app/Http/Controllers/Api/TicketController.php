<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreTicketRequest;
use App\Http\Requests\UpdateTicketRequest;
use App\Http\Resources\TicketResource;
use App\Models\Ticket;
use App\Models\TicketLog;
use App\Models\User;
use App\Services\TicketAssignmentService;
use App\Services\WhatsAppService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class TicketController extends Controller
{
    public function __construct(
        private readonly TicketAssignmentService $assignments,
        private readonly WhatsAppService $whatsapp,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $query = Ticket::query()->with(['assignee', 'creator', 'vendor']);

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }
        if ($priority = $request->query('priority')) {
            $query->where('priority', $priority);
        }
        if ($assignee = $request->query('assigned_to')) {
            $query->where('assigned_to', $assignee);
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

    public function show(Ticket $ticket): TicketResource
    {
        $ticket->load(['assignee', 'creator', 'vendor', 'logs.actor']);
        return new TicketResource($ticket);
    }

    public function store(StoreTicketRequest $request): JsonResponse
    {
        $ticket = DB::transaction(function () use ($request) {
            $ticket = Ticket::create([
                ...$request->validated(),
                'tracking_code' => Ticket::generateTrackingCode(),
                'created_by'    => $request->user()->id,
                'status'        => 'created',
            ]);

            TicketLog::create([
                'ticket_id'  => $ticket->id,
                'actor_type' => User::class,
                'actor_id'   => $request->user()->id,
                'event'      => 'created',
                'to_value'   => 'created',
                'comment'    => "Ticket created by {$request->user()->name}",
            ]);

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

        return (new TicketResource($ticket->load(['assignee', 'creator', 'vendor', 'logs.actor'])))
            ->response()
            ->setStatusCode(201);
    }

    public function update(UpdateTicketRequest $request, Ticket $ticket): TicketResource
    {
        $data = $request->validated();

        DB::transaction(function () use ($ticket, $data, $request) {
            $originalStatus   = $ticket->status;
            $originalPriority = $ticket->priority;

            $ticket->fill($data)->save();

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

        return new TicketResource($ticket->fresh(['assignee', 'creator', 'vendor', 'logs.actor']));
    }

    public function destroy(Ticket $ticket): JsonResponse
    {
        abort_unless(auth()->user()->isAdmin(), 403);
        $ticket->delete();
        return response()->json(null, 204);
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
            'resolution_notes' => ['required', 'string', 'min:5'],
        ]);

        $ticket->fill([
            'root_cause'       => $data['root_cause'],
            'resolution_notes' => $data['resolution_notes'],
        ]);

        $ticket = $this->assignments->transitionStatus(
            $ticket,
            'resolved',
            $request->user(),
            $data['resolution_notes'],
        );

        $this->whatsapp->sendResolutionConfirmation($ticket);

        return new TicketResource($ticket->load(['assignee', 'creator', 'vendor', 'logs.actor']));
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

        return response()->json([
            'message' => 'Comment recorded.',
            'ticket'  => new TicketResource($ticket->fresh(['assignee', 'logs.actor'])),
        ]);
    }
}
