<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Something a vendor raised on WhatsApp, and the ticket it became. */
class VendorProblem extends Model
{
    protected $guarded = ['id'];

    protected $casts = ['times' => 'integer', 'said_at' => 'datetime', 'parcels' => 'array', 'settled_at' => 'datetime'];

    public function vendor(): BelongsTo
    {
        return $this->belongsTo(Vendor::class);
    }

    public function ticket(): BelongsTo
    {
        return $this->belongsTo(Ticket::class);
    }

    /** Not a ticket yet, and nobody said it is settled. */
    public function scopeOpen(Builder $q): Builder
    {
        return $q->whereNull('ticket_id')->whereNull('settled_at');
    }
}
