<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AppSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class SettingsController extends Controller
{
    private const ALLOWED_KEYS = [
        'org_name',
        'support_email',
        'slack_webhook',
        'slack_channel',
        'whatsapp_token',
        'whatsapp_from',
        'notify_on_new',
        'notify_on_resolve',
        'notify_on_sla',
    ];

    /** Whoever holds one of these can write as Packrs, so only an admin gets them back. */
    private const SECRET = ['slack_webhook', 'whatsapp_token'];

    public function index(Request $request): JsonResponse
    {
        $values = AppSetting::many();
        // Surface .env fallbacks so the form shows sensible defaults the first time.
        $data = array_merge([
            'slack_webhook' => config('services.slack.webhook_url'),
            'slack_channel' => config('services.slack.channel', '#support-tickets'),
        ], $values);
        $u = $request->user();
        if (!$u?->isAdmin() && !$u?->hasPermission('settings.manage')) {
            $data = array_diff_key($data, array_flip(self::SECRET));
        }

        return response()->json(['data' => $data]);
    }

    public function update(Request $request): JsonResponse
    {
        $this->authorizeAdmin($request);

        $data = $request->validate([
            'org_name'         => ['nullable', 'string', 'max:120'],
            'support_email'    => ['nullable', 'email', 'max:160'],
            'slack_webhook'    => ['nullable', 'url',   'max:255'],
            'slack_channel'    => ['nullable', 'string', 'max:80'],
            'whatsapp_token'   => ['nullable', 'string', 'max:255'],
            'whatsapp_from'    => ['nullable', 'string', 'max:80'],
            'notify_on_new'     => ['nullable', 'boolean'],
            'notify_on_resolve' => ['nullable', 'boolean'],
            'notify_on_sla'     => ['nullable', 'boolean'],
        ]);

        foreach ($data as $key => $value) {
            if (!in_array($key, self::ALLOWED_KEYS, true)) continue;
            AppSetting::set($key, is_bool($value) ? ($value ? '1' : '0') : ($value ?? ''));
        }

        return response()->json(['data' => AppSetting::many()]);
    }

    public function testSlack(Request $request): JsonResponse
    {
        $this->authorizeAdmin($request);

        $url = $request->input('webhook_url')
            ?: AppSetting::get('slack_webhook')
            ?: config('services.slack.webhook_url');

        if (!$url) {
            return response()->json([
                'ok'      => false,
                'message' => 'No Slack webhook URL is configured.',
            ], 422);
        }

        try {
            $r = Http::timeout(10)->post($url, [
                'text' => ":white_check_mark: Test from Packrs CRM — Slack integration is live.\nSent by *{$request->user()?->name}*.",
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'ok'      => false,
                'message' => 'Webhook request failed: ' . $e->getMessage(),
            ], 502);
        }

        if (!$r->successful()) {
            return response()->json([
                'ok'      => false,
                'message' => 'Slack rejected the webhook (HTTP ' . $r->status() . '): ' . trim($r->body()),
            ], 502);
        }

        return response()->json(['ok' => true, 'message' => 'Test message delivered to Slack.']);
    }

    private function authorizeAdmin(Request $request): void
    {
        $u = $request->user();
        abort_unless(
            $u?->isAdmin() || $u?->hasPermission('settings.manage'),
            403,
            'Only admins can change settings.',
        );
    }
}
