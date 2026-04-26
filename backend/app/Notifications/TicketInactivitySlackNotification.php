<?php

namespace App\Notifications;

use App\Models\Ticket;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\SlackMessage;
use Illuminate\Notifications\Notification;

/**
 * Pings #support-tickets when a brand-new ticket has gone N minutes
 * with no log activity (no comment, status change, or reassignment).
 */
class TicketInactivitySlackNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(public Ticket $ticket, public int $minutes) {}

    public function via(object $notifiable): array
    {
        return ['slack'];
    }

    public function toSlack(object $notifiable): SlackMessage
    {
        $assignee = $this->ticket->assignee?->slack_member_id
            ? "<@{$this->ticket->assignee->slack_member_id}> ({$this->ticket->assignee->name})"
            : ($this->ticket->assignee?->name ?? '_unassigned_');

        return (new SlackMessage)
            ->from('Packrs CRM', ':alarm_clock:')
            ->to(config('services.slack.channel', '#support-tickets'))
            ->content("*No activity* on `{$this->ticket->tracking_code}` for *{$this->minutes}m* — please follow up · owner {$assignee}")
            ->attachment(function ($a) {
                $a->color('#f59e0b')
                  ->title($this->ticket->subject, config('app.frontend_url') . "/tickets/{$this->ticket->id}")
                  ->fields([
                      'Customer' => "{$this->ticket->customer_name} ({$this->ticket->customer_phone})",
                      'Source'   => strtoupper((string) ($this->ticket->source ?? 'web')),
                      'Priority' => strtoupper($this->ticket->priority),
                      'Status'   => strtoupper(str_replace('_', ' ', $this->ticket->status)),
                  ])
                  ->footer('Packrs CRM · inactivity watcher');
            });
    }
}
