<?php

namespace App\Providers;

use App\Models\AppSetting;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    /**
     * Overlay any DB-stored settings on top of config so Notification classes
     * etc. pick up live values without code changes. Falls back silently if
     * the table doesn't exist yet (fresh install / pre-migration).
     */
    public function boot(): void
    {
        try {
            if (!Schema::hasTable('app_settings')) {
                return;
            }
            $values = AppSetting::many();
        } catch (\Throwable) {
            return;
        }

        if (!empty($values['slack_webhook'])) {
            config(['services.slack.webhook_url' => $values['slack_webhook']]);
        }
        if (!empty($values['slack_channel'])) {
            config(['services.slack.channel' => $values['slack_channel']]);
        }
        if (!empty($values['whatsapp_token'])) {
            config(['services.whatsapp.token' => $values['whatsapp_token']]);
        }
        if (!empty($values['whatsapp_from'])) {
            config(['services.whatsapp.from'  => $values['whatsapp_from']]);
        }
    }
}
