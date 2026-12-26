<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Automation;
use App\Models\MarketingNotice;
use App\Models\User;
use App\Models\Vendor;
use App\Services\Automation\Reader;
use App\Services\NotifyService;
use App\Support\Phone;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

/** News from the marketing system: kept, shown and rung in the bell. It makes no ticket and writes to nobody. */
class MarketingNoticeController extends Controller
{
    private const TEST = 'test';

    private const SHOWN_DAYS = 7;

    public function receive(Request $request, NotifyService $notify): JsonResponse
    {
        $a = Automation::current();
        $key = (string) $request->bearerToken();
        abort_if($key === '' || blank($a->marketing_key) || ! hash_equals($a->marketing_key, hash('sha256', $key)), 401, 'The key is not right.');
        abort_unless($a->marketing_on, 404, 'News from marketing is switched off in the support system.');

        $data = $request->validate([
            'id' => ['required', 'uuid'],
            'event' => ['required', 'string', 'max:60'],
            'title' => ['required', 'string', 'max:200'],
            'body' => ['nullable', 'string', 'max:2000'],
            'urgent' => ['nullable', 'boolean'],
            'at' => ['nullable', 'date'],
            'url' => ['nullable', 'string', 'max:500'],
            'from' => ['nullable', 'string', 'max:200'],
            'about' => ['nullable', 'array'],
            'about.name' => ['nullable', 'string', 'max:255'],
            'about.phone' => ['nullable', 'string', 'max:30'],
        ]);
        $about = $data['about'] ?? [];
        $url = (string) ($data['url'] ?? '');

        $notice = MarketingNotice::createOrFirst(['notice_id' => strtolower($data['id'])], [
            'event' => $data['event'], 'title' => $data['title'], 'body' => $data['body'] ?? null, 'urgent' => $data['urgent'] ?? false,
            'vendor_id' => $this->vendor($about)?->id, 'vendor_name' => $about['name'] ?? null, 'sent_by' => $data['from'] ?? null,
            'url' => str_starts_with($url, 'https://') ? $url : null,
            'happened_at' => isset($data['at']) ? Carbon::parse($data['at'])->utc()->min(now()) : now(),
        ]);
        if (! $notice->wasRecentlyCreated) {
            return response()->json(['message' => 'Had it already.']);
        }
        $a->update(['marketing_heard_at' => now()]);
        $notify->notify($this->readers($notice)->pluck('id')->all(), 'marketing.'.$notice->event, $notice->title, $notice->body, '/', 'marketing_notice', $notice->id);

        return response()->json(['message' => 'Taken.'], 201);
    }

    public function index(Request $request): JsonResponse
    {
        abort_unless($request->user()->canManageTickets(), 403);

        return response()->json([
            'on' => Automation::current()->marketing_on,
            'data' => MarketingNotice::with('vendor:id,name')->where('happened_at', '>=', now()->subDays(self::SHOWN_DAYS))
                ->when(! $request->user()->isAdmin(), fn ($q) => $q->where('event', '!=', self::TEST))->latest('happened_at')->latest('id')->limit(50)->get()
                ->map(fn (MarketingNotice $n) => [
                    'id' => $n->id, 'event' => $n->event, 'title' => $n->title, 'body' => $n->body, 'urgent' => $n->urgent, 'url' => $n->url, 'from' => $n->sent_by,
                    'at' => $n->happened_at->toIso8601String(), 'vendor' => $n->vendor ? ['id' => $n->vendor->id, 'name' => $n->vendor->name] : null,
                ]),
        ]);
    }

    /** Whoever works on tickets. A test only proves the link, so only admins see it. */
    private function readers(MarketingNotice $n)
    {
        return User::query()->where('is_active', true)->whereIn('role', $n->event === self::TEST ? ['admin'] : ['admin', 'manager', 'agent'])->get(['id']);
    }

    /** By number, then by name. Two that fit decide nothing. */
    private function vendor(array $about): ?Vendor
    {
        $all = Vendor::query()->get(['id', 'name', 'phone']);
        $phone = Phone::canonical($about['phone'] ?? null);
        $same = $phone ? $all->filter(fn (Vendor $v) => Phone::canonical($v->phone) === $phone) : collect();
        if ($same->count() !== 1 && filled($about['name'] ?? null)) {
            $same = ($same->isEmpty() ? $all : $same)->filter(fn (Vendor $v) => Reader::nameKey($v->name) === Reader::nameKey($about['name']));
        }

        return $same->count() === 1 ? $same->first() : null;
    }
}
