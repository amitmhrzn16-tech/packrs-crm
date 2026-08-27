<?php

namespace App\Http\Requests;

use App\Support\TicketOptions;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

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
            // Status keys are managed at runtime via Settings → Ticket statuses.
            // Allow any key currently in the ticket_statuses table.
            'status'           => ['sometimes', Rule::exists('ticket_statuses', 'key')],
            'priority'         => ['sometimes', 'in:low,normal,high,urgent'],
            'source'           => ['sometimes', Rule::in(TicketOptions::values('channels'))],
            'contact_type'     => ['sometimes', 'nullable', Rule::in(TicketOptions::values('contact_types'))],
            'issue_category'   => ['sometimes', 'nullable', Rule::in(TicketOptions::values('issue_categories'))],
            'escalated_to'     => ['sometimes', 'nullable', 'exists:users,id'],
            'root_cause'       => ['sometimes', 'nullable', 'in:rider_error,traffic,wrong_address,incorrect_phone,damaged_package,customer_unavailable,weather,system_error,other'],
            'resolution_notes' => ['sometimes', 'nullable', 'string'],
        ];
    }
}
