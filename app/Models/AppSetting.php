<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

class AppSetting extends Model
{
    protected $table = 'app_settings';
    protected $fillable = ['key', 'value'];

    public static function get(string $key, $default = null)
    {
        $all = Cache::remember('app_settings.all', 300, fn () => static::pluck('value', 'key')->all());
        return $all[$key] ?? $default;
    }

    public static function set(string $key, $value): void
    {
        static::updateOrCreate(['key' => $key], ['value' => $value]);
        Cache::forget('app_settings.all');
    }

    public static function many(): array
    {
        return Cache::remember('app_settings.all', 300, fn () => static::pluck('value', 'key')->all());
    }
}
