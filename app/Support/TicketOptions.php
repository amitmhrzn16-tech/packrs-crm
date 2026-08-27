<?php

namespace App\Support;

/**
 * Read-only accessor for the intake taxonomy in config/tickets.php —
 * Channel, Type and Issue Category, the three columns the support desk
 * keeps in its daily ticket log.
 */
class TicketOptions
{
    public const GROUPS = ['channels', 'contact_types', 'issue_categories'];

    /**
     * The [['value' => ..., 'label' => ...], ...] list for one group.
     */
    public static function group(string $group): array
    {
        return array_values(array_filter(
            (array) config("tickets.{$group}", []),
            fn ($row) => is_array($row) && isset($row['value']),
        ));
    }

    /**
     * Stored values for one group — used to build validation rules.
     */
    public static function values(string $group): array
    {
        return array_column(self::group($group), 'value');
    }

    /**
     * Human label for a stored value, falling back to a humanised version of
     * the value itself so rows written before an option was removed still read.
     */
    public static function label(string $group, ?string $value): ?string
    {
        if ($value === null || $value === '') {
            return null;
        }

        foreach (self::group($group) as $row) {
            if ($row['value'] === $value) {
                return $row['label'];
            }
        }

        return ucfirst(str_replace('_', ' ', $value));
    }

    /**
     * Every group at once, for the /tickets/options endpoint.
     */
    public static function all(): array
    {
        return array_combine(
            self::GROUPS,
            array_map(fn ($g) => self::group($g), self::GROUPS),
        );
    }
}
