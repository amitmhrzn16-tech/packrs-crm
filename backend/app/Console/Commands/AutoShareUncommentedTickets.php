<?php

namespace App\Console\Commands;

use App\Models\ChatChannel;
use App\Models\ChatMessage;
use App\Models\Ticket;
use App\Models\TicketLog;
use App\Models\User;
use App\Services\NotifyService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class AutoShareUncommentedTickets extends Command
{
    protected $signature   = 'tickets:auto-share-uncommented
        {--minutes= : Comment-grace window before auto-sharing (defaults to config tickets.auto_share_minutes)}';
    protected $description = 'Post a ticket into the team general channel when no comment has been added within the grace window.';

    public function handle(NotifyService $notify): int
    {
        $threshold = (int) ($this->option('minutes') ?? config('tickets.auto_share_minutes', 1));
        $cutoff    = now()->subMinutes($threshold);

        $generalChannel = ChatChannel::where('type', 'general')->first()
            ?? ChatChannel::where('slug', 'general')->first();

        if (!$generalChannel) {
            $this->warn('No general team channel exists yet — cannot auto-share.');
            return self::SUCCESS;
        }

        $candidates = Ticket::query()
            ->whereNotIn('status', ['resolved', 'cancelled'])
            ->whereNull('team_shared_at')
            ->where('created_at', '<=', $cutoff)
            ->get();

        $shared = 0;

        foreach ($candidates as $ticket) {
            $hasComment = TicketLog::query()
                ->where('ticket_id', $ticket->id)
                ->where('event', 'comment')
                ->exists();

            if ($hasComment) {
                $ticket->update(['team_shared_at' => now()]);
                continue;
            }

            $author = $this->pickAuthor($ticket);
            if (!$author) {
                $this->warn("No active user available to author the share message for {$ticket->tracking_code}; skipping.");
                continue;
            }

            DB::transaction(function () use ($ticket, $generalChannel, $author, $threshold) {
                if (!$generalChannel->members()->where('user_id', $author->id)->exists()) {
                    $generalChannel->members()->attach($author->id);
                }

                $assigneeLine = $ticket->assigned_to
                    ? "Assigned to {$ticket->assignee?->name}."
                    : 'Currently unassigned.';

                $body = "🔔 *Auto-share* — `{$ticket->tracking_code}` has had no comments for {$threshold} min.\n"
                      . "*{$ticket->subject}* · priority " . strtoupper($ticket->priority) . "\n"
                      . $assigneeLine
                      . ($ticket->description ? "\n\n> " . str_replace("\n", "\n> ", \Illuminate\Support\Str::limit($ticket->description, 280)) : '');

                ChatMessage::create([
                    'channel_id' => $generalChannel->id,
                    'user_id'    => $author->id,
                    'body'       => $body,
                    'ticket_id'  => $ticket->id,
                    'mentions'   => [],
                ]);

                $ticket->update(['team_shared_at' => now()]);
            });

            // Notify channel members about the new chat message so the bell + unread count update.
            $memberIds = $generalChannel->members()->pluck('users.id')->reject(fn ($id) => $id === $author->id)->all();
            if (!empty($memberIds)) {
                $notify->notify(
                    recipients: $memberIds,
                    type:   'chat.message',
                    title:  "Auto-shared ticket {$ticket->tracking_code}",
                    body:   $ticket->subject,
                    url:    "/chat?channel={$generalChannel->id}&ticket={$ticket->id}",
                    targetType: 'ticket',
                    targetId:   $ticket->id,
                    actor:  $author,
                );
            }

            $shared++;
            $this->info("Shared {$ticket->tracking_code} into #{$generalChannel->slug} (no comment after {$threshold} min).");
        }

        $this->info("Checked {$candidates->count()} candidates, shared {$shared}.");
        return self::SUCCESS;
    }

    /**
     * Pick the author for the auto-share message. Order of preference:
     *   1. Current assignee (most relevant — this is "the agent flagging that the
     *      ticket needs attention")
     *   2. Ticket creator (the human who opened it, if any)
     *   3. First active manager
     *   4. First active admin
     */
    private function pickAuthor(Ticket $ticket): ?User
    {
        if ($ticket->assigned_to) {
            $u = User::find($ticket->assigned_to);
            if ($u && $u->is_active) return $u;
        }
        if ($ticket->created_by) {
            $u = User::find($ticket->created_by);
            if ($u && $u->is_active) return $u;
        }
        return User::query()
            ->where('is_active', true)
            ->whereIn('role', ['manager', 'admin'])
            ->orderByRaw("CASE role WHEN 'manager' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END")
            ->first();
    }
}
