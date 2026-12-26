<?php

use App\Http\Controllers\Api\AnalyticsController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\AutomationController;
use App\Http\Controllers\Api\ChatController;
use App\Http\Controllers\Api\MarketingNoticeController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\RoleController;
use App\Http\Controllers\Api\SettingsController;
use App\Http\Controllers\Api\DeliveryRateController;
use App\Http\Controllers\Api\TicketController;
use App\Http\Controllers\Api\TicketStatusController;
use App\Http\Controllers\Api\TodoController;
use App\Http\Controllers\Api\UserController;
use App\Http\Controllers\Api\VendorCareController;
use App\Http\Controllers\Api\VendorController;
use App\Http\Controllers\Api\Webhooks\SlackWebhookController;
use App\Http\Controllers\Api\Webhooks\WhatsAppWebhookController;
use App\Http\Middleware\ReadAccountingWhenDue;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

// Public
Route::post('/login', [AuthController::class, 'login']);

// Chat-bot webhooks (must stay outside auth:sanctum — providers don't carry our session token).
Route::get('/webhooks/whatsapp',  [WhatsAppWebhookController::class, 'verify']);
Route::post('/webhooks/whatsapp', [WhatsAppWebhookController::class, 'receive']);

Route::get('/webhooks/whatchimp',  [\App\Http\Controllers\Api\Webhooks\WhatChimpWebhookController::class, 'verify']);
Route::post('/webhooks/whatchimp', [\App\Http\Controllers\Api\Webhooks\WhatChimpWebhookController::class, 'receive']);

// The marketing system's news, with the key an admin makes under Automation.
Route::post('/webhooks/marketing', [MarketingNoticeController::class, 'receive'])->middleware('throttle:120,1');

