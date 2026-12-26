<?php

namespace App\Services\Automation;

use App\Models\Automation;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/** Asks accounting. Only reads; its sentences are for a person. */
class Accounting
{
    /** @return array<string, mixed> */
    public function vendors(Automation $a): array
    {
        $answer = $this->ask($a, 'vendors', [], 30);
        if (! is_array($answer['vendors'] ?? null)) {
            throw new RuntimeException('That address answered, but not as accounting does. Check the address.');
        }

        return $answer;
    }

    /**
     * @param  list<string>  $numbers
     * @return list<array<string, mixed>>
     */
    public function parcels(Automation $a, array $numbers): array
    {
        return $numbers === [] ? [] : (array) ($this->ask($a, 'parcels', ['numbers' => implode(',', $numbers)], 8)['parcels'] ?? []);
    }

    private function ask(Automation $a, string $what, array $query, int $seconds): array
    {
        if ($a->address() === '' || blank($a->accounting_key)) {
            throw new RuntimeException("Accounting's key is not set yet. An admin does that under Automation.");
        }
        try {
            // The key goes to this address and to no other it might point at.
            $answer = Http::timeout($seconds)->connectTimeout(5)->withoutRedirecting()->acceptJson()->withToken($a->accounting_key)->get($a->address().'/api/support/'.$what, $query);
        } catch (\Throwable) {
            throw new RuntimeException('Accounting could not be reached.');
        }
        if (! $answer->successful() || ! is_array($answer->json())) {
            throw new RuntimeException(match (true) {
                $answer->status() === 401 => 'Accounting refused the key. Make a new one there and paste it here.',
                $answer->status() === 403 => 'The person who made the key is no admin in accounting any more.',
                $answer->status() === 404 => "Accounting doesn't offer this yet: it needs its own update first.",
                $answer->successful() || $answer->redirect() => 'That address answered, but not as accounting does. Check the address.',
                default => "Accounting answered with an error ({$answer->status()}).",
            });
        }

        return $answer->json();
    }
}
