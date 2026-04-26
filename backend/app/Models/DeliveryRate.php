<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class DeliveryRate extends Model
{
    use HasFactory;

    public const SERVICE_TYPES = [
        'inside_valley',
        'branch_delivery',
        'express_home',
        'express_branch',
    ];

    public const ADDITIONAL_MODES = [
        'flat',           // base + extra_kg * additional_kg_rate
        'base_multiply',  // base + extra_kg * base
        'half_base',      // base + extra_kg * (base / 2)
    ];

    protected $fillable = [
        'from_location',
        'to_location',
        'service_type',
        'base_rate',
        'base_kg_limit',
        'additional_kg_mode',
        'additional_kg_rate',
        'areas_covered',
        'contact_number',
        'active',
    ];

    protected $casts = [
        'base_rate'          => 'decimal:2',
        'base_kg_limit'      => 'decimal:2',
        'additional_kg_rate' => 'decimal:2',
        'areas_covered'      => 'array',
        'active'             => 'boolean',
    ];

    public function calculate(float $weightKg): array
    {
        $base    = (float) $this->base_rate;
        $limit   = (float) $this->base_kg_limit;
        $extraKg = max(0.0, $weightKg - $limit);
        $extraUnits = (int) ceil($extraKg - 1e-9);

        $perExtra = match ($this->additional_kg_mode) {
            'base_multiply' => $base,
            'half_base'     => $base / 2,
            default         => (float) ($this->additional_kg_rate ?? 0),
        };

        $extraCharge = $extraUnits * $perExtra;
        $total       = $base + $extraCharge;

        return [
            'weight_kg'       => $weightKg,
            'base_rate'       => $base,
            'base_kg_limit'   => $limit,
            'extra_kg_units'  => $extraUnits,
            'per_extra_kg'    => $perExtra,
            'extra_charge'    => $extraCharge,
            'total'           => $total,
            'mode'            => $this->additional_kg_mode,
        ];
    }
}
