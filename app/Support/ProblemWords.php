<?php

namespace App\Support;

/**
 * Which problems a vendor's message mentions, by its words: English, Nepali,
 * and Nepali typed in English letters. Word rules, not a reader: it misses some
 * and now and then sees one that isn't there, so a person settles each.
 *
 * A kind needs a word for the thing AND a word for what is wrong with it, because
 * most messages with "cod" or "parcel" are orders. The same words as in the
 * marketing system and in the reader on the Mac: change them in all three.
 */
final class ProblemWords
{
    /** kind => how a person calls it */
    public const KINDS = [
        'cod' => 'COD not received',
        'pickup' => 'Pickup missed',
        'where' => 'Where is my parcel',
        'damage' => 'Damaged or lost',
        'wrong' => 'Wrong details',
        'return' => 'Return or cancel',
        'complaint' => 'Complaint',
    ];

    private const NOT_YET = 'not|no\s+(?:one|update|payment|reply|response|money|news)|haven\'?t|hasn\'?t|didn\'?t|still|yet|when|late|delay\w*|pending|due|baki|baaki|kahile|kaile|kaila|ka?hile\s+samma|a+yena\w*|a+eko\s*(xaina|chaina|6aina)|aako\s*(xaina|chaina)|xaina|chaina|chhaina|vayena|bhayena|vako\s*(xaina|chaina)|ajhai|ajhei|aile\s*samma|कहिले|आएन|आएको\s*छैन|भएन|छैन|बाकी|अझै|ढिला';

    private const RULES = [
        'cod' => ['cod|payment|paisa|pesa|paise|amount|settle\w*|cash\s?-?out|bhuktani|पैसा|भुक्तानी|सिओडी', self::NOT_YET.'|pathai?\s?di\w*|halna|haldi\w*|send'],
        'pickup' => ['pick\s?-?ups?|pickup|pik\s?-?up|pick\s+garna|uthauna|लिन|पिकअप', self::NOT_YET.'|miss\w*|no\s?one|koi\s+pani|कोही'],
        'where' => ['parcel\w*|package|order|delivery|deliver|saman|samaan|पार्सल|सामान|डेलिभरी', 'where|kaha\w*|kata|kun\s+thau|status|update|track\w*|reach\w*|pugy?o|pugena|pugeko|कहाँ|पुग्यो|पुगेन|'.self::NOT_YET],
        'damage' => ['parcel\w*|package|order|saman|samaan|item|product|box|पार्सल|सामान', 'damag\w*|broken|broke|torn|futy?o|phuty?o|futeko|phuteko|chyatiy?eko|bigri\w*|lost|missing|haray?o|harayeko|haraeko|फुट\w*|हरायो|हराएको|बिग्रि\w*'],
        'wrong' => ['number|address|cod|amount|name|location|phone|price|thegana|नम्बर|ठेगाना|नाम', 'wrong|galat|galti|mistake|incorrect|milena|milaidi\w*|change\s+gar\w*|please\s+change|change\s+the|correct\s+gar\w*|sachyai\w*|गलत|मिलेन'],
        'return' => ['', 'return\w*|cancel\w*|refund\w*|firta|phirta|फिर्ता|क्यान्सिल|रद्द'],
        'complaint' => ['', 'complain\w*|complaint|problem|issue|samasya|samashya|gunaso|worst|bad\s+service|very\s+bad|fed\s?up|समस्या|गुनासो'],
    ];

    /** @return list<string> */
    public static function in(?string $message): array
    {
        $text = mb_strtolower(trim((string) $message));
        if ($text === '') {
            return [];
        }
        $has = fn (string $words): bool => $words === '' || preg_match('/(?<![\p{L}\p{M}\p{N}])(?:'.$words.')(?![\p{L}\p{M}\p{N}])/u', $text) === 1;
        $kinds = array_keys(array_filter(self::RULES, fn (array $r) => $has($r[0]) && $has($r[1])));

        // The general ones only when nothing says it better.
        $sharp = array_diff($kinds, ['where', 'complaint']);

        return array_values(array_filter($kinds, fn (string $k) => ! ($k === 'complaint' && count($kinds) > 1) && ! ($k === 'where' && $sharp !== [])));
    }
}
