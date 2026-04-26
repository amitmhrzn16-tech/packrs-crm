<?php

namespace Tests\Feature;

use App\Models\Ticket;
use App\Models\User;
use App\Models\Vendor;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class WhatsAppBotFlowTest extends TestCase
{
    use RefreshDatabase;

    public function test_full_flow_creates_ticket_and_replies_with_assignee(): void
    {
        Http::fake(['*' => Http::response(['ok' => true], 200)]);
        config(['services.whatsapp.endpoint' => 'https://graph.test/v19.0/123/messages']);
        config(['services.whatsapp.token' => 'test-token']);

        $agent = User::create([
            'name'       => 'Riya Agent',
            'email'      => 'riya@example.com',
            'password'   => bcrypt('x'),
            'role'       => 'agent',
            'is_active'  => true,
        ]);

        Vendor::create([
            'type'      => 'client',
            'name'      => 'Acme Couriers',
            'full_name' => 'Acme Couriers Pvt Ltd',
            'phone'     => '+977-98-1234-5678',
            'email'     => 'ops@acme.test',
            'address'   => '123 Lazimpat',
            'is_active' => true,
        ]);

        // 1. user types "ticket"
        $r1 = $this->postJson('/api/webhooks/whatsapp', $this->payload('9779812345678', 'ticket'));
        $r1->assertOk();

        $this->assertEquals('awaiting_subject', Cache::get('bot:conv:whatsapp:9779812345678')['step']);

        // 2. user picks subject 1
        $this->postJson('/api/webhooks/whatsapp', $this->payload('9779812345678', '1'))->assertOk();
        $this->assertEquals('awaiting_description', Cache::get('bot:conv:whatsapp:9779812345678')['step']);

        // 3. user describes the issue → ticket should be created
        $this->postJson('/api/webhooks/whatsapp', $this->payload('9779812345678', 'Package was supposed to arrive yesterday but never came.'))
            ->assertOk();

        $ticket = Ticket::first();
        $this->assertNotNull($ticket, 'A ticket should have been created.');
        $this->assertEquals('Package not delivered', $ticket->subject);
        $this->assertEquals('whatsapp', $ticket->source);
        $this->assertEquals($agent->id, $ticket->assigned_to);
        $this->assertEquals('Acme Couriers', $ticket->customer_name);

        // The final outbound WhatsApp text should include both the tracking code and the agent name.
        Http::assertSent(function ($req) use ($ticket, $agent) {
            $body = $req->data();
            return ($body['type'] ?? null) === 'text'
                && str_contains($body['text']['body'], $ticket->tracking_code)
                && str_contains($body['text']['body'], $agent->name)
                && str_contains($body['text']['body'], '15 minutes');
        });
    }

    public function test_unmatched_phone_still_creates_ticket_with_fallback_name(): void
    {
        Http::fake(['*' => Http::response(['ok' => true], 200)]);
        config(['services.whatsapp.endpoint' => 'https://graph.test/v19.0/123/messages']);
        config(['services.whatsapp.token' => 'test-token']);

        User::create([
            'name'       => 'Solo Agent',
            'email'      => 'solo@example.com',
            'password'   => bcrypt('x'),
            'role'       => 'agent',
            'is_active'  => true,
        ]);

        $this->postJson('/api/webhooks/whatsapp', $this->payload('5551239999', 'ticket'))->assertOk();
        $this->postJson('/api/webhooks/whatsapp', $this->payload('5551239999', '2'))->assertOk();
        $this->postJson('/api/webhooks/whatsapp', $this->payload('5551239999', 'Box arrived crushed and torn.', 'Walk-in Customer'))
            ->assertOk();

        $ticket = Ticket::first();
        $this->assertEquals('Damaged package received', $ticket->subject);
        $this->assertEquals('Walk-in Customer', $ticket->customer_name);
        $this->assertNull($ticket->vendor_id);
    }

    private function payload(string $from, string $body, string $contactName = 'WhatsApp User'): array
    {
        return [
            'object' => 'whatsapp_business_account',
            'entry'  => [[
                'changes' => [[
                    'value' => [
                        'contacts' => [[
                            'profile' => ['name' => $contactName],
                            'wa_id'   => $from,
                        ]],
                        'messages' => [[
                            'from' => $from,
                            'id'   => 'wamid.' . uniqid(),
                            'type' => 'text',
                            'text' => ['body' => $body],
                        ]],
                    ],
                ]],
            ]],
        ];
    }
}
