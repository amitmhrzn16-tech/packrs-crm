<?php

namespace App\Console\Commands;

use App\Models\Ticket;
use App\Notifications\SlaBreachSlackNotification;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Notification;

class CheckSlaBreaches extends Command
{
    protected $signature   = 'tickets:check-sla {--minutes=30 : SLA threshold in minutes}';
    protected $description = 'Alert Slack for any tickets still unresolved past the SLA threshold.';

    public function handle(): int
    {
        $threshold = (int) $this->option('minutes');
        $cutoff    = now()->subMinutes($threshold);

        $tickets = Ticket::query()
            ->whereNotIn('status', ['resolved', 'cancelled'])
            ->whereNull('sla_alerted_at')
            ->where('created_at', '<=', $cutoff)
            ->get();

        $webhook = config('services.slack.webhook_url');
        $alerted = 0;

        foreach ($tickets as $ticket) {
            if ($webhook) {
                try {
                    Notification::route('slack', $webhook)
                        ->notify(new SlaBreachSlackNotification($ticket));
                } catch (\Throwable $e) {
                    $this->warn("Slack send failed for {$ticket->tracking_code}: {$e->getMessage()}");
                    continue;
                }
            } else {
                $this->warn('SLACK_WEBHOOK_URL not configured; logging only.');
            }

            $ticket->update(['sla_alerted_at' => now()]);
            $alerted++;
            $this->info("Alerted: {$ticket->tracking_code} ({$ticket->created_at->diffForHumans()})");
        }

        $this->info("Checked {$tickets->count()} breach candidates, alerted {$alerted}.");
        return self::SUCCESS;
    }
}
