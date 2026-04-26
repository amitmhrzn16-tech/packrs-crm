<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpFoundation\Response;

/**
 * Verifies that an inbound request actually came from Slack by replaying the
 * HMAC-SHA256 signature scheme described at
 * https://api.slack.com/authentication/verifying-requests-from-slack.
 *
 * Set SLACK_SIGNING_SECRET in .env. If the secret is empty (e.g. dev), the
 * middleware logs a warning and lets the request through — production must
 * have it set.
 */
class VerifySlackSignature
{
    public function handle(Request $request, Closure $next): Response
    {
        $secret = (string) config('services.slack.signing_secret', env('SLACK_SIGNING_SECRET', ''));

        if ($secret === '') {
            Log::warning('Slack signing secret not configured — accepting request unverified.');
            return $next($request);
        }

        $timestamp = (string) $request->header('X-Slack-Request-Timestamp', '');
        $signature = (string) $request->header('X-Slack-Signature', '');

        if ($timestamp === '' || $signature === '') {
            return response()->json(['error' => 'missing slack signature headers'], 401);
        }

        // Reject replays older than 5 minutes (Slack's documented window).
        if (abs(time() - (int) $timestamp) > 300) {
            return response()->json(['error' => 'stale slack request'], 401);
        }

        $body     = (string) $request->getContent();
        $basestr  = "v0:{$timestamp}:{$body}";
        $expected = 'v0=' . hash_hmac('sha256', $basestr, $secret);

        if (!hash_equals($expected, $signature)) {
            return response()->json(['error' => 'invalid slack signature'], 401);
        }

        return $next($request);
    }
}
