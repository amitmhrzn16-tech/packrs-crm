<?php

namespace App\Console\Commands;

use App\Models\Ticket;
use App\Models\TicketLog;
use App\Notifications\TicketInactivitySlackNotification;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Notification;

class CheckTicketInactivity extends Command
{
    protected $signature   = 'tickets:check-inactivity {--minutes= : Inactivity threshold (defaults to config tickets.inactivity_minutes)}';
    protected $description = 'Alert Slack when an open ticket has had no log activity for the inactivity window.';

    public function handle(): int
    {
        $threshold = (int) ($this->option('minutes') ?? config('tickets.inactivity_minutes', 5));
        $cutoff    = now()->subMinutes($threshold);

        $candidates = Ticket::query()
            ->whereNotIn('status', ['resolved', 'cancelled'])
            ->whereNull('inactivity_alerted_at')
            ->where('created_at', '<=', $cutoff)
            ->get();

        $webhook = config('services.slack.webhook_url');
        $alerted = 0;

        foreach ($candidates as $ticket) {
            // Was there any user-driven log (anything other than the initial 'created') after cutoff?
            $hasActivity = TicketLog::query()
                ->where('ticket_id', $ticket->id)
                ->where('event', '!=', 'created')
                ->where('created_at', '>', $cutoff)
                ->exists();

            if ($hasActivity) {
                continue;
            }

            // Treat the assignment log fired immediately at creation as part of intake — only count
            // human follow-ups. If no comment/status/priority/reassignment AT ALL exists since the
            // ticket was created, we alert.
            $followUps = TicketLog::query()
                ->where('ticket_id', $ticket->id)
                ->whereIn('event', ['comment', 'status_changed', 'priority_changed', 'reopened'])
                ->exists();
            $reassigned = TicketLog::query()
                ->where('ticket_id', $ticket->id)
                ->where('event', 'assigned')
                ->where('created_at', '>', $ticket->created_at->copy()->addSeconds(30))
                ->exists();

            if ($followUps || $reassigned) {
                $ticket->update(['inactivity_alerted_at' => now()]);
                continue;
            }

            if ($webhook) {
                try {
                    Notification::route('slack', $webhook)
                        ->notify(new TicketInactivitySlackNotification($ticket, $threshold));
                } catch (\Throwable $e) {
                    $this->warn("Slack send failed for {$ticket->tracking_code}: {$e->getMessage()}");
                    continue;
                }
            } else {
                $this->warn('SLACK_WEBHOOK_URL not configured; logging only.');
            }

            $ticket->update(['inactivity_alerted_at' => now()]);
            $alerted++;
            $this->info("Alerted: {$ticket->tracking_code} (no activity {$threshold}m after creation)");
        }

        $this->info("Checked {$candidates->count()} candidates, alerted {$alerted}.");
        return self::SUCCESS;
    }
}
