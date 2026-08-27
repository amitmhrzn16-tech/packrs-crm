<?php

namespace App\Services;

use App\Models\Ticket;
use App\Models\TicketLog;
use App\Models\User;
use App\Models\Vendor;
use Illuminate\Support\Facades\DB;

/**
 * Creates a ticket from a chat-bot conversation (WhatsApp / Slack) and
 * delegates auto-assignment to TicketAssignmentService. Returns the
 * confirmation string that should be relayed back to the chat user.
 */
class BotTicketService
{
    public function __construct(
        private readonly TicketAssignmentService $assignments,
    ) {}

    /**
     * Match a vendor (client) by phone — falls back to last 10 digits to
     * absorb formatting differences (whatsapp typically gives "9779812345678",
     * we may have "+977-98-1234-5678" stored).
     */
    public function findClientByPhone(?string $phone): ?Vendor
    {
        if (!$phone) return null;
        $digits = preg_replace('/\D+/', '', $phone);
        if (!$digits) return null;

        $exact = Vendor::query()
            ->where('phone', $phone)
            ->orWhere('phone', '+' . $digits)
            ->orWhere('phone', $digits)
            ->first();
        if ($exact) return $exact;

        $tail = substr($digits, -10);
        if (strlen($tail) < 7) return null;

        return Vendor::query()
            ->whereRaw("REPLACE(REPLACE(REPLACE(REPLACE(phone, '+', ''), '-', ''), ' ', ''), '(', '') LIKE ?", ['%' . $tail])
            ->first();
    }

    /**
     * Match a vendor by Slack username/display-name. Matches name or full_name
     * case-insensitively; underscores in Slack handles map to spaces.
     */
    public function findClientByUsername(?string $username): ?Vendor
    {
        if (!$username) return null;
        $normalized = trim(str_replace(['_', '.'], ' ', $username));
        if ($normalized === '') return null;

        return Vendor::query()
            ->whereRaw('LOWER(name) = ?', [strtolower($normalized)])
            ->orWhereRaw('LOWER(full_name) = ?', [strtolower($normalized)])
            ->orWhereRaw('LOWER(name) LIKE ?', [strtolower($normalized) . '%'])
            ->first();
    }

    /**
     * Bot tickets are raised by whoever is on the other end of the chat: the
     * linked vendor/client when we recognised one, a plain customer otherwise.
     */
    private function contactTypeFor(?int $vendorId): string
    {
        if (!$vendorId) {
            return 'customer';
        }

        return Vendor::find($vendorId)?->type === 'client' ? 'client' : 'vendor';
    }

    public function presetSubjects(): array
    {
        return config('tickets.preset_subjects', []);
    }

    /**
     * Create a ticket from a bot conversation and run least-loaded
     * auto-assignment. Returns ['ticket' => Ticket, 'message' => string].
     *
     * $params keys:
     *   - source           : 'whatsapp' | 'slack'
     *   - subject          : string
     *   - description      : string
     *   - priority         : ?string (defaults to 'normal')
     *   - customer_name    : string
     *   - customer_phone   : string
     *   - customer_email   : ?string
     *   - delivery_address : ?string  (we accept "" — bots rarely have this)
     *   - vendor_id        : ?int
     *   - contact_type     : ?string (defaults from the linked vendor, else 'customer')
     *   - issue_category   : ?string
     */
    public function createFromBot(array $params): array
    {
        $ticket = DB::transaction(function () use ($params) {
            $ticket = Ticket::create([
                'tracking_code'    => Ticket::generateTrackingCode(),
                'source'           => $params['source'] ?? 'web',
                'customer_name'    => $params['customer_name'] ?? 'Unknown',
                'customer_phone'   => $params['customer_phone'] ?? '',
                'customer_email'   => $params['customer_email'] ?? null,
                'pickup_address'   => $params['pickup_address'] ?? null,
                'delivery_address' => $params['delivery_address'] ?? '(not provided via bot)',
                'subject'          => $params['subject'],
                'description'      => $params['description'] ?? null,
                'priority'         => $params['priority'] ?? 'normal',
                'vendor_id'        => $params['vendor_id'] ?? null,
                'contact_type'     => $params['contact_type'] ?? $this->contactTypeFor($params['vendor_id'] ?? null),
                'issue_category'   => $params['issue_category'] ?? null,
                'status'           => 'created',
            ]);

            TicketLog::create([
                'ticket_id'  => $ticket->id,
                'actor_type' => null,
                'actor_id'   => null,
                'event'      => 'created',
                'to_value'   => 'created',
                'comment'    => 'Created via ' . ($params['source'] ?? 'bot'),
                'meta'       => ['source' => $params['source'] ?? null],
            ]);

            return $this->assignments->assign($ticket, null, null);
        });

        $assignee = $ticket->assignee;
        $minutes  = (int) config('tickets.first_update_minutes', 15);

        $message = $assignee
            ? "Your ticket *{$ticket->tracking_code}* has been created and assigned to *{$assignee->name}*. We'll give you an update within {$minutes} minutes."
            : "Your ticket *{$ticket->tracking_code}* has been created. An agent will be assigned shortly — we'll give you an update within {$minutes} minutes.";

        return ['ticket' => $ticket, 'message' => $message];
    }
}
