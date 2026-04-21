<?php

namespace App\Services;

use App\Models\Ticket;
use App\Models\TicketLog;
use App\Models\User;
use App\Notifications\AssignmentNotification;
use App\Notifications\NewTicketSlackNotification;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;

class TicketAssignmentService
{
    public function __construct(private readonly WhatsAppService $whatsapp) {}

    /**
     * Auto-assign a ticket. If $userId is null, use round-robin load balancing
     * across active agents (fewest open tickets wins).
     */
    public function assign(Ticket $ticket, ?int $userId = null, ?User $actor = null): Ticket
    {
        return DB::transaction(function () use ($ticket, $userId, $actor) {
            $assignee = $userId
                ? User::findOrFail($userId)
                : $this->pickLeastLoadedAgent();

            if (!$assignee) {
                return $ticket;
            }

            $previousAssignee = $ticket->assigned_to;

            $ticket->update([
                'assigned_to' => $assignee->id,
                'assigned_at' => now(),
            ]);

            TicketLog::create([
                'ticket_id'  => $ticket->id,
                'actor_type' => $actor ? User::class : null,
                'actor_id'   => $actor?->id,
                'event'      => 'assigned',
                'from_value' => $previousAssignee ? (string) $previousAssignee : null,
                'to_value'   => (string) $assignee->id,
                'comment'    => "Assigned to {$assignee->name}",
            ]);

            // Fire notifications (queued via Laravel Notification system).
            $assignee->notify(new AssignmentNotification($ticket));
            Notification::route('slack', config('services.slack.webhook_url'))
                ->notify(new NewTicketSlackNotification($ticket));

            // Best-effort WhatsApp to customer — failures logged, not thrown.
            $this->whatsapp->sendAssignmentUpdate($ticket, $assignee);

            return $ticket->fresh(['assignee', 'logs']);
        });
    }

    /**
     * Record a status transition and log it.
     */
    public function transitionStatus(Ticket $ticket, string $toStatus, ?User $actor = null, ?string $comment = null): Ticket
    {
        return DB::transaction(function () use ($ticket, $toStatus, $actor, $comment) {
            $from = $ticket->status;
            $ticket->status = $toStatus;

            if ($toStatus === 'resolved' && !$ticket->resolved_at) {
                $ticket->resolved_at = now();
            }

            $ticket->save();

            TicketLog::create([
                'ticket_id'  => $ticket->id,
                'actor_type' => $actor ? User::class : null,
                'actor_id'   => $actor?->id,
                'event'      => $toStatus === 'resolved' ? 'resolved' : 'status_changed',
                'from_value' => $from,
                'to_value'   => $toStatus,
                'comment'    => $comment,
            ]);

            return $ticket->fresh(['assignee', 'logs']);
        });
    }

    private function pickLeastLoadedAgent(): ?User
    {
        return User::query()
            ->where('role', 'agent')
            ->where('is_active', true)
            ->withCount(['assignedTickets as open_count' => function ($q) {
                $q->whereNotIn('status', ['resolved', 'cancelled']);
            }])
            ->orderBy('open_count')
            ->first();
    }
}
