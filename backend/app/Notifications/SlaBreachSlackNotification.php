<?php

namespace App\Notifications;

use App\Models\Ticket;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\SlackMessage;
use Illuminate\Notifications\Notification;

class SlaBreachSlackNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(public Ticket $ticket) {}

    public function via(object $notifiable): array
    {
        return ['slack'];
    }

    public function toSlack(object $notifiable): SlackMessage
    {
        $minutes = (int) $this->ticket->created_at->diffInMinutes(now());
        $assignee = $this->ticket->assignee?->slack_member_id
            ? "<@{$this->ticket->assignee->slack_member_id}>"
            : ($this->ticket->assignee?->name ?? '_unassigned_');

        return (new SlackMessage)
            ->from('Packrs CRM', ':rotating_light:')
            ->to(config('services.slack.channel', '#support-tickets'))
            ->content("*SLA breach* — `{$this->ticket->tracking_code}` is *{$minutes}m old* and still open · owner {$assignee}")
            ->attachment(function ($a) {
                $a->color('#dc2626')
                  ->title($this->ticket->subject, config('app.frontend_url') . "/tickets/{$this->ticket->id}")
                  ->fields([
                      'Status'   => strtoupper(str_replace('_', ' ', $this->ticket->status)),
                      'Priority' => strtoupper($this->ticket->priority),
                      'Customer' => "{$this->ticket->customer_name} ({$this->ticket->customer_phone})",
                  ])
                  ->footer('Packrs CRM · breach > 30 min');
            });
    }
}
