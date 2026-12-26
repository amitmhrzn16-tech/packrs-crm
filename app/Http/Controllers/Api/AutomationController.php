<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Automation;
use App\Models\ProblemRule;
use App\Models\User;
use App\Models\VendorFigure;
use App\Models\VendorProblem;
use App\Services\Automation\Accounting;
use App\Services\Automation\Reader;
use App\Support\ProblemWords;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use RuntimeException;

/** What runs by itself: the link to accounting, and which problem becomes whose ticket. For admins. */
class AutomationController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $this->admin($request);

        return $this->state();
    }

    public function update(Request $request): JsonResponse
    {
        $this->admin($request);
        $data = $request->validate([
            'accounting_on' => ['sometimes', 'boolean'],
            'tickets' => ['sometimes', Rule::in([Automation::OFF, Automation::PRACTICE, Automation::LIVE])],
            'alerts_on' => ['sometimes', 'boolean'],
            'marketing_on' => ['sometimes', 'boolean'],
        ]);
        $a = Automation::current();
        if (($data['accounting_on'] ?? false) && blank($a->accounting_key)) {
            throw ValidationException::withMessages(['accounting_on' => "Paste accounting's key first."]);
        }
        if (($data['marketing_on'] ?? false) && blank($a->marketing_key)) {
            throw ValidationException::withMessages(['marketing_on' => 'Make a key for marketing first.']);
        }
        if (($data['tickets'] ?? Automation::OFF) !== Automation::OFF && ! ($data['accounting_on'] ?? $a->accounting_on)) {
            throw ValidationException::withMessages(['tickets' => 'Switch on the reading from accounting first.']);
        }
        if (($data['accounting_on'] ?? true) === false) {
            $data['tickets'] = Automation::OFF;
        }
        if (isset($data['tickets']) && $data['tickets'] !== $a->tickets) {
            $data['live_since'] = $data['tickets'] === Automation::LIVE ? now() : null;
        }
        $a->update($data);

        return $this->state();
    }

    /** Tried before it is kept, so a wrong key never replaces a good one. */
    public function link(Request $request, Accounting $accounting): JsonResponse
    {
        $this->admin($request);
        $data = $request->validate(['url' => ['nullable', 'url', 'max:255'], 'key' => ['required', 'string', 'max:255']]);
        $url = rtrim((string) ($data['url'] ?? ''), '/');
        if ($url !== '' && ! str_starts_with($url, 'https://') && ! app()->environment('local', 'testing')) {
            throw ValidationException::withMessages(['url' => 'The address has to start with https://.']);
        }
        $a = Automation::current();
        $a->fill(['accounting_url' => $url ?: null, 'accounting_key' => trim($data['key'])]);
        try {
            $accounting->vendors($a);
        } catch (RuntimeException $e) {
            throw ValidationException::withMessages(['key' => $e->getMessage()]);
        }
        $a->problem = null;
        $a->save();

        return $this->state();
    }

    /** Shown this once: only its hash is kept, and a new one ends the old one. */
    public function marketingKey(Request $request): JsonResponse
    {
        $this->admin($request);
        $key = 'psm_'.Str::random(48);
        Automation::current()->update(['marketing_key' => hash('sha256', $key)]);

        return response()->json(['key' => $key, 'state' => $this->state()->getData()]);
    }

    public function readNow(Request $request, Reader $reader): JsonResponse
    {
        $this->admin($request);
        $reader->run();

        return $this->state();
    }

    public function rule(Request $request, string $kind): JsonResponse
    {
        $this->admin($request);
        abort_unless(isset(ProblemWords::KINDS[$kind]), 404);
        $data = $request->validate([
            'makes_ticket' => ['sometimes', 'boolean'],
            'priority' => ['sometimes', Rule::in(['low', 'normal', 'high', 'urgent'])],
            'role' => ['sometimes', Rule::in(['admin', 'manager', 'agent'])],
            'user_id' => ['sometimes', 'nullable', Rule::exists('users', 'id')->where('is_active', true)->whereNot('role', 'rider')],
        ]);
        ProblemRule::firstOrCreate(['kind' => $kind])->update($data);

        return $this->state();
    }

    private function state(): JsonResponse
    {
        $a = Automation::current();
        $rules = ProblemRule::with('user')->get()->keyBy('kind');

        return response()->json([
            'accounting_on' => $a->accounting_on, 'has_key' => filled($a->accounting_key), 'address' => $a->address(),
            'tickets' => $a->tickets, 'alerts_on' => $a->alerts_on, 'problem' => $a->problem,
            'tried_at' => $a->tried_at?->toIso8601String(), 'figures_read_at' => $a->figures_read_at?->toIso8601String(), 'groups_read_at' => $a->groups_read_at?->toIso8601String(),
            'groups_without_a_vendor' => $a->groups_without_a_vendor ?? [],
            'marketing_on' => $a->marketing_on, 'marketing_has_key' => filled($a->marketing_key), 'marketing_heard_at' => $a->marketing_heard_at?->toIso8601String(), 'own_address' => url('/'),
            'vendors' => VendorFigure::count(), 'waiting' => VendorProblem::open()->count(),
            'rules' => collect(ProblemWords::KINDS)->map(fn (string $label, string $kind) => [
                'kind' => $kind, 'label' => $label, 'makes_ticket' => $rules[$kind]->makes_ticket ?? false, 'priority' => $rules[$kind]->priority ?? 'normal',
                'role' => $rules[$kind]->role ?? 'agent', 'user_id' => $rules[$kind]->user_id ?? null, 'next' => ($rules[$kind] ?? null)?->pick()?->name,
            ])->values(),
            'people' => User::query()->where('is_active', true)->where('role', '!=', 'rider')->orderBy('name')->get(['id', 'name', 'role']),
        ]);
    }

    private function admin(Request $request): void
    {
        abort_unless($request->user()->isAdmin() || $request->user()->hasPermission('settings.manage'), 403, 'Only admins can change what runs by itself.');
    }
}
