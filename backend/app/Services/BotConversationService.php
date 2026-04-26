<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

/**
 * Tiny finite-state machine for the chat-bot ticket flow. State lives in
 * cache for 30 minutes and is keyed by (channel, user_identifier).
 *
 * States:
 *   idle              — nothing in flight
 *   awaiting_subject  — bot asked for a subject pick (1..N)
 *   awaiting_description — bot asked for description
 *
 * Returns reply text for the caller to send back to WhatsApp / Slack.
 */
class BotConversationService
{
    private const TTL_SECONDS = 1800;

    public function __construct(
        private readonly BotTicketService $tickets,
    ) {}

    public function handle(string $channel, string $userId, string $text, array $context = []): array
    {
        $key   = $this->key($channel, $userId);
        $state = Cache::get($key, ['step' => 'idle', 'data' => []]);
        $msg   = trim($text);
        $lower = strtolower($msg);

        if (in_array($lower, ['cancel', 'stop', 'reset'], true)) {
            Cache::forget($key);
            return ['reply' => 'OK, cancelled. Type *ticket* to start again.', 'ticket' => null];
        }

        if ($state['step'] === 'idle') {
            if ($lower === 'ticket' || $lower === 'new ticket' || $lower === '/ticket') {
                $list = $this->renderSubjectMenu();
                Cache::put($key, ['step' => 'awaiting_subject', 'data' => []], self::TTL_SECONDS);
                return ['reply' => "Let's open a ticket. Reply with the number that matches your issue:\n\n{$list}\n\nReply *cancel* anytime to abort.", 'ticket' => null];
            }
            return ['reply' => "Hi! Type *ticket* to open a new ticket.", 'ticket' => null];
        }

        if ($state['step'] === 'awaiting_subject') {
            $subjects = $this->tickets->presetSubjects();
            if (!ctype_digit($msg)) {
                return ['reply' => "Please reply with a number from the list (1-" . count($subjects) . ').', 'ticket' => null];
            }
            $idx = (int) $msg;
            if ($idx < 1 || $idx > count($subjects)) {
                return ['reply' => "That number isn't in the list. Pick 1-" . count($subjects) . '.', 'ticket' => null];
            }
            $picked = $subjects[$idx - 1];
            $state['data']['subject']  = $picked['label'];
            $state['data']['priority'] = $picked['priority'] ?? 'normal';
            $state['step'] = 'awaiting_description';
            Cache::put($key, $state, self::TTL_SECONDS);
            return ['reply' => "Got it — *{$picked['label']}*. Now please describe what happened (one or two sentences).", 'ticket' => null];
        }

        if ($state['step'] === 'awaiting_description') {
            if (Str::length($msg) < 5) {
                return ['reply' => 'Please give a bit more detail (at least 5 characters).', 'ticket' => null];
            }
            $state['data']['description'] = $msg;

            $params = array_merge(
                $context,
                [
                    'subject'     => $state['data']['subject'],
                    'description' => $state['data']['description'],
                    'priority'    => $state['data']['priority'] ?? 'normal',
                    'source'      => $channel,
                ],
            );

            Cache::forget($key);
            $result = $this->tickets->createFromBot($params);
            return ['reply' => $result['message'], 'ticket' => $result['ticket']];
        }

        Cache::forget($key);
        return ['reply' => "Something went wrong — let's start over. Type *ticket* to begin.", 'ticket' => null];
    }

    private function renderSubjectMenu(): string
    {
        $lines = [];
        foreach ($this->tickets->presetSubjects() as $i => $subject) {
            $lines[] = ($i + 1) . '. ' . $subject['label'];
        }
        return implode("\n", $lines);
    }

    private function key(string $channel, string $userId): string
    {
        return "bot:conv:{$channel}:{$userId}";
    }
}
