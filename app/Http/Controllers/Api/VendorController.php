<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Automation;
use App\Models\Vendor;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class VendorController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $q = Vendor::query()->with('figures')->withCount(['tickets', 'tickets as open_tickets_count' => fn ($t) => $t->whereNotIn('status', ['resolved', 'cancelled'])]);

        if ($type = $request->query('type')) {
            $q->where('type', $type);
        }
        if ($search = $request->query('q')) {
            $q->where(function ($qq) use ($search) {
                $qq->where('name', 'like', "%{$search}%")
                   ->orWhere('full_name', 'like', "%{$search}%")
                   ->orWhere('phone', 'like', "%{$search}%")
                   ->orWhere('email', 'like', "%{$search}%");
            });
        }

        $user = $request->user();

        return response()->json([
            'data' => $q->orderBy('name')->get()->map(fn (Vendor $v) => [
                ...$v->only(['id', 'type', 'name', 'full_name', 'phone', 'email', 'address', 'is_active', 'tickets_count', 'open_tickets_count', 'created_at']),
                'from_accounting' => $v->accounting_name !== null,
                'figures'         => $v->figures?->forPerson($user),
            ]),
            'sees_cod' => $user->hasPermission('cod.view'),
            'read_at'  => Automation::current()->figures_read_at?->toIso8601String(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'type'      => ['required', Rule::in(['vendor', 'client'])],
            'name'      => ['required', 'string', 'max:255'],
            'full_name' => ['nullable', 'string', 'max:255'],
            'phone'     => ['required', 'string', 'max:30'],
            'email'     => ['nullable', 'email', 'max:255'],
            'address'   => ['nullable', 'string'],
        ]);

        $vendor = Vendor::create($data);

        return response()->json(['data' => $vendor], 201);
    }

    public function update(Request $request, Vendor $vendor): JsonResponse
    {
        $data = $request->validate([
            'type'      => ['sometimes', Rule::in(['vendor', 'client'])],
            'name'      => ['sometimes', 'string', 'max:255'],
            'full_name' => ['sometimes', 'nullable', 'string', 'max:255'],
            'phone'     => ['sometimes', 'string', 'max:30'],
            'email'     => ['sometimes', 'nullable', 'email', 'max:255'],
            'address'   => ['sometimes', 'nullable', 'string'],
            'is_active' => ['sometimes', 'boolean'],
        ]);
        $vendor->update($data);
        return response()->json(['data' => $vendor]);
    }

    public function destroy(Vendor $vendor): JsonResponse
    {
        $vendor->delete();
        return response()->json(null, 204);
    }

    /**
     * Bulk import vendors/clients from an uploaded CSV.
     *
     * Expected headers (case-insensitive): name, full_name, address, phone, email
     * Optional: type (defaults to request->type or 'vendor')
     */
    public function bulkImport(Request $request): JsonResponse
    {
        $request->validate([
            'file' => ['required', 'file', 'mimes:csv,txt'],
            'type' => ['nullable', Rule::in(['vendor', 'client'])],
        ]);

        $defaultType = $request->input('type', 'vendor');
        $handle      = fopen($request->file('file')->getRealPath(), 'r');
        if (!$handle) {
            return response()->json(['message' => 'Unable to read uploaded file.'], 422);
        }

        $headers = array_map(fn ($h) => strtolower(trim((string) $h)), fgetcsv($handle) ?: []);
        if (empty($headers) || !in_array('name', $headers, true) || !in_array('phone', $headers, true)) {
            fclose($handle);
            return response()->json([
                'message' => 'CSV must include at least "name" and "phone" columns.',
                'detected_headers' => $headers,
            ], 422);
        }

        $created = 0; $skipped = 0; $errors = [];
        $row = 1;

        DB::beginTransaction();
        try {
            while (($values = fgetcsv($handle)) !== false) {
                $row++;
                if (count(array_filter($values, fn ($v) => $v !== '' && $v !== null)) === 0) continue;

                $rowData = array_combine($headers, array_pad($values, count($headers), null));

                $name  = trim((string) ($rowData['name'] ?? ''));
                $phone = trim((string) ($rowData['phone'] ?? ''));

                if ($name === '' || $phone === '') {
                    $skipped++;
                    $errors[] = "Row {$row}: missing name or phone.";
                    continue;
                }

                Vendor::create([
                    'type'      => $rowData['type'] ?? $defaultType,
                    'name'      => $name,
                    'full_name' => $rowData['full_name'] ?? null,
                    'phone'     => $phone,
                    'email'     => $rowData['email'] ?? null,
                    'address'   => $rowData['address'] ?? null,
                ]);
                $created++;
            }
            DB::commit();
        } catch (\Throwable $e) {
            DB::rollBack();
            fclose($handle);
            return response()->json(['message' => 'Import failed: ' . $e->getMessage()], 500);
        }
        fclose($handle);

        return response()->json([
            'created' => $created,
            'skipped' => $skipped,
            'errors'  => $errors,
        ]);
    }
}
