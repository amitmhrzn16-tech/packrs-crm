<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ChatChannel;
use App\Models\ChatMessage;
use App\Models\Ticket;
use App\Models\User;
use App\Services\NotifyService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ChatController extends Controller
{
    public function __construct(private readonly NotifyService $notify) {}

    public function channels(Request $request): JsonResponse
    {
        $user = $request->user();

        // Ensure a general channel always exists and the active user is a member.
        $general = $this->ensureGeneralChannel();
        if (!$general->members()->where('user_id', $user->id)->exists()) {
            $general->members()->attach($user->id);
        }

        $channels = ChatChannel::query()
            ->where(function ($q) use ($user) {
                $q->where('type', 'general')
                  ->orWhereHas('members', fn ($m) => $m->where('user_id', $user->id));
            })
            ->with(['ticket:id,tracking_code,subject'])
            ->withCount('messages')
            ->orderByRaw("CASE type WHEN 'general' THEN 0 ELSE 1 END")
            ->orderBy('name')
            ->get();

        // Compute unread counts
        $channels->each(function ($c) use ($user) {
            $pivot = $c->members()->where('user_id', $user->id)->first()?->pivot;
            $lastRead = $pivot?->last_read_at;
            $c->unread_count = $c->messages()
                ->when($lastRead, fn ($q) => $q->where('created_at', '>', $lastRead))
                ->where('user_id', '!=', $user->id)
                ->count();
        });

        return response()->json(['data' => $channels]);
    }

    public function messages(Request $request, ChatChannel $channel): JsonResponse
    {
        $user = $request->user();
        $this->assertMembership($user, $channel);

        $messages = ChatMessage::with(['user:id,name,email,role', 'ticket:id,tracking_code,subject,status'])
            ->where('channel_id', $channel->id)
            ->orderBy('created_at')
            ->limit(200)
            ->get();

        // Mark channel as read
        $channel->members()->updateExistingPivot($user->id, ['last_read_at' => now()]);

        return response()->json(['data' => $messages]);
    }

    public function send(Request $request, ChatChannel $channel): JsonResponse
    {
        $user = $request->user();
        $this->assertMembership($user, $channel);

        $data = $request->validate([
            'body'      => ['required', 'string', 'min:1'],
            'ticket_id' => ['nullable', 'exists:tickets,id'],
        ]);

        $mentionIds = $this->extractMentions($data['body']);

        $ticketId = $data['ticket_id'] ?? null;
        $message = ChatMessage::create([
            'channel_id' => $channel->id,
            'user_id'    => $user->id,
            'body'       => $data['body'],
            'ticket_id'  => $ticketId,
            'mentions'   => $mentionIds,
        ]);

        $channel->members()->updateExistingPivot($user->id, ['last_read_at' => now()]);

        // Notify mentioned users with the high-signal "you were mentioned" event
        if (!empty($mentionIds)) {
            $ticketRef = $ticketId ? Ticket::find($ticketId) : null;
            $this->notify->notify(
                recipients: $mentionIds,
                type:   'chat.mentioned',
                title:  "{$user->name} mentioned you in #{$channel->slug}",
                body:   \Illuminate\Support\Str::limit(strip_tags($data['body']), 140),
                url:    "/chat?channel={$channel->id}" . ($ticketRef ? "&ticket={$ticketRef->id}" : ''),
                targetType: 'chat_message',
                targetId:   $message->id,
                actor:  $user,
            );
        }

        // Notify other channel members (skip mentioned users — they got the louder notification)
        $memberIds = $channel->members()->pluck('users.id')->all();
        $recipients = collect($memberIds)
            ->reject(fn ($id) => $id === $user->id || in_array($id, $mentionIds, true))
            ->values()
            ->all();

        if (!empty($recipients)) {
            $this->notify->notify(
                recipients: $recipients,
                type:   'chat.message',
                title:  "New message in #{$channel->slug}",
                body:   $user->name . ': ' . \Illuminate\Support\Str::limit(strip_tags($data['body']), 140),
                url:    "/chat?channel={$channel->id}",
                targetType: 'chat_message',
                targetId:   $message->id,
                actor:  $user,
            );
        }

        return response()->json([
            'data' => $message->load(['user:id,name,email,role', 'ticket:id,tracking_code,subject,status']),
        ], 201);
    }

    public function shareTicket(Request $request): JsonResponse
    {
        $user = $request->user();
        $data = $request->validate([
            'ticket_id'  => ['required', 'exists:tickets,id'],
            'channel_id' => ['nullable', 'exists:chat_channels,id'],
            'message'    => ['nullable', 'string'],
        ]);

        $channelId = $data['channel_id'] ?? null;
        $channel = $channelId
            ? ChatChannel::findOrFail($channelId)
            : $this->ensureGeneralChannel();

        $this->assertMembership($user, $channel);

        $ticket = Ticket::findOrFail($data['ticket_id']);
        $body = trim(($data['message'] ?? '') . "\nShared ticket {$ticket->tracking_code} — {$ticket->subject}");

        $message = ChatMessage::create([
            'channel_id' => $channel->id,
            'user_id'    => $user->id,
            'body'       => $body,
            'ticket_id'  => $ticket->id,
            'mentions'   => [],
        ]);

        return response()->json([
            'data' => $message->load(['user:id,name,email,role', 'ticket:id,tracking_code,subject,status']),
        ], 201);
    }

    private function ensureGeneralChannel(): ChatChannel
    {
        return ChatChannel::firstOrCreate(
            ['type' => 'general'],
            ['name' => 'General', 'slug' => 'general'],
        );
    }

    private function assertMembership(User $user, ChatChannel $channel): void
    {
        if ($channel->type === 'general') {
            if (!$channel->members()->where('user_id', $user->id)->exists()) {
                $channel->members()->attach($user->id);
            }
            return;
        }
        abort_unless($channel->members()->where('user_id', $user->id)->exists(), 403);
    }

    private function extractMentions(string $body): array
    {
        if (!preg_match_all('/@([a-zA-Z0-9._-]+)/', $body, $m)) {
            return [];
        }
        $handles = array_unique($m[1]);
        if (empty($handles)) return [];

        return User::query()
            ->where(function ($q) use ($handles) {
                foreach ($handles as $h) {
                    $q->orWhere('email', 'like', $h . '@%')
                      ->orWhere('name', 'like', str_replace('_', ' ', $h) . '%')
                      ->orWhere('name', 'like', str_replace('.', ' ', $h) . '%');
                }
            })
            ->pluck('id')
            ->all();
    }
}
