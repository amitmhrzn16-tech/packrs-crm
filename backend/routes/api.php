<?php

use App\Http\Controllers\Api\AnalyticsController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\TicketController;
use App\Http\Controllers\Api\UserController;
use App\Http\Controllers\Api\VendorController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

// Public
Route::post('/login', [AuthController::class, 'login']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me', fn (Request $r) => $r->user());
    Route::post('/logout', [AuthController::class, 'logout']);

    // Tickets
    Route::apiResource('tickets', TicketController::class);
    Route::post('tickets/{ticket}/assign', [TicketController::class, 'assign']);
    Route::post('tickets/{ticket}/resolve', [TicketController::class, 'resolve']);
    Route::post('tickets/{ticket}/comments', [TicketController::class, 'comment']);

    // Users / Team
    Route::get('users',            [UserController::class, 'index']);
    Route::post('users',           [UserController::class, 'store']);
    Route::patch('users/{user}',   [UserController::class, 'update']);

    // Vendors / Clients
    Route::get('vendors',                  [VendorController::class, 'index']);
    Route::post('vendors',                 [VendorController::class, 'store']);
    Route::patch('vendors/{vendor}',       [VendorController::class, 'update']);
    Route::delete('vendors/{vendor}',      [VendorController::class, 'destroy']);
    Route::post('vendors/bulk-import',     [VendorController::class, 'bulkImport']);

    // Analytics
    Route::prefix('analytics')->group(function () {
        Route::get('summary',     [AnalyticsController::class, 'summary']);
        Route::get('staff',       [AnalyticsController::class, 'staffPerformance']);
        Route::get('root-causes', [AnalyticsController::class, 'rootCauses']);
        Route::get('trend',       [AnalyticsController::class, 'trend']);
    });
});
