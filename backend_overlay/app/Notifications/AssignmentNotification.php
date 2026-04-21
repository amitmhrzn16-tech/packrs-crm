<?php

namespace App\Notifications;

use App\Models\Ticket;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class AssignmentNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(public Ticket $ticket) {}

    public function via(object $notifiable): array
    {
        return ['mail', 'database'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("New ticket assigned — {$this->ticket->tracking_code}")
            ->greeting("Hi {$notifiable->name},")
            ->line("You've been assigned ticket **{$this->ticket->tracking_code}**.")
            ->line("**Subject:** {$this->ticket->subject}")
            ->line("**Priority:** " . strtoupper($this->ticket->priority))
            ->line("**Customer:** {$this->ticket->customer_name} ({$this->ticket->customer_phone})")
            ->action('Open ticket', config('app.frontend_url', 'http://localhost:5173') . "/tickets/{$this->ticket->id}")
            ->line('Please acknowledge within 15 minutes.');
    }

    public function toArray(object $notifiable): array
    {
        return [
            'ticket_id'     => $this->ticket->id,
            'tracking_code' => $this->ticket->tracking_code,
            'subject'       => $this->ticket->subject,
            'priority'      => $this->ticket->priority,
        ];
    }
}
