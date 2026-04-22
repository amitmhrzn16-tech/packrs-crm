<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StaffPerformance extends Model
{
    use HasFactory;

    protected $table = 'staff_performance';

    protected $fillable = [
        'user_id', 'period_date',
        'tickets_assigned', 'tickets_resolved', 'tickets_escalated',
        'avg_resolution_minutes', 'avg_first_response_minutes', 'csat_score',
    ];

    protected function casts(): array
    {
        return [
            'period_date' => 'date',
            'csat_score'  => 'decimal:2',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function resolutionRate(): float
    {
        if ($this->tickets_assigned === 0) {
            return 0.0;
        }
        return round(($this->tickets_resolved / $this->tickets_assigned) * 100, 2);
    }
}
