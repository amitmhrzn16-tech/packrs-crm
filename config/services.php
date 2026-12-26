<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
        'webhook_url'     => env('SLACK_WEBHOOK_URL'),
        'channel'         => env('SLACK_CHANNEL', '#support-tickets'),
        'signing_secret'  => env('SLACK_SIGNING_SECRET'),
        'bot_user_id'     => env('SLACK_BOT_USER_ID'),
        'trigger_words'   => array_filter(array_map('trim', explode(',', (string) env('SLACK_BOT_TRIGGERS', 'ticket,new ticket,/ticket,help')))),
    ],

    'whatsapp' => [
        'endpoint' => env('WHATSAPP_API_ENDPOINT'),
        'token'    => env('WHATSAPP_API_TOKEN'),
        'from'     => env('WHATSAPP_FROM_NUMBER'),
    ],

    // Packrs accounting: vendors, parcels, COD and group problems (Automation page).
    // The key is made there under Settings, Claude, and pasted on that page.
    'accounting' => [
        'url'      => env('ACCOUNTING_URL', 'https://accounts.packrscourier.com.np'),
        'timezone' => 'Asia/Kathmandu',
    ],

    'whatchimp' => [
        'base_url'         => env('WHATCHIMP_BASE_URL', 'https://app.whatchimp.com/api/v1'),
        'token'            => env('WHATCHIMP_API_TOKEN'),
        'phone_number_id'  => env('WHATCHIMP_PHONE_NUMBER_ID'),
        'webhook_secret'   => env('WHATCHIMP_WEBHOOK_SECRET'),
    ],

];
