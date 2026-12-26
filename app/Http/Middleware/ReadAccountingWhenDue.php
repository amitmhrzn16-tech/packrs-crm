<?php

namespace App\Http\Middleware;

use App\Models\Automation;
use App\Services\Automation\Reader;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Reads accounting after the answer has gone out, when the last try is 10 minutes old. It hangs on the bell, which
 * every open page asks for, so the figures stay fresh on a server where nothing runs the schedule.
 */
class ReadAccountingWhenDue
{
    public function __construct(private readonly Reader $reader) {}

    public function handle(Request $request, Closure $next): Response
    {
        return $next($request);
    }

    public function terminate(Request $request, Response $response): void
    {
        $a = Automation::current();
        if ($response->isSuccessful() && $a->accounting_on && ($a->tried_at === null || $a->tried_at->lte(now()->subMinutes(10)))) {
            rescue(fn () => $this->reader->run());
        }
    }
}
