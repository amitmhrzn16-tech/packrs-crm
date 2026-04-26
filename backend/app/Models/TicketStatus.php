<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class TicketStatus extends Model
{
    use HasFactory;

    protected $fillable = ['key', 'label', 'color', 'position', 'is_system'];

    protected $casts = [
        'is_system' => 'boolean',
        'position'  => 'integer',
    ];
}
