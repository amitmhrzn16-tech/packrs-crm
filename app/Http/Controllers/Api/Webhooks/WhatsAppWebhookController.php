<?php

namespace App\Http\Controllers\Api\Webhooks;

use App\Http\Controllers\Controller;
use App\Services\Automation\DirectMessages;
use App\Services\BotConversationService;
use App\Services\BotTicketService;
use App\Services\WhatsAppService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WhatsAppWebhookController extends Controller
{
    public function __construct(
        private readonly BotConversationService $conversation,
        private readonly BotTicketService $tickets,
        private readonly WhatsAppService $whatsapp,
        private readonly DirectMessages $direct,
    ) {}

    /**
     * GET handshake — Meta verifies a webhook by echoing hub.challenge.
     */
    public function verify(Request $request)
    {
        $expected = (string) config('services.whatsapp.verify_token', env('WHATSAPP_VERIFY_TOKEN', ''));
        $mode     = $request->query('hub_mode');
        $token    = $request->query('hub_verify_token');
        $challenge = $request->query('hub_challenge');

        if ($mode === 'subscribe' && $expected !== '' && hash_equals($expected, (string) $token)) {
            return response($challenge, 200);
        }
        return response('forbidden', 403);
    }

    /**
     * Inbound message webhook. Cloud API posts a list of messages; we only
     * react to text messages from individual customers.
     */
    public function receive(Request $request): JsonResponse
    {
        $messages = data_get($request->all(), 'entry.0.changes.0.value.messages', []);
        $contacts = data_get($request->all(), 'entry.0.changes.0.value.contacts', []);

        foreach ($messages as $i => $message) {
            if (($message['type'] ?? null) !== 'text') continue;

            $from = (string) ($message['from'] ?? '');
            $text = (string) data_get($message, 'text.body', '');
            if ($from === '' || $text === '') continue;

            $contactName = (string) data_get($contacts, $i . '.profile.name', '');
            $vendor      = $this->tickets->findClientByPhone($from);

            $context = [
                'customer_phone'   => $from,
                'customer_name'    => $vendor?->name ?: ($contactName ?: 'WhatsApp customer'),
                'customer_email'   => $vendor?->email,
                'delivery_address' => $vendor?->address ?? '(provided over WhatsApp)',
                'vendor_id'        => $vendor?->id,
            ];

            if ($this->direct->heard($from, $text, $vendor)) {
                continue;
            }

            $result = $this->conversation->handle('whatsapp', $from, $text, $context);
            $this->whatsapp->sendText($from, $result['reply']);
        }

        return response()->json(['ok' => true]);
    }
}
