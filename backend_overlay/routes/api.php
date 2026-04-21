<?php

use App\Http\Controllers\Api\AnalyticsController;
use App\Http\Controllers\Api\TicketController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me', fn (Request $r) => $r->user());

    // Tickets
    Route::apiResource('tickets', TicketController::class);
    Route::post('tickets/{ticket}/assign', [TicketController::class, 'assign']);
    Route::post('tickets/{ticket}/resolve', [TicketController::class, 'resolve']);
    Route::post('tickets/{ticket}/comments', [TicketController::class, 'comment']);

    // Analytics
    Route::prefix('analytics')->group(function () {
        Route::get('summary',     [AnalyticsController::class, 'summary']);
        Route::get('staff',       [AnalyticsController::class, 'staffPerformance']);
        Route::get('root-causes', [AnalyticsController::class, 'rootCauses']);
        Route::get('trend',       [AnalyticsController::class, 'trend']);
    });
});
