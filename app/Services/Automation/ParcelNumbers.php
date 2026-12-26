<?php

namespace App\Services\Automation;

/** The DMS's parcel numbers: eight capital letters and digits, like OZLDI9MH. */
final class ParcelNumbers
{
    /** @return list<string> */
    public static function from(array $numbers): array
    {
        return array_slice(array_values(array_unique(array_filter($numbers, fn ($n) => is_string($n) && preg_match('/^[A-Z0-9]{8}$/', $n) === 1))), 0, 20);
    }

    /** Written in a message, with a letter and a digit in it: a plain word or a price is no parcel. @return list<string> */
    public static function in(string $text): array
    {
        preg_match_all('/(?<![A-Za-z0-9])(?=[A-Z0-9]*[A-Z])(?=[A-Z0-9]*\d)[A-Z0-9]{8}(?![A-Za-z0-9])/', $text, $m);

        return self::from($m[0]);
    }
}
