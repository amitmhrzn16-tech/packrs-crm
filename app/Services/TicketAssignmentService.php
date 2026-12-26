<?php

namespace App\Services;

use App\Models\Automation;
use App\Models\Ticket;
use App\Models\TicketLog;
use App\Models\User;
use App\Notifications\AssignmentNotification;
use App\Notifications\NewTicketSlackNotification;
use App\Notifications\TicketResolvedSlackNotification;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;

class TicketAssignmentService
{
    public function __construct(
        private readonly WhatsAppService $whatsapp,
        private readonly NotifyService $notify,
    ) {}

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

            // In-app notification — drives the bell dropdown.
            if (!$previousAssignee || (int) $previousAssignee !== (int) $assignee->id) {
                $this->notify->notify(
                    recipients: $assignee,
                    type:  'ticket.assigned',
                    title: "You've been assigned {$ticket->tracking_code}",
                    body:  $ticket->subject . ' · priority ' . $ticket->priority,
                    url:   "/tickets/{$ticket->id}",
                    targetType: 'ticket',
                    targetId:   $ticket->id,
                    actor: $actor,
                );
            }

            // An automatic ticket rings the bell above. Slack and mail only if an
            // admin switched them on, and never a WhatsApp: its "customer" is the
            // vendor, who asked for nothing here.
            if ($ticket->automatic && !Automation::current()->alerts_on) {
                return $ticket->fresh(['assignee', 'logs']);
            }

            // Fire notifications (queued via Laravel Notification system).
            try {
                $assignee->notify(new AssignmentNotification($ticket));
            } catch (\Throwable $e) {
                \Log::warning('Assignment email skipped: ' . $e->getMessage());
            }

            if ($webhook = config('services.slack.webhook_url')) {
                try {
                    Notification::route('slack', $webhook)
                        ->notify(new NewTicketSlackNotification($ticket));
                } catch (\Throwable $e) {
                    \Log::warning('Slack notification skipped: ' . $e->getMessage());
                }
            }

            // Best-effort WhatsApp to customer — failures logged, not thrown.
            if (!$ticket->automatic) {
                $this->whatsapp->sendAssignmentUpdate($ticket, $assignee);
            }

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

            if ($toStatus === 'resolved' && ($webhook = config('services.slack.webhook_url'))) {
                try {
                    Notification::route('slack', $webhook)
                        ->notify(new TicketResolvedSlackNotification($ticket->fresh(['assignee'])));
                } catch (\Throwable $e) {
                    \Log::warning('Resolved Slack notification skipped: ' . $e->getMessage());
                }
            }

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
