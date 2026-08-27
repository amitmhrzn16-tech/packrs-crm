<?php

namespace App\Notifications;

use App\Models\Ticket;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\SlackMessage;
use Illuminate\Notifications\Notification;

/**
 * Pushes a formatted ticket alert to #support-tickets.
 *
 * Requires `laravel/slack-notification-channel` installed and
 * SLACK_WEBHOOK_URL configured under `services.slack.webhook_url`.
 */
class NewTicketSlackNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(public Ticket $ticket) {}

    public function via(object $notifiable): array
    {
        return ['slack'];
    }

    public function toSlack(object $notifiable): SlackMessage
    {
        $priority = strtoupper($this->ticket->priority);
        $color    = match ($this->ticket->priority) {
            'urgent' => '#dc2626',
            'high'   => '#f59e0b',
            'low'    => '#64748b',
            default  => '#6366f1',
        };

        $assigneeLabel = $this->ticket->assignee
            ? "<@{$this->ticket->assignee->slack_member_id}> ({$this->ticket->assignee->name})"
            : '_unassigned_';

        return (new SlackMessage)
            ->from('Packrs CRM', ':package:')
            ->to(config('services.slack.channel', '#support-tickets'))
            ->content("*New ticket* — `{$this->ticket->tracking_code}` · priority *{$priority}*")
            ->attachment(function ($attachment) use ($color, $assigneeLabel) {
                $attachment
                    ->title($this->ticket->subject, config('app.frontend_url') . "/tickets/{$this->ticket->id}")
                    ->color($color)
                    ->fields([
                        'Customer'  => "{$this->ticket->customer_name} ({$this->ticket->customer_phone})",
                        'Channel'   => $this->ticket->channelLabel() ?? '—',
                        'Category'  => $this->ticket->issueCategoryLabel() ?? '—',
                        'Pickup'    => $this->ticket->pickup_address,
                        'Delivery'  => $this->ticket->delivery_address,
                        'Assignee'  => $assigneeLabel,
                        'Status'    => strtoupper(str_replace('_', ' ', $this->ticket->status)),
                    ])
                    ->footer('Packrs CRM')
                    ->timestamp($this->ticket->created_at);
            });
    }
}
