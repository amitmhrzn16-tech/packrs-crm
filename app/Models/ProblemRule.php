<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** What happens with one kind of problem: a ticket or not, how urgent, and whose it is. */
class ProblemRule extends Model
{
    protected $fillable = ['kind', 'makes_ticket', 'priority', 'user_id', 'role'];

    protected $casts = ['makes_ticket' => 'boolean', 'user_id' => 'integer'];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** The person named, or whoever of the role has the fewest open tickets. Nobody there: an agent. Never a rider. */
    public function pick(): ?User
    {
        if ($this->user?->is_active) {
            return $this->user;
        }
        $free = fn (string $role): ?User => User::query()->where('role', $role)->where('is_active', true)
            ->withCount(['assignedTickets as open_count' => fn ($q) => $q->whereNotIn('status', ['resolved', 'cancelled'])])
            ->orderBy('open_count')->orderBy('id')->first();

        return $free($this->role) ?? $free('agent');
    }
}
