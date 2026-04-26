<?php

namespace Tests\Feature;

use App\Models\Ticket;
use App\Models\User;
use App\Models\Vendor;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class SlackBotFlowTest extends TestCase
{
    use RefreshDatabase;

    public function test_slash_command_drives_full_ticket_flow(): void
    {
        Http::fake(['*' => Http::response(['ok' => true], 200)]);

        $busy = User::create([
            'name' => 'Busy Agent', 'email' => 'busy@example.com',
            'password' => bcrypt('x'), 'role' => 'agent', 'is_active' => true,
        ]);
        $idle = User::create([
            'name' => 'Idle Agent', 'email' => 'idle@example.com',
            'password' => bcrypt('x'), 'role' => 'agent', 'is_active' => true,
        ]);

        // Busy agent already has 3 open tickets — auto-assignment must pick the idle one.
        for ($i = 0; $i < 3; $i++) {
            Ticket::create([
                'tracking_code'    => 'PKR-SEED' . $i,
                'customer_name'    => 'Seed', 'customer_phone' => '0000',
                'pickup_address'   => 'a', 'delivery_address' => 'b',
                'subject'          => 'seed', 'priority' => 'normal',
                'status'           => 'created', 'assigned_to' => $busy->id,
            ]);
        }

        Vendor::create([
            'type' => 'client', 'name' => 'Acme Couriers',
            'full_name' => 'Acme Couriers Pvt Ltd',
            'phone' => '+977-98-1234-5678', 'is_active' => true,
        ]);

        $userId = 'U' . rand(100000, 999999);

        $r1 = $this->post('/api/webhooks/slack/commands', $this->cmd($userId, 'acme_couriers', 'ticket'));
        $r1->assertOk();
        $this->assertStringContainsString('Reply with the number', $r1->json('text'));

        $r2 = $this->post('/api/webhooks/slack/commands', $this->cmd($userId, 'acme_couriers', '1'));
        $r2->assertOk();
        $this->assertStringContainsString('describe what happened', $r2->json('text'));

        $r3 = $this->post('/api/webhooks/slack/commands', $this->cmd($userId, 'acme_couriers', 'Two parcels missing from yesterday\'s pickup.'));
        $r3->assertOk();

        $ticket = Ticket::where('source', 'slack')->first();
        $this->assertNotNull($ticket);
        $this->assertEquals('Acme Couriers', $ticket->customer_name);
        $this->assertEquals($idle->id, $ticket->assigned_to, 'Should auto-assign to least-loaded agent.');
        $this->assertStringContainsString($ticket->tracking_code, $r3->json('text'));
        $this->assertStringContainsString($idle->name, $r3->json('text'));
    }

    public function test_app_mention_in_channel_triggers_menu(): void
    {
        Http::fake(['*' => Http::response(['ok' => true], 200)]);
        User::create([
            'name' => 'A', 'email' => 'a@example.com',
            'password' => bcrypt('x'), 'role' => 'agent', 'is_active' => true,
        ]);

        $r = $this->postJson('/api/webhooks/slack/events', [
            'type'  => 'event_callback',
            'event' => [
                'type'         => 'app_mention',
                'user'         => 'U999',
                'text'         => '<@UB1> hi help me',
                'channel'      => 'C_SUPPORT',
                'channel_type' => 'channel',
                'ts'           => '1700000000.000200',
            ],
        ]);
        $r->assertOk();

        // The bot should have called chat.postMessage at the channel with the menu (no token → falls through, but we still expect the call attempt).
        // Easier assertion: the conversation FSM is now in awaiting_subject for this user.
        $this->assertEquals('awaiting_subject', \Illuminate\Support\Facades\Cache::get('bot:conv:slack:U999')['step']);
    }

    public function test_channel_message_only_responds_to_trigger_words(): void
    {
        Http::fake(['*' => Http::response(['ok' => true], 200)]);

        // Casual chatter — should NOT enter the FSM
        $this->postJson('/api/webhooks/slack/events', [
            'event' => [
                'type'         => 'message',
                'user'         => 'U_chat',
                'text'         => 'hey team, lunch plans?',
                'channel'      => 'C_CUSTOMERSUPPORT',
                'channel_type' => 'channel',
            ],
        ])->assertOk();
        $this->assertNull(\Illuminate\Support\Facades\Cache::get('bot:conv:slack:U_chat'));

        // Trigger word — should enter awaiting_subject
        User::create([
            'name' => 'A', 'email' => 'a@example.com',
            'password' => bcrypt('x'), 'role' => 'agent', 'is_active' => true,
        ]);
        $this->postJson('/api/webhooks/slack/events', [
            'event' => [
                'type'         => 'message',
                'user'         => 'U_trigger',
                'text'         => 'ticket',
                'channel'      => 'C_CUSTOMERSUPPORT',
                'channel_type' => 'channel',
            ],
        ])->assertOk();
        $this->assertEquals('awaiting_subject', \Illuminate\Support\Facades\Cache::get('bot:conv:slack:U_trigger')['step']);

        // Mid-conversation continuation should be picked up even though "1" is not a trigger word.
        $this->postJson('/api/webhooks/slack/events', [
            'event' => [
                'type'         => 'message',
                'user'         => 'U_trigger',
                'text'         => '1',
                'channel'      => 'C_CUSTOMERSUPPORT',
                'channel_type' => 'channel',
            ],
        ])->assertOk();
        $this->assertEquals('awaiting_description', \Illuminate\Support\Facades\Cache::get('bot:conv:slack:U_trigger')['step']);
    }

    public function test_signature_middleware_rejects_unsigned_when_secret_set(): void
    {
        config(['services.slack.signing_secret' => 'super-secret-test']);

        $this->postJson('/api/webhooks/slack/events', ['event' => ['type' => 'message']])
            ->assertStatus(401);
    }

    public function test_signature_middleware_accepts_valid_signature(): void
    {
        Http::fake(['*' => Http::response(['ok' => true], 200)]);
        config(['services.slack.signing_secret' => 'super-secret-test']);
        User::create([
            'name' => 'A', 'email' => 'a@example.com',
            'password' => bcrypt('x'), 'role' => 'agent', 'is_active' => true,
        ]);

        $body = json_encode([
            'event' => [
                'type' => 'app_mention', 'user' => 'Usigned',
                'text' => '<@UB1> ticket', 'channel' => 'C1', 'channel_type' => 'channel',
            ],
        ]);
        $ts        = (string) time();
        $signature = 'v0=' . hash_hmac('sha256', "v0:{$ts}:{$body}", 'super-secret-test');

        $this->call(
            'POST', '/api/webhooks/slack/events',
            [], [], [],
            [
                'CONTENT_TYPE'                  => 'application/json',
                'HTTP_X_SLACK_REQUEST_TIMESTAMP'=> $ts,
                'HTTP_X_SLACK_SIGNATURE'        => $signature,
            ],
            $body,
        )->assertOk();

        $this->assertEquals('awaiting_subject', \Illuminate\Support\Facades\Cache::get('bot:conv:slack:Usigned')['step']);
    }

    private function cmd(string $userId, string $userName, string $text): array
    {
        return [
            'token'        => 'fake',
            'team_id'      => 'T1',
            'channel_id'   => 'C1',
            'user_id'      => $userId,
            'user_name'    => $userName,
            'command'      => '/ticket',
            'text'         => $text,
            'response_url' => 'https://hooks.slack.test/response/abc',
        ];
    }
}
