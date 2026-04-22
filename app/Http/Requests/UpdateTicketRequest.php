<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateTicketRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->canManageTickets() ?? false;
    }

    public function rules(): array
    {
        return [
            'customer_name'    => ['sometimes', 'string', 'max:255'],
            'customer_phone'   => ['sometimes', 'string', 'max:30'],
            'customer_email'   => ['sometimes', 'nullable', 'email', 'max:255'],
            'pickup_address'   => ['sometimes', 'string'],
            'delivery_address' => ['sometimes', 'string'],
            'subject'          => ['sometimes', 'string', 'max:255'],
            'description'      => ['sometimes', 'nullable', 'string'],
            'status'           => ['sometimes', 'in:created,picked_up,in_transit,out_for_delivery,delayed,delivered,resolved,cancelled'],
            'priority'         => ['sometimes', 'in:low,normal,high,urgent'],
            'root_cause'       => ['sometimes', 'nullable', 'in:rider_error,traffic,wrong_address,incorrect_phone,damaged_package,customer_unavailable,weather,system_error,other'],
            'resolution_notes' => ['sometimes', 'nullable', 'string'],
        ];
    }
}
