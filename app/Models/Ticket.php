<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Ticket extends Model
{
    use HasFactory;

    protected $fillable = [
        'tracking_code', 'customer_name', 'customer_phone', 'customer_email',
        'pickup_address', 'delivery_address', 'vendor_id', 'status', 'priority',
        'subject', 'description', 'assigned_to', 'created_by',
        'root_cause', 'resolution_notes', 'assigned_at', 'resolved_at', 'sla_alerted_at',
        'source', 'inactivity_alerted_at', 'team_shared_at',
        'automatic', 'kind', 'times', 'parcels', 'said_at',
    ];

    protected function casts(): array
    {
        return [
            'assigned_at'           => 'datetime',
            'resolved_at'           => 'datetime',
            'sla_alerted_at'        => 'datetime',
            'inactivity_alerted_at' => 'datetime',
            'team_shared_at'        => 'datetime',
            'automatic'             => 'boolean',
            'times'                 => 'integer',
            'parcels'               => 'array',
            'said_at'               => 'datetime',
        ];
    }

    public function vendor(): BelongsTo
    {
        return $this->belongsTo(Vendor::class);
    }

    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function logs(): HasMany
    {
        return $this->hasMany(TicketLog::class)->orderBy('created_at');
    }

    public function latestComment(): HasOne
    {
        return $this->hasOne(TicketLog::class)
            ->where('event', 'comment')
            ->latestOfMany();
    }

    public function isResolved(): bool
    {
        return $this->status === 'resolved' && $this->resolved_at !== null;
    }

    public function resolutionMinutes(): ?int
    {
        if (!$this->resolved_at) {
            return null;
        }
        return $this->created_at->diffInMinutes($this->resolved_at);
    }

    public static function generateTrackingCode(): string
    {
        return 'PKR-' . strtoupper(bin2hex(random_bytes(4)));
    }
}
