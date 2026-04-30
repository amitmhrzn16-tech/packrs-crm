<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\DeliveryRate;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx as XlsxWriter;
use Symfony\Component\HttpFoundation\StreamedResponse;

class DeliveryRateController extends Controller
{
    private function authorizeView(Request $request): void
    {
        $user = $request->user();
        abort_unless($user && ($user->isAdmin() || $user->hasPermission('rates.view')), 403);
    }

    private function authorizeManage(Request $request): void
    {
        $user = $request->user();
        abort_unless($user && ($user->isAdmin() || $user->hasPermission('rates.manage')), 403);
    }

    public function index(Request $request): JsonResponse
    {
        $this->authorizeView($request);

        $query = DeliveryRate::query()->orderBy('to_location')->orderBy('service_type');

        if ($svc = $request->query('service_type')) {
            $query->where('service_type', $svc);
        }
        if ($to = $request->query('to_location')) {
            $query->where('to_location', 'like', "%{$to}%");
        }
        if ($request->boolean('active_only')) {
            $query->where('active', true);
        }

        return response()->json(['data' => $query->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $this->authorizeManage($request);

        $data = $this->validatePayload($request);
        $rate = DeliveryRate::create($data);
        return response()->json(['data' => $rate], 201);
    }

    public function update(Request $request, DeliveryRate $rate): JsonResponse
    {
        $this->authorizeManage($request);

        $data = $this->validatePayload($request, partial: true);
        $rate->update($data);
        return response()->json(['data' => $rate->fresh()]);
    }

    public function destroy(Request $request, DeliveryRate $rate): JsonResponse
    {
        $this->authorizeManage($request);

        $rate->delete();
        return response()->json(['data' => true]);
    }

    public function calculate(Request $request): JsonResponse
    {
        $this->authorizeView($request);

        $data = $request->validate([
            'rate_id'      => ['nullable', 'integer', 'exists:delivery_rates,id'],
            'to_location'  => ['nullable', 'string'],
            'service_type' => ['nullable', Rule::in(DeliveryRate::SERVICE_TYPES)],
            'weight_kg'    => ['required', 'numeric', 'min:0.01'],
        ]);

        $rate = isset($data['rate_id'])
            ? DeliveryRate::find($data['rate_id'])
            : DeliveryRate::query()
                ->when($data['to_location']  ?? null, fn ($q, $v) => $q->where('to_location', $v))
                ->when($data['service_type'] ?? null, fn ($q, $v) => $q->where('service_type', $v))
                ->where('active', true)
                ->first();

        if (!$rate) {
            return response()->json([
                'message' => 'No active rate matched the requested location and service.',
            ], 404);
        }

        return response()->json([
            'data' => [
                'rate'        => $rate,
                'calculation' => $rate->calculate((float) $data['weight_kg']),
            ],
        ]);
    }

    public function locations(Request $request): JsonResponse
    {
        $this->authorizeView($request);

        return response()->json([
            'from' => DeliveryRate::query()->select('from_location')->distinct()->orderBy('from_location')->pluck('from_location'),
            'to'   => DeliveryRate::query()
                ->select('to_location', 'service_type')
                ->where('active', true)
                ->orderBy('to_location')
                ->get()
                ->groupBy('to_location')
                ->map(fn ($group) => $group->pluck('service_type')->unique()->values()),
        ]);
    }

    public function bulkUpload(Request $request): JsonResponse
    {
        $this->authorizeManage($request);

        $request->validate([
            'file' => ['required', 'file', 'mimes:xlsx,xls,csv,txt', 'max:10240'],
            'mode' => ['nullable', Rule::in(['upsert', 'append', 'replace'])],
        ]);

        $mode = $request->input('mode', 'upsert');

        try {
            $spreadsheet = IOFactory::load($request->file('file')->getRealPath());
        } catch (\Throwable $e) {
            return response()->json([
                'message' => 'Could not read the spreadsheet: ' . $e->getMessage(),
            ], 422);
        }

        $rows = $spreadsheet->getActiveSheet()->toArray(null, true, true, false);
        if (count($rows) < 2) {
            return response()->json(['message' => 'The file is empty.'], 422);
        }

        $header = array_map(fn ($h) => strtolower(trim((string) $h)), $rows[0]);
        $required = ['to_location', 'service_type', 'base_rate', 'base_kg_limit', 'additional_kg_mode'];
        foreach ($required as $col) {
            if (!in_array($col, $header, true)) {
                return response()->json([
                    'message' => "Missing required column '{$col}'. Expected headers: " . implode(', ', array_merge($required, ['additional_kg_rate', 'from_location', 'areas_covered', 'active'])),
                ], 422);
            }
        }

        if ($mode === 'replace') {
            DeliveryRate::query()->delete();
        }

        $created = 0;
        $updated = 0;
        $skipped = [];

        foreach (array_slice($rows, 1) as $rowIndex => $row) {
            $line = $rowIndex + 2;
            if (collect($row)->filter(fn ($v) => $v !== null && $v !== '')->isEmpty()) {
                continue;
            }

            $assoc = [];
            foreach ($header as $i => $col) {
                $assoc[$col] = $row[$i] ?? null;
            }

            $payload = [
                'from_location'      => trim((string) ($assoc['from_location'] ?? 'Chabahil')) ?: 'Chabahil',
                'to_location'        => trim((string) ($assoc['to_location'] ?? '')),
                'service_type'       => strtolower(trim((string) ($assoc['service_type'] ?? ''))),
                'base_rate'          => is_numeric($assoc['base_rate'] ?? null) ? (float) $assoc['base_rate'] : null,
                'base_kg_limit'      => is_numeric($assoc['base_kg_limit'] ?? null) ? (float) $assoc['base_kg_limit'] : null,
                'additional_kg_mode' => strtolower(trim((string) ($assoc['additional_kg_mode'] ?? 'flat'))),
                'additional_kg_rate' => is_numeric($assoc['additional_kg_rate'] ?? null) ? (float) $assoc['additional_kg_rate'] : null,
                'areas_covered'      => $this->parseAreas($assoc['areas_covered'] ?? null),
                'contact_number'     => $this->normalizeContact($assoc['contact_number'] ?? null),
                'active'             => $this->parseBool($assoc['active'] ?? true),
            ];

            $validator = Validator::make($payload, [
                'to_location'        => ['required', 'string', 'max:120'],
                'service_type'       => ['required', Rule::in(DeliveryRate::SERVICE_TYPES)],
                'base_rate'          => ['required', 'numeric', 'min:0'],
                'base_kg_limit'      => ['required', 'numeric', 'min:0'],
                'additional_kg_mode' => ['required', Rule::in(DeliveryRate::ADDITIONAL_MODES)],
                'additional_kg_rate' => ['nullable', 'numeric', 'min:0'],
                'contact_number'     => ['nullable', 'string', 'max:50'],
            ]);

            if ($validator->fails()) {
                $skipped[] = [
                    'row'    => $line,
                    'errors' => $validator->errors()->all(),
                ];
                continue;
            }

            if ($mode === 'append') {
                DeliveryRate::create($payload);
                $created++;
                continue;
            }

            $existing = DeliveryRate::where('to_location', $payload['to_location'])
                ->where('service_type', $payload['service_type'])
                ->where('from_location', $payload['from_location'])
                ->first();

            if ($existing) {
                $existing->update($payload);
                $updated++;
            } else {
                DeliveryRate::create($payload);
                $created++;
            }
        }

        return response()->json([
            'message' => "Imported {$created} new, updated {$updated}, skipped " . count($skipped) . '.',
            'data'    => [
                'mode'    => $mode,
                'created' => $created,
                'updated' => $updated,
                'skipped' => $skipped,
            ],
        ]);
    }

    public function template(Request $request): StreamedResponse
    {
        $this->authorizeManage($request);

        $spreadsheet = new Spreadsheet();
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle('Delivery rates');

        $headers = [
            'to_location', 'service_type', 'base_rate', 'base_kg_limit',
            'additional_kg_mode', 'additional_kg_rate', 'areas_covered',
            'contact_number', 'from_location', 'active',
        ];
        $sheet->fromArray($headers, null, 'A1');

        $samples = [
            ['Boudha',  'inside_valley',   100, 3, 'flat',          50,   'Boudha, Jorpati, Mahankal', '9801234567', 'Chabahil', 1],
            ['Pokhara', 'branch_delivery', 70,  1, 'base_multiply', null, 'Lakeside, Chipledhunga',    '9807654321', 'Chabahil', 1],
            ['Pokhara', 'express_home',    200, 2, 'half_base',     null, '',                          '',           'Chabahil', 1],
            ['Pokhara', 'express_branch',  150, 2, 'half_base',     null, '',                          '',           'Chabahil', 1],
        ];
        $sheet->fromArray($samples, null, 'A2');

        $notes = $spreadsheet->createSheet();
        $notes->setTitle('Instructions');
        $notes->fromArray([
            ['Field',                'Allowed values / format'],
            ['service_type',         'inside_valley | branch_delivery | express_home | express_branch'],
            ['additional_kg_mode',   'flat | base_multiply | half_base'],
            ['additional_kg_rate',   'Required only when additional_kg_mode = flat. Otherwise leave blank.'],
            ['areas_covered',        'Comma separated list of areas, e.g. "Lakeside, Chipledhunga".'],
            ['contact_number',       'Optional branch / driver contact phone number for that destination.'],
            ['active',               '1 (yes) or 0 (no). Defaults to 1.'],
            ['Upsert behaviour',     'Rows with the same from_location + to_location + service_type are updated.'],
        ], null, 'A1');
        $notes->getColumnDimension('A')->setWidth(22);
        $notes->getColumnDimension('B')->setWidth(80);

        $writer = new XlsxWriter($spreadsheet);

        return response()->streamDownload(function () use ($writer) {
            $writer->save('php://output');
        }, 'delivery-rates-template.xlsx', [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ]);
    }

    private function parseAreas($value): array
    {
        if (is_array($value)) return array_values(array_filter(array_map('trim', $value)));
        if ($value === null || $value === '') return [];
        return array_values(array_filter(array_map('trim', preg_split('/[;,|]+/', (string) $value))));
    }

    private function normalizeContact($value): ?string
    {
        if ($value === null || $value === '') return null;
        $s = trim((string) $value);
        return $s === '' ? null : $s;
    }

    private function parseBool($value): bool
    {
        if (is_bool($value)) return $value;
        if (is_numeric($value)) return (int) $value !== 0;
        $v = strtolower(trim((string) $value));
        return in_array($v, ['1', 'true', 'yes', 'y', 'active'], true);
    }

    private function validatePayload(Request $request, bool $partial = false): array
    {
        $required = $partial ? 'sometimes' : 'required';

        return $request->validate([
            'from_location'       => [$required === 'required' ? 'sometimes' : 'sometimes', 'string', 'max:120'],
            'to_location'         => [$required, 'string', 'max:120'],
            'service_type'        => [$required, Rule::in(DeliveryRate::SERVICE_TYPES)],
            'base_rate'           => [$required, 'numeric', 'min:0'],
            'base_kg_limit'       => [$required, 'numeric', 'min:0'],
            'additional_kg_mode'  => [$required, Rule::in(DeliveryRate::ADDITIONAL_MODES)],
            'additional_kg_rate'  => ['nullable', 'numeric', 'min:0'],
            'areas_covered'       => ['nullable', 'array'],
            'areas_covered.*'     => ['string', 'max:120'],
            'contact_number'      => ['nullable', 'string', 'max:50'],
            'active'              => ['sometimes', 'boolean'],
        ]);
    }
}
