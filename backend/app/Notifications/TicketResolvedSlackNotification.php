<?php

namespace App\Notifications;

use App\Models\Ticket;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\SlackMessage;
use Illuminate\Notifications\Notification;

class TicketResolvedSlackNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(public Ticket $ticket) {}

    public function via(object $notifiable): array
    {
        return ['slack'];
    }

    public function toSlack(object $notifiable): SlackMessage
    {
        $mins  = $this->ticket->resolutionMinutes();
        $human = $this->humanize($mins);
        $cause = $this->ticket->root_cause ? str_replace('_', ' ', $this->ticket->root_cause) : 'unspecified';
        $by    = $this->ticket->assignee?->name ?? 'system';

        return (new SlackMessage)
            ->from('Packrs CRM', ':white_check_mark:')
            ->to(config('services.slack.channel', '#support-tickets'))
            ->content("*Ticket resolved* — `{$this->ticket->tracking_code}` · closed by *{$by}*")
            ->attachment(function ($a) use ($human, $cause) {
                $a->color('#10b981')
                  ->title($this->ticket->subject, config('app.frontend_url') . "/tickets/{$this->ticket->id}")
                  ->fields([
                      'Resolution time' => $human,
                      'Root cause'      => ucfirst($cause),
                      'Customer'        => "{$this->ticket->customer_name} ({$this->ticket->customer_phone})",
                  ])
                  ->footer('Packrs CRM');
            });
    }

    private function humanize(?int $minutes): string
    {
        if (!$minutes) return '—';
        if ($minutes < 60) return "{$minutes}m";
        $h = intdiv($minutes, 60); $m = $minutes % 60;
        return $h < 24 ? "{$h}h {$m}m" : intdiv($h, 24) . 'd';
    }
}
