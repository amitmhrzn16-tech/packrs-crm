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
    | Intake taxonomy
    |--------------------------------------------------------------------------
    | Mirrors the columns the support desk keeps in its daily ticket log:
    | Channel (how the contact arrived), Type (who is contacting us) and
    | Issue Category (what the contact is about). Each entry is a stored
    | value plus the label shown in the UI. Values are what live in the
    | database, so rename labels freely but change values with care.
    */
    'channels' => [
        ['value' => 'whatsapp',  'label' => 'WhatsApp'],
        ['value' => 'viber',     'label' => 'Viber'],
        ['value' => 'phone',     'label' => 'Phone call'],
        ['value' => 'email',     'label' => 'Email'],
        ['value' => 'facebook',  'label' => 'Facebook'],
        ['value' => 'instagram', 'label' => 'Instagram'],
        ['value' => 'walk_in',   'label' => 'Walk-in'],
        ['value' => 'slack',     'label' => 'Slack'],
        ['value' => 'web',       'label' => 'Web / CRM'],
    ],

    'contact_types' => [
        ['value' => 'customer', 'label' => 'Customer'],
        ['value' => 'vendor',   'label' => 'Vendor'],
        ['value' => 'client',   'label' => 'Client'],
        ['value' => 'rider',    'label' => 'Rider'],
        ['value' => 'internal', 'label' => 'Internal'],
    ],

    'issue_categories' => [
        ['value' => 'delivery_status',  'label' => 'Delivery status'],
        ['value' => 'delayed_delivery', 'label' => 'Delayed delivery'],
        ['value' => 'damaged_parcel',   'label' => 'Damaged parcel'],
        ['value' => 'lost_parcel',      'label' => 'Lost parcel'],
        ['value' => 'wrong_address',    'label' => 'Wrong address'],
        ['value' => 'pickup_request',   'label' => 'Pickup request'],
        ['value' => 'return_request',   'label' => 'Return request'],
        ['value' => 'refund_billing',   'label' => 'Refund / billing'],
        ['value' => 'rider_behaviour',  'label' => 'Rider behaviour'],
        ['value' => 'cod_remittance',   'label' => 'COD remittance'],
        ['value' => 'general_enquiry',  'label' => 'General enquiry'],
        ['value' => 'other',            'label' => 'Other'],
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
