<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class TicketLogResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id'         => $this->id,
            'event'      => $this->event,
            'from_value' => $this->from_value,
            'to_value'   => $this->to_value,
            'comment'    => $this->comment,
            'meta'       => $this->meta,
            'actor'      => $this->actor ? [
                'type' => class_basename($this->actor_type),
                'id'   => $this->actor_id,
                'name' => $this->actor?->name ?? 'System',
            ] : ['type' => 'System', 'name' => 'System'],
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
