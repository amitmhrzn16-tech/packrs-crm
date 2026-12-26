<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Vendor extends Model
{
    use HasFactory;

    protected $fillable = [
        'type', 'name', 'full_name', 'phone', 'email', 'address', 'is_active', 'accounting_name',
    ];

    protected function casts(): array
    {
        return ['is_active' => 'boolean'];
    }

    public function figures(): HasOne
    {
        return $this->hasOne(VendorFigure::class);
    }

    public function tickets(): HasMany
    {
        return $this->hasMany(Ticket::class);
    }
}
