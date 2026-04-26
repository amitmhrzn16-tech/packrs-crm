<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AppNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $unreadOnly = $request->boolean('unread');

        $q = AppNotification::with('actor:id,name,email')
            ->where('user_id', $user->id);

        if ($unreadOnly) {
            $q->whereNull('read_at');
        }

        $items = $q->latest()->limit(50)->get();

        return response()->json([
            'data'         => $items,
            'unread_count' => AppNotification::where('user_id', $user->id)->whereNull('read_at')->count(),
        ]);
    }

    public function read(Request $request, AppNotification $notification): JsonResponse
    {
        abort_unless($notification->user_id === $request->user()->id, 403);
        if (!$notification->read_at) {
            $notification->read_at = now();
            $notification->save();
        }
        return response()->json(['data' => $notification]);
    }

    public function readAll(Request $request): JsonResponse
    {
        AppNotification::where('user_id', $request->user()->id)
            ->whereNull('read_at')
            ->update(['read_at' => now()]);
        return response()->json(['message' => 'All notifications marked as read.']);
    }
}
