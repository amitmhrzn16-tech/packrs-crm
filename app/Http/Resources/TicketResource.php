<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class TicketResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id'               => $this->id,
            'tracking_code'    => $this->tracking_code,
            'customer'         => [
                'name'  => $this->customer_name,
                'phone' => $this->customer_phone,
                'email' => $this->customer_email,
            ],
            'pickup_address'   => $this->pickup_address,
            'delivery_address' => $this->delivery_address,
            'status'           => $this->status,
            'priority'         => $this->priority,
            'channel'          => $this->source,
            'channel_label'    => $this->channelLabel(),
            'contact_type'     => $this->contact_type,
            'contact_type_label' => $this->contactTypeLabel(),
            'issue_category'   => $this->issue_category,
            'issue_category_label' => $this->issueCategoryLabel(),
            'subject'          => $this->subject,
            'description'      => $this->description,
            'root_cause'       => $this->root_cause,
            'resolution_notes' => $this->resolution_notes,
            'vendor'           => $this->whenLoaded('vendor', fn () => $this->vendor ? [
                'id'        => $this->vendor->id,
                'type'      => $this->vendor->type,
                'name'      => $this->vendor->name,
                'full_name' => $this->vendor->full_name,
                'phone'     => $this->vendor->phone,
                'email'     => $this->vendor->email,
            ] : null),
            'assignee'         => $this->whenLoaded('assignee', fn () => [
                'id'    => $this->assignee?->id,
                'name'  => $this->assignee?->name,
                'role'  => $this->assignee?->role,
            ]),
            'creator'          => $this->whenLoaded('creator', fn () => [
                'id'   => $this->creator?->id,
                'name' => $this->creator?->name,
            ]),
            'escalated_to'     => $this->whenLoaded('escalatedTo', fn () => $this->escalatedTo ? [
                'id'   => $this->escalatedTo->id,
                'name' => $this->escalatedTo->name,
                'role' => $this->escalatedTo->role,
            ] : null),
            'logs'             => TicketLogResource::collection($this->whenLoaded('logs')),
            'latest_comment'   => $this->whenLoaded('latestComment', fn () => $this->latestComment ? [
                'id'         => $this->latestComment->id,
                'comment'    => $this->latestComment->comment,
                'actor_name' => $this->latestComment->actor?->name,
                'created_at' => $this->latestComment->created_at?->toIso8601String(),
            ] : null),
            'comments_count'   => $this->when($this->comments_count !== null, fn () => (int) $this->comments_count),
            'assigned_at'      => $this->assigned_at?->toIso8601String(),
            'escalated_at'     => $this->escalated_at?->toIso8601String(),
            'resolved_at'      => $this->resolved_at?->toIso8601String(),
            'created_at'       => $this->created_at?->toIso8601String(),
            'updated_at'       => $this->updated_at?->toIso8601String(),
            'resolution_minutes' => $this->resolutionMinutes(),
        ];
    }
}
