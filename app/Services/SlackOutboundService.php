<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Posts plain-text messages to Slack via either the bot token (chat.postMessage)
 * or the incoming webhook. Used for bot replies and inactivity alerts.
 */
class SlackOutboundService
{
    public function postChannel(string $channel, string $text): bool
    {
        $token = (string) config('services.slack.notifications.bot_user_oauth_token');

        if ($token) {
            try {
                $response = Http::withToken($token)
                    ->asJson()
                    ->timeout(10)
                    ->post('https://slack.com/api/chat.postMessage', [
                        'channel' => $channel,
                        'text'    => $text,
                    ]);

                if ($response->failed() || !($response->json('ok') ?? false)) {
                    Log::warning('Slack chat.postMessage failed', ['body' => $response->body()]);
                    return false;
                }
                return true;
            } catch (\Throwable $e) {
                Log::warning('Slack chat.postMessage threw', ['error' => $e->getMessage()]);
                return false;
            }
        }

        $webhook = (string) config('services.slack.webhook_url');
        if (!$webhook) {
            Log::info('Slack credentials not configured; skipping postChannel.', ['channel' => $channel]);
            return false;
        }

        try {
            $response = Http::asJson()
                ->timeout(10)
                ->post($webhook, ['channel' => $channel, 'text' => $text]);
            return !$response->failed();
        } catch (\Throwable $e) {
            Log::warning('Slack webhook threw', ['error' => $e->getMessage()]);
            return false;
        }
    }

    /**
     * Reply to a Slack interaction using its response_url. This is the
     * preferred path for slash commands so the user only sees the reply.
     */
    public function postResponseUrl(string $url, string $text, bool $ephemeral = true): bool
    {
        try {
            $response = Http::asJson()
                ->timeout(10)
                ->post($url, [
                    'response_type' => $ephemeral ? 'ephemeral' : 'in_channel',
                    'text'          => $text,
                ]);
            return !$response->failed();
        } catch (\Throwable $e) {
            Log::warning('Slack response_url threw', ['error' => $e->getMessage()]);
            return false;
        }
    }
}
