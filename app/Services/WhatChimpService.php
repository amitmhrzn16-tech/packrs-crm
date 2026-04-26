<?php

namespace App\Services;

use App\Models\Ticket;
use App\Models\User;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * WhatChimp WhatsApp gateway.
 *
 * Endpoint:
 *   GET https://app.whatchimp.com/api/v1/whatsapp/send
 *     ?apiToken=...&phone_number_id=...&phone_number=...&message=...
 *
 * Configure in config/services.php → 'whatchimp':
 *   - base_url         (default https://app.whatchimp.com/api/v1)
 *   - token            apiToken from your WhatChimp dashboard
 *   - phone_number_id  the sender WhatsApp phone-number ID
 *
 * WhatsApp Business policy: free-form text only inside the 24-hour customer
 * service window. Outside it, only pre-approved templates are allowed.
 * Template sending isn't covered by the published endpoint yet — until we
 * have its spec, sendTemplate() falls back to a flattened text message and
 * the API will reject it outside the window with status "0".
 */
class WhatChimpService
{
    private string $baseUrl;
    private string $token;
    private ?string $phoneNumberId;

    public function __construct()
    {
        $this->baseUrl       = rtrim((string) config('services.whatchimp.base_url'), '/');
        $this->token         = (string) config('services.whatchimp.token');
        $this->phoneNumberId = config('services.whatchimp.phone_number_id') ?: null;
    }

    public function sendText(string $to, string $body): bool
    {
        if ($this->baseUrl === '' || $this->token === '') {
            Log::warning('WhatChimp credentials not configured; skipping send.', ['to' => $to]);
            return false;
        }

        $params = [
            'apiToken'     => $this->token,
            'phone_number' => $this->normalisePhone($to),
            'message'      => $body,
        ];
        if ($this->phoneNumberId !== null) {
            $params['phone_number_id'] = $this->phoneNumberId;
        }

        try {
            $response = Http::acceptJson()
                ->timeout(10)
                ->get("{$this->baseUrl}/whatsapp/send", $params);

            $body = $response->json();
            $ok   = $response->successful() && (string) ($body['status'] ?? '') === '1';

            if (!$ok) {
                Log::warning('WhatChimp send failed', [
                    'status'   => $response->status(),
                    'phone'    => $params['phone_number'],
                    'response' => $body ?: $response->body(),
                ]);
                return false;
            }
            return true;
        } catch (\Throwable $e) {
            Log::error('WhatChimp send threw', ['error' => $e->getMessage()]);
            return false;
        }
    }

    /**
     * Best-effort template send: flattens template + variables into a plain
     * message and uses the same /whatsapp/send endpoint. WhatChimp will only
     * deliver this inside the 24-hour customer-service window. Once the
     * provider exposes a dedicated template endpoint, replace this body.
     */
    public function sendTemplate(string $to, string $template, array $variables = [], string $language = 'en'): bool
    {
        $rendered = $this->renderTemplate($template, $variables);
        return $this->sendText($to, $rendered);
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

    private function renderTemplate(string $template, array $variables): string
    {
        $copy = [
            'packrs_ticket_assigned'  => "Hi {0}, your support ticket {1} has been assigned to {2} ({3}). They'll be in touch shortly.",
            'packrs_status_update'    => "Hi {0}, an update on ticket {1}: status is now {2}.",
            'packrs_ticket_resolved'  => "Hi {0}, your ticket {1} has been resolved. Thank you for your patience!",
        ];

        $text = $copy[$template] ?? "[{$template}] " . implode(' | ', array_map('strval', $variables));

        foreach (array_values($variables) as $i => $v) {
            $text = str_replace('{' . $i . '}', (string) $v, $text);
        }
        return $text;
    }

    private function normalisePhone(string $phone): string
    {
        $trimmed = trim($phone);
        $sign    = str_starts_with($trimmed, '+') ? '+' : '';
        return $sign . preg_replace('/\D+/', '', $trimmed);
    }
}
