<?php

namespace App\Support;

/** A Nepali mobile number in one form, the way accounting writes it: "+977 980-1234567" is "9801234567". */
final class Phone
{
    public static function canonical(?string $raw): ?string
    {
        $digits = preg_replace('/\D+/', '', (string) $raw);
        if (strlen($digits) > 10 && str_starts_with($digits, '977')) {
            $digits = substr($digits, 3);
        }
        $digits = substr(ltrim($digits, '0'), -10);

        return strlen($digits) === 10 && $digits[0] === '9' ? $digits : null;
    }
}
