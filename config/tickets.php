<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Preset Subjects
    |--------------------------------------------------------------------------
    | Surfaced by the WhatsApp/Slack chat bots when a customer or operator
    | starts a new ticket. Each entry has a label (shown to the user) and
    | a default priority. The user picks one by index in the bot flow.
    */
    'preset_subjects' => [
        ['label' => 'Package not delivered',          'priority' => 'high'],
        ['label' => 'Damaged package received',       'priority' => 'high'],
        ['label' => 'Wrong delivery address',         'priority' => 'normal'],
        ['label' => 'Pickup never happened',          'priority' => 'normal'],
        ['label' => 'Delivery delayed',               'priority' => 'normal'],
        ['label' => 'Rider behaviour complaint',      'priority' => 'high'],
        ['label' => 'Refund / billing dispute',       'priority' => 'normal'],
        ['label' => 'Other (provide details below)',  'priority' => 'normal'],
    ],

    /*
    |--------------------------------------------------------------------------
    | Inactivity threshold
    |--------------------------------------------------------------------------
    | After a ticket is created, if no log entry (comment, status change,
    | reassignment) is recorded within this many minutes, the inactivity
    | watcher posts a Slack channel alert.
    */
    'inactivity_minutes' => env('TICKETS_INACTIVITY_MINUTES', 5),

    /*
    |--------------------------------------------------------------------------
    | First-update SLA promise
    |--------------------------------------------------------------------------
    | Used in the bot confirmation message ("…we'll give you an update within
    | X minutes"). Keep aligned with the real ops promise.
    */
    'first_update_minutes' => env('TICKETS_FIRST_UPDATE_MINUTES', 15),

    /*
    |--------------------------------------------------------------------------
    | Auto-share grace window
    |--------------------------------------------------------------------------
    | If no comment has been posted on a new ticket within this many minutes,
    | the auto-share command will post the ticket to the team #general channel
    | so somebody picks it up.
    */
    'auto_share_minutes' => env('TICKETS_AUTO_SHARE_MINUTES', 1),

];
