<?php

namespace App\Http\Requests;

use App\Support\TicketOptions;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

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
            'escalated_to'     => ['nullable', 'exists:users,id', 'different:assigned_to'],
            'vendor_id'        => ['nullable', 'exists:vendors,id'],
            'source'           => ['nullable', Rule::in(TicketOptions::values('channels'))],
            'contact_type'     => ['nullable', Rule::in(TicketOptions::values('contact_types'))],
            'issue_category'   => ['nullable', Rule::in(TicketOptions::values('issue_categories'))],
        ];
    }
}
