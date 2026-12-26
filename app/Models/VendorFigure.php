<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One vendor's parcels and COD of the last month, as accounting read them in the DMS. */
class VendorFigure extends Model
{
    public const MONEY = ['cod_paid', 'cod_on_the_way', 'cod_delivered', 'charges_due', 'cod_to_pay'];

    protected $guarded = ['id'];

    protected $casts = [
        'parcels' => 'integer', 'cancelled' => 'integer', 'on_the_way' => 'integer', 'late' => 'integer',
        'cod_paid' => 'float', 'cod_on_the_way' => 'float', 'cod_delivered' => 'float', 'charges_due' => 'float', 'last_parcel_on' => 'date:Y-m-d',
    ];

    public function vendor(): BelongsTo
    {
        return $this->belongsTo(Vendor::class);
    }

    /** @return array<string, mixed> the money only for somebody who may see it */
    public function forPerson(User $user): array
    {
        $all = [
            'parcels' => $this->parcels, 'on_the_way' => $this->on_the_way, 'late' => $this->late, 'cancelled' => $this->cancelled,
            'last_parcel_on' => $this->last_parcel_on?->format('Y-m-d'), 'cod_paid' => $this->cod_paid, 'cod_on_the_way' => $this->cod_on_the_way,
            'cod_delivered' => $this->cod_delivered, 'charges_due' => $this->charges_due,
            // Below zero: the vendor owes delivery charges.
            'cod_to_pay' => round($this->cod_delivered - $this->charges_due, 2),
        ];

        return $user->hasPermission('cod.view') ? $all : array_diff_key($all, array_flip(self::MONEY));
    }
}
