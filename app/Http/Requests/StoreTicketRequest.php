<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreTicketRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->canManageTickets() ?? false;
    }

    public function rules(): array
    {
        return [
            'customer_name'    => ['required', 'string', 'max:255'],
            'customer_phone'   => ['required', 'string', 'max:30'],
            'customer_email'   => ['nullable', 'email', 'max:255'],
            'pickup_address'   => ['nullable', 'string'],
            'delivery_address' => ['required', 'string'],
            'subject'          => ['required', 'string', 'max:255'],
            'description'      => ['nullable', 'string'],
            'priority'         => ['nullable', 'in:low,normal,high,urgent'],
            'assigned_to'      => ['nullable', 'exists:users,id'],
            'vendor_id'        => ['nullable', 'exists:vendors,id'],
        ];
    }
}
