<?php

use App\Models\Ticket;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Laravel\Sanctum\PersonalAccessToken;

// Printable ticket view — auth via ?token=<sanctum-plain-text-token> query param
// so it can be opened in a new tab without the SPA's Authorization header.
Route::get('/tickets/{ticket}/print', function (Request $request, Ticket $ticket) {
    $tokenStr = $request->query('token');
    abort_unless($tokenStr, 401, 'Missing token.');

    $accessToken = PersonalAccessToken::findToken($tokenStr);
    abort_unless($accessToken, 401, 'Invalid token.');

    $user = $accessToken->tokenable;
    abort_unless($user && $user->is_active, 401, 'Invalid session.');

    $ticket->load(['assignee', 'creator', 'vendor', 'logs.actor']);

    return view('ticket-print', ['ticket' => $ticket]);
});

Route::view('/', 'spa');

Route::get('/{any}', fn () => view('spa'))
    ->where('any', '^(?!up$)(?!(?:api|sanctum)(?:/|$))(?!tickets/[^/]+/print$).*$');
