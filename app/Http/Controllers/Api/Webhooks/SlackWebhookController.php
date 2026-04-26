<?php

namespace App\Http\Controllers\Api\Webhooks;

use App\Http\Controllers\Controller;
use App\Services\BotConversationService;
use App\Services\BotTicketService;
use App\Services\SlackOutboundService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SlackWebhookController extends Controller
{
    public function __construct(
        private readonly BotConversationService $conversation,
        private readonly BotTicketService $tickets,
        private readonly SlackOutboundService $slack,
    ) {}

    /**
     * Handler for the `/ticket` slash command. Slack posts form-encoded
     * fields (user_id, user_name, channel_id, text, response_url).
     */
    public function command(Request $request): JsonResponse
    {
        $userId   = (string) $request->input('user_id', '');
        $userName = (string) $request->input('user_name', '');
        $text     = (string) $request->input('text', 'ticket');

        if ($userId === '') {
            return response()->json(['response_type' => 'ephemeral', 'text' => 'Missing Slack user id.']);
        }

        try {
            $vendor = $this->tickets->findClientByUsername($userName);
            $context = [
                'customer_phone'   => $vendor?->phone ?? 'slack:' . $userId,
                'customer_name'    => $vendor?->name ?: ($userName !== '' ? $userName : 'Slack user'),
                'customer_email'   => $vendor?->email,
                'delivery_address' => $vendor?->address ?? '(provided over Slack)',
                'vendor_id'        => $vendor?->id,
            ];

            $payload = trim($text) !== '' ? trim($text) : 'ticket';
            $result  = $this->conversation->handle('slack', $userId, $payload, $context);

            return response()->json([
                'response_type' => 'ephemeral',
                'text'          => $result['reply'],
            ]);
        } catch (\Throwable $e) {
            \Log::error('Slack /ticket command failed', [
                'user_id' => $userId, 'text' => $text,
                'error'   => $e->getMessage(),
                'trace'   => $e->getTraceAsString(),
            ]);
            return response()->json([
                'response_type' => 'ephemeral',
                'text'          => "⚠️ Couldn't process that request: {$e->getMessage()}. Please try again or contact ops.",
            ]);
        }
    }

    /**
     * Slack Events API — used for follow-up DM messages once the slash
     * command kicked off the flow. Also handles the URL verification
     * challenge Slack sends when configuring the events subscription.
     */
    /**
     * Slack Events API webhook. Handles three flows:
     *  - url_verification challenge (during app setup)
     *  - app_mention                 (@bot in any channel)  → always reply
     *  - message in IM (DM with bot) → always drive the conversation
     *  - message in channel          → only drive the conversation if the
     *                                  text matches a configured trigger word
     *                                  (default: "ticket"/"new ticket"/"help")
     */
    public function events(Request $request): JsonResponse
    {
        \Log::info('Slack event received', [
            'envelope_type' => $request->input('type'),
            'event_type'    => $request->input('event.type'),
            'channel_type'  => $request->input('event.channel_type'),
            'subtype'       => $request->input('event.subtype'),
            'text'          => $request->input('event.text'),
            'user'          => $request->input('event.user'),
            'channel'       => $request->input('event.channel'),
            'bot_id'        => $request->input('event.bot_id'),
        ]);

        if ($request->input('type') === 'url_verification') {
            return response()->json(['challenge' => $request->input('challenge')]);
        }

        $event = $request->input('event', []);
        $type  = $event['type'] ?? null;

        // Ignore our own bot's messages and edits/deletes.
        if (!empty($event['bot_id']) || ($event['subtype'] ?? null) === 'bot_message') {
            return response()->json(['ok' => true]);
        }
        if (in_array($event['subtype'] ?? null, ['message_changed', 'message_deleted'], true)) {
            return response()->json(['ok' => true]);
        }

        $userId    = (string) ($event['user'] ?? '');
        $rawText   = (string) ($event['text'] ?? '');
        $channelId = (string) ($event['channel'] ?? '');
        $channelType = (string) ($event['channel_type'] ?? '');  // 'im','channel','group','mpim'

        if ($userId === '' || $rawText === '' || $channelId === '') {
            return response()->json(['ok' => true]);
        }

        // Strip a leading "@bot" mention so the FSM sees a clean trigger word.
        $stripped = $this->stripBotMention($rawText);

        $shouldRespond = match ($type) {
            'app_mention'                       => true,
            'message' => match ($channelType) {
                'im'                            => true,
                'channel', 'group', 'mpim'      => $this->matchesTrigger($stripped) || $this->isMidConversation($userId),
                default                         => false,
            },
            default => false,
        };

        if (!$shouldRespond) {
            return response()->json(['ok' => true]);
        }

        // When the bot is @-mentioned with non-trigger chatter (e.g. "@bot help me"),
        // the user clearly wants engagement — open the menu instead of replying with
        // a generic "type ticket" hint.
        $payload = $stripped;
        if ($type === 'app_mention' && !$this->matchesTrigger($stripped) && !$this->isMidConversation($userId)) {
            $payload = 'ticket';
        }

        try {
            $vendor = $this->tickets->findClientByUsername($userId);
            $context = [
                'customer_phone'   => $vendor?->phone ?? 'slack:' . $userId,
                'customer_name'    => $vendor?->name ?: 'Slack user',
                'customer_email'   => $vendor?->email,
                'delivery_address' => $vendor?->address ?? '(provided over Slack)',
                'vendor_id'        => $vendor?->id,
            ];

            $result = $this->conversation->handle('slack', $userId, $payload, $context);
            $this->slack->postChannel($channelId, $result['reply']);
        } catch (\Throwable $e) {
            \Log::error('Slack events handler failed', [
                'user_id' => $userId, 'text' => $rawText, 'channel' => $channelId,
                'error'   => $e->getMessage(),
            ]);
            $this->slack->postChannel($channelId, "⚠️ Sorry, the ticket bot hit an error: {$e->getMessage()}");
        }

        return response()->json(['ok' => true]);
    }

    private function stripBotMention(string $text): string
    {
        // Remove any leading <@U...> mention(s) Slack injects when @-mentioning the bot.
        $stripped = preg_replace('/^\s*(?:<@[A-Z0-9]+>\s*)+/', '', $text) ?? $text;
        return trim($stripped);
    }

    private function matchesTrigger(string $text): bool
    {
        $needle   = mb_strtolower(trim($text));
        $triggers = (array) config('services.slack.trigger_words', ['ticket', 'new ticket', '/ticket', 'help']);

        foreach ($triggers as $t) {
            if ($needle === mb_strtolower((string) $t)) return true;
        }
        return false;
    }

    private function isMidConversation(string $userId): bool
    {
        return \Illuminate\Support\Facades\Cache::has("bot:conv:slack:{$userId}");
    }
}
