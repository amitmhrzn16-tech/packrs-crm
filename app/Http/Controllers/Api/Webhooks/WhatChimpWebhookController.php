<?php

namespace App\Http\Controllers\Api\Webhooks;

use App\Http\Controllers\Controller;
use App\Services\Automation\DirectMessages;
use App\Services\BotConversationService;
use App\Services\BotTicketService;
use App\Services\WhatChimpService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class WhatChimpWebhookController extends Controller
{
    public function __construct(
        private readonly BotConversationService $conversation,
        private readonly BotTicketService $tickets,
        private readonly WhatChimpService $whatchimp,
        private readonly DirectMessages $direct,
    ) {}

    /**
     * Some providers verify by echoing a challenge param. WhatChimp typically
     * just POSTs incoming events, but we keep this for parity if needed.
     */
    public function verify(Request $request)
    {
        $challenge = $request->query('challenge');
        return $challenge !== null ? response((string) $challenge, 200) : response('ok', 200);
    }

    /**
     * Inbound message webhook from WhatChimp. The exact payload shape varies
     * with bot/campaign config; we accept several common envelopes.
     */
    public function receive(Request $request): JsonResponse
    {
        Log::info('WhatChimp inbound payload', [
            'headers' => $request->headers->all(),
            'body'    => $request->all(),
            'query'   => $request->query(),
        ]);

        if (!$this->verifySecret($request)) {
            return response()->json(['error' => 'invalid signature'], 401);
        }

        $payload = $request->all();
        $events  = $this->extractEvents($payload);

        foreach ($events as $event) {
            $from = $this->extractFrom($event);
            $text = $this->extractText($event);
            $name = $this->extractName($event);

            if ($from === '' || $text === '') continue;

            $vendor  = $this->tickets->findClientByPhone($from);
            $context = [
                'customer_phone'   => $from,
                'customer_name'    => $vendor?->name ?: ($name ?: 'WhatsApp customer'),
                'customer_email'   => $vendor?->email,
                'delivery_address' => $vendor?->address ?? '(provided over WhatsApp)',
                'vendor_id'        => $vendor?->id,
            ];

            try {
                if ($this->direct->heard($from, $text, $vendor)) {
                    continue;
                }
                $result = $this->conversation->handle('whatsapp', $from, $text, $context);
                $this->whatchimp->sendText($from, $result['reply']);
            } catch (\Throwable $e) {
                Log::error('WhatChimp webhook handler failed', [
                    'from'  => $from,
                    'text'  => $text,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        return response()->json(['ok' => true]);
    }

    private function verifySecret(Request $request): bool
    {
        $secret = (string) config('services.whatchimp.webhook_secret');
        if ($secret === '') return true; // unset → accept (dev convenience)

        // WhatChimp can sign requests via header or shared-secret query param.
        $headerToken = (string) $request->header('X-WhatChimp-Signature', $request->header('X-Webhook-Token', ''));
        $queryToken  = (string) $request->query('token', '');

        return hash_equals($secret, $headerToken) || hash_equals($secret, $queryToken);
    }

    /**
     * Normalises WhatChimp's varying envelopes to a flat list of events.
     */
    private function extractEvents(array $payload): array
    {
        if (isset($payload['events']) && is_array($payload['events']))     return $payload['events'];
        if (isset($payload['messages']) && is_array($payload['messages'])) return $payload['messages'];
        if (isset($payload['data']) && is_array($payload['data']))         return [$payload['data']];
        return [$payload];
    }

    private function extractFrom(array $event): string
    {
        return (string) (
            data_get($event, 'from')
            ?? data_get($event, 'phone')
            ?? data_get($event, 'subscriber.phone')
            ?? data_get($event, 'sender.phone')
            ?? data_get($event, 'contact.phone')
            ?? ''
        );
    }

    private function extractText(array $event): string
    {
        return (string) (
            data_get($event, 'text')
            ?? data_get($event, 'message')
            ?? data_get($event, 'message.text')
            ?? data_get($event, 'text.body')
            ?? data_get($event, 'body')
            ?? ''
        );
    }

    private function extractName(array $event): string
    {
        return (string) (
            data_get($event, 'subscriber.name')
            ?? data_get($event, 'sender.name')
            ?? data_get($event, 'contact.name')
            ?? data_get($event, 'name')
            ?? ''
        );
    }
}
