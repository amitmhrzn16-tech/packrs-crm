<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One thing the marketing system told the support team. */
class MarketingNotice extends Model
{
    protected $guarded = ['id'];

    protected $casts = ['happened_at' => 'datetime', 'urgent' => 'boolean'];

    public function vendor(): BelongsTo
    {
        return $this->belongsTo(Vendor::class);
    }
}
