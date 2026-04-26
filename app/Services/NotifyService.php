<?php

namespace App\Services;

use App\Models\AppNotification;
use App\Models\User;
use Illuminate\Support\Collection;

class NotifyService
{
    public function notify(
        User|int|array|Collection $recipients,
        string $type,
        string $title,
        ?string $body = null,
        ?string $url = null,
        ?string $targetType = null,
        ?int $targetId = null,
        ?User $actor = null,
    ): void {
        $ids = $this->resolveIds($recipients);
        if (empty($ids)) return;

        $rows = [];
        foreach ($ids as $uid) {
            if ($actor && $actor->id === $uid) continue; // never notify yourself
            $rows[] = [
                'user_id'     => $uid,
                'actor_id'    => $actor?->id,
                'type'        => $type,
                'title'       => $title,
                'body'        => $body,
                'url'         => $url,
                'target_type' => $targetType,
                'target_id'   => $targetId,
                'created_at'  => now(),
                'updated_at'  => now(),
            ];
        }
        if (!empty($rows)) {
            AppNotification::insert($rows);
        }
    }

    /**
     * Notify everyone who has any of the given permission keys.
     */
    public function notifyWithPermission(
        string $permission,
        string $type,
        string $title,
        ?string $body = null,
        ?string $url = null,
        ?string $targetType = null,
        ?int $targetId = null,
        ?User $actor = null,
    ): void {
        $users = User::query()->where('is_active', true)->get(['id', 'role', 'role_id']);
        $recipients = $users->filter(fn ($u) => $u->hasPermission($permission))->pluck('id')->all();
        $this->notify($recipients, $type, $title, $body, $url, $targetType, $targetId, $actor);
    }

    private function resolveIds($recipients): array
    {
        if ($recipients instanceof User) return [$recipients->id];
        if (is_int($recipients)) return [$recipients];
        if ($recipients instanceof Collection) {
            return $recipients->map(fn ($r) => $r instanceof User ? $r->id : (int) $r)->unique()->values()->all();
        }
        if (is_array($recipients)) {
            return collect($recipients)->map(fn ($r) => $r instanceof User ? $r->id : (int) $r)->unique()->values()->all();
        }
        return [];
    }
}
