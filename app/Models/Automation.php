<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** The one row that says what runs by itself, and how the last reading of accounting went. */
class Automation extends Model
{
    public const OFF = 'off';

    /** Problems are read and shown with who would get them. No ticket is made. */
    public const PRACTICE = 'practice';

    public const LIVE = 'live';

    protected $table = 'automation';

    protected $guarded = ['id'];

    protected $hidden = ['accounting_key', 'marketing_key'];

    protected $casts = [
        'accounting_on' => 'boolean', 'accounting_key' => 'encrypted', 'alerts_on' => 'boolean', 'marketing_on' => 'boolean', 'marketing_heard_at' => 'datetime',
        'live_since' => 'datetime', 'tried_at' => 'datetime', 'figures_read_at' => 'datetime', 'groups_read_at' => 'datetime',
        'figures_from' => 'date:Y-m-d', 'groups_without_a_vendor' => 'array',
    ];

    public static function current(): self
    {
        return self::query()->firstOrCreate([])->refresh();
    }

    public function address(): string
    {
        return rtrim((string) ($this->accounting_url ?: config('services.accounting.url')), '/');
    }
}
