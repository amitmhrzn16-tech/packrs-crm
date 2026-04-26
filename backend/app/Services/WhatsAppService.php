<?php

namespace App\Services;

use App\Models\Ticket;
use App\Models\User;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Thin wrapper around the WhatsApp Business Cloud API template endpoint.
 * Configure credentials in config/services.php → 'whatsapp'.
 */
class WhatsAppService
{
    private string $endpoint;
    private string $token;
    private string $from;

    public function __construct()
    {
        $this->endpoint = (string) config('services.whatsapp.endpoint'); // e.g. https://graph.facebook.com/v19.0/{phone_id}/messages
        $this->token    = (string) config('services.whatsapp.token');   // Bearer token
        $this->from     = (string) config('services.whatsapp.from');    // sender phone id
    }

    public function sendAssignmentUpdate(Ticket $ticket, User $assignee): bool
    {
        return $this->sendTemplate(
            to:       $ticket->customer_phone,
            template: 'packrs_ticket_assigned',
            variables: [
                $ticket->customer_name,
                $ticket->tracking_code,
                $assignee->name,
                $assignee->phone ?? 'our support team',
            ],
        );
    }

    public function sendStatusUpdate(Ticket $ticket): bool
    {
        return $this->sendTemplate(
            to:       $ticket->customer_phone,
            template: 'packrs_status_update',
            variables: [
                $ticket->customer_name,
                $ticket->tracking_code,
                str_replace('_', ' ', $ticket->status),
            ],
        );
    }

    public function sendResolutionConfirmation(Ticket $ticket): bool
    {
        return $this->sendTemplate(
            to:       $ticket->customer_phone,
            template: 'packrs_ticket_resolved',
            variables: [
                $ticket->customer_name,
                $ticket->tracking_code,
            ],
        );
    }

    /**
     * Send a free-form text message (used by the chat-bot replies).
     */
    public function sendText(string $to, string $body): bool
    {
        if (!$this->endpoint || !$this->token) {
            Log::warning('WhatsApp credentials not configured; skipping sendText.', ['to' => $to]);
            return false;
        }

        try {
            $response = Http::withToken($this->token)
                ->acceptJson()
                ->timeout(10)
                ->post($this->endpoint, [
                    'messaging_product' => 'whatsapp',
                    'to'                => $to,
                    'type'              => 'text',
                    'text'              => ['body' => $body],
                ]);

            if ($response->failed()) {
                Log::error('WhatsApp sendText failed', [
                    'status' => $response->status(),
                    'body'   => $response->body(),
                ]);
                return false;
            }

            return true;
        } catch (\Throwable $e) {
            Log::error('WhatsApp sendText threw', ['error' => $e->getMessage()]);
            return false;
        }
    }

    private function sendTemplate(string $to, string $template, array $variables): bool
    {
        if (!$this->endpoint || !$this->token) {
            Log::warning('WhatsApp credentials not configured; skipping send.', [
                'template' => $template, 'to' => $to,
            ]);
            return false;
        }

        try {
            $response = Http::withToken($this->token)
                ->acceptJson()
                ->timeout(10)
                ->post($this->endpoint, [
                    'messaging_product' => 'whatsapp',
                    'to'                => $to,
                    'type'              => 'template',
                    'template'          => [
                        'name'       => $template,
                        'language'   => ['code' => 'en'],
                        'components' => [[
                            'type'       => 'body',
                            'parameters' => array_map(
                                fn ($v) => ['type' => 'text', 'text' => (string) $v],
                                $variables,
                            ),
                        ]],
                    ],
                ]);

            if ($response->failed()) {
                Log::error('WhatsApp send failed', [
                    'status' => $response->status(),
                    'body'   => $response->body(),
                ]);
                return false;
            }

            return true;
        } catch (\Throwable $e) {
            Log::error('WhatsApp send threw', ['error' => $e->getMessage()]);
            return false;
        }
    }
}
