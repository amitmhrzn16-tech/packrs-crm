<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\TicketStatus;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class TicketStatusController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'data' => TicketStatus::orderBy('position')->orderBy('id')->get(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'label' => ['required', 'string', 'max:120'],
            'color' => ['nullable', 'string', 'max:32'],
            'key'   => ['nullable', 'string', 'max:64', 'regex:/^[a-z0-9_\-]+$/', 'unique:ticket_statuses,key'],
        ]);

        $key = $data['key'] ?? Str::slug($data['label'], '_');

        if (TicketStatus::where('key', $key)->exists()) {
            $key .= '_' . Str::random(4);
        }

        $position = (int) (TicketStatus::max('position') ?? -1) + 1;

        $status = TicketStatus::create([
            'key'       => $key,
            'label'     => $data['label'],
            'color'     => $data['color'] ?? 'slate',
            'position'  => $position,
            'is_system' => false,
        ]);

        return response()->json(['data' => $status], 201);
    }

    public function update(Request $request, TicketStatus $status): JsonResponse
    {
        $data = $request->validate([
            'label' => ['sometimes', 'string', 'max:120'],
            'color' => ['sometimes', 'string', 'max:32'],
        ]);

        $status->update($data);

        return response()->json(['data' => $status]);
    }

    public function destroy(Request $request, TicketStatus $status): JsonResponse
    {
        $status->delete();

        return response()->json(['data' => true]);
    }

    public function reorder(Request $request): JsonResponse
    {
        $data = $request->validate([
            'order'   => ['required', 'array'],
            'order.*' => ['integer', 'exists:ticket_statuses,id'],
        ]);

        DB::transaction(function () use ($data) {
            foreach ($data['order'] as $position => $id) {
                TicketStatus::whereKey($id)->update(['position' => $position]);
            }
        });

        return response()->json([
            'data' => TicketStatus::orderBy('position')->orderBy('id')->get(),
        ]);
    }
}