// Slack endpoints are signature-verified using SLACK_SIGNING_SECRET.
Route::middleware('slack.signed')->group(function () {
    Route::post('/webhooks/slack/commands', [SlackWebhookController::class, 'command']);
    Route::post('/webhooks/slack/events',   [SlackWebhookController::class, 'events']);
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me', function (Request $r) {
        $u = $r->user();
        return [
            'id'          => $u->id,
            'name'        => $u->name,
            'email'       => $u->email,
            'role'        => $u->role,
            'role_id'     => $u->role_id,
            'phone'       => $u->phone,
            'is_admin'    => $u->isAdmin(),
            'permissions' => $u->permissionKeys(),
        ];
    });
    Route::post('/logout', [AuthController::class, 'logout']);

    // Tickets
    Route::post('tickets/bulk-delete',     [TicketController::class, 'bulkDelete']);
    Route::apiResource('tickets', TicketController::class);
    Route::post('tickets/{ticket}/assign', [TicketController::class, 'assign']);
    Route::post('tickets/{ticket}/resolve', [TicketController::class, 'resolve']);
    Route::post('tickets/{ticket}/reopen',  [TicketController::class, 'reopen']);
    Route::post('tickets/{ticket}/comments', [TicketController::class, 'comment']);

    // Users / Team
    Route::get('users',            [UserController::class, 'index']);
    Route::post('users',           [UserController::class, 'store']);
    Route::patch('users/{user}',   [UserController::class, 'update']);
    Route::delete('users/{user}',  [UserController::class, 'destroy']);

    // Vendors / Clients
    Route::get('vendors',                  [VendorController::class, 'index']);
    Route::post('vendors',                 [VendorController::class, 'store']);
    Route::patch('vendors/{vendor}',       [VendorController::class, 'update']);
    Route::delete('vendors/{vendor}',      [VendorController::class, 'destroy']);
    Route::post('vendors/bulk-import',     [VendorController::class, 'bulkImport']);

    // From accounting: what a vendor's parcels and COD are, and where a parcel is
    Route::get('vendors/{vendor}/care',       [VendorCareController::class, 'vendor']);
    Route::get('parcels',                     [VendorCareController::class, 'find'])->middleware('throttle:60,1');
    Route::get('tickets/{ticket}/parcels',    [VendorCareController::class, 'ticketParcels'])->middleware('throttle:60,1');

    // What vendors raised on WhatsApp and is no ticket yet
    Route::get('problems',                    [VendorCareController::class, 'problems']);
    Route::post('problems/{problem}/ticket',  [VendorCareController::class, 'ticket']);
    Route::post('problems/{problem}/settle',  [VendorCareController::class, 'settle']);

    // What the marketing system told us
    Route::get('marketing-notices',           [MarketingNoticeController::class, 'index']);

    // What runs by itself
    Route::get('automation',                  [AutomationController::class, 'show']);
    Route::patch('automation',                [AutomationController::class, 'update']);
    Route::post('automation/link',            [AutomationController::class, 'link'])->middleware('throttle:10,1');
    Route::post('automation/marketing-key',   [AutomationController::class, 'marketingKey'])->middleware('throttle:10,1');
    Route::post('automation/read-now',        [AutomationController::class, 'readNow'])->middleware('throttle:6,1');
    Route::patch('automation/rules/{kind}',   [AutomationController::class, 'rule']);

    // Analytics
    Route::prefix('analytics')->group(function () {
        Route::get('summary',     [AnalyticsController::class, 'summary']);
        Route::get('staff',       [AnalyticsController::class, 'staffPerformance']);
        Route::get('root-causes', [AnalyticsController::class, 'rootCauses']);
        Route::get('trend',       [AnalyticsController::class, 'trend']);
    });

    // To-dos
    Route::get('todos/my',      [TodoController::class, 'my']);
    Route::get('todos/report',  [TodoController::class, 'report']);
    Route::get('todos',         [TodoController::class, 'index']);
    Route::post('todos',        [TodoController::class, 'store']);
    Route::patch('todos/{todo}',[TodoController::class, 'update']);
    Route::delete('todos/{todo}',[TodoController::class, 'destroy']);

    // Delivery rate calculator
    Route::get('delivery-rates',                  [DeliveryRateController::class, 'index']);
    Route::get('delivery-rates/locations',        [DeliveryRateController::class, 'locations']);
    Route::get('delivery-rates/template',         [DeliveryRateController::class, 'template']);
    Route::post('delivery-rates/calculate',       [DeliveryRateController::class, 'calculate']);
    Route::post('delivery-rates/bulk-upload',     [DeliveryRateController::class, 'bulkUpload']);
    Route::post('delivery-rates',                 [DeliveryRateController::class, 'store']);
    Route::patch('delivery-rates/{rate}',         [DeliveryRateController::class, 'update']);
    Route::delete('delivery-rates/{rate}',        [DeliveryRateController::class, 'destroy']);

    // Ticket statuses
    Route::get('ticket-statuses',                 [TicketStatusController::class, 'index']);
    Route::post('ticket-statuses',                [TicketStatusController::class, 'store']);
    Route::post('ticket-statuses/reorder',        [TicketStatusController::class, 'reorder']);
    Route::patch('ticket-statuses/{status}',      [TicketStatusController::class, 'update']);
    Route::delete('ticket-statuses/{status}',     [TicketStatusController::class, 'destroy']);

    // Roles & permissions
    // App-wide settings (slack webhook etc.)
    Route::get('settings',         [SettingsController::class, 'index']);
    Route::patch('settings',       [SettingsController::class, 'update']);
    Route::post('settings/slack/test', [SettingsController::class, 'testSlack']);

    Route::get('roles',           [RoleController::class, 'index']);
    Route::post('roles',          [RoleController::class, 'store']);
    Route::patch('roles/{role}',  [RoleController::class, 'update']);
    Route::delete('roles/{role}', [RoleController::class, 'destroy']);

    // Notifications
    Route::get('notifications',                    [NotificationController::class, 'index'])->middleware(ReadAccountingWhenDue::class);
    Route::post('notifications/read-all',          [NotificationController::class, 'readAll']);
    Route::post('notifications/{notification}/read', [NotificationController::class, 'read']);

    // Chat
    Route::get('chat/channels',                    [ChatController::class, 'channels']);
    Route::get('chat/channels/{channel}/messages', [ChatController::class, 'messages']);
    Route::post('chat/channels/{channel}/messages',[ChatController::class, 'send']);
    Route::post('chat/share-ticket',               [ChatController::class, 'shareTicket']);
});
