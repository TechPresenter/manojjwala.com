<?php
declare(strict_types=1);

namespace App\Services;

/** Checks structured data that somebody pastes: what it describes, what is missing, what would help, and where broken code breaks. */
final class LdCheck
{
    /** What Google recommends on top of what SeoAudit::ld asks for. "a|b" means one of them is enough. */
    private const BETTER = [
        'Article' => ['dateModified'], 'NewsArticle' => ['author', 'dateModified'], 'BlogPosting' => ['dateModified'], 'OpinionNewsArticle' => ['headline', 'image', 'datePublished', 'author', 'dateModified'],
        'Book' => ['url', 'image', 'isbn'], 'Product' => ['description', 'offers'], 'VideoObject' => ['description', 'duration', 'contentUrl|embedUrl'], 'Event' => ['endDate', 'eventStatus', 'image', 'description', 'organizer'],
        'Person' => ['url', 'image', 'description', 'sameAs'], 'Organization' => ['url', 'logo', 'sameAs'], 'ProfilePage' => ['dateCreated', 'dateModified'],
    ];
    /** What has to be there and is not in the list of the audit. */
    private const NEEDED = ['ProfilePage' => ['mainEntity'], 'Question' => ['name', 'acceptedAnswer'], 'Answer' => ['text'], 'ListItem' => ['position']];
    private const DATES = ['datePublished', 'dateModified', 'dateCreated', 'uploadDate', 'startDate', 'endDate'];
    private const LINKS = ['url', 'image', 'logo', 'thumbnailUrl', 'contentUrl', 'embedUrl', 'sameAs', 'item'];

    /** The blocks in a pasted text: every ld+json script of some HTML, or the text itself. @return string[] */
    public static function split(string $code): array
    {
        if (!preg_match('/<script\b/i', $code)) return trim($code) === '' ? [] : [trim($code)];
        preg_match_all('#<script\b[^>]*application/ld\+json[^>]*>(.*?)</script\s*>#is', $code, $m);
        return array_map('trim', $m[1]);
    }

    /** @return array{types:string[],broken:string[],missing:string[],better:string[],notes:string[],at:?array{line:int,column:int,near:string,rest:string}} */
    public static function check(string $json): array
    {
        $out = SeoAudit::ld($json) + ['better' => [], 'notes' => [], 'at' => null];
        $data = json_decode($json, true);
        if (!is_array($data)) {
            [$at, $say] = self::stop($json);
            if ($say !== '') { $out['broken'] = [$say]; $out['at'] = self::place($json, $at); }
            return $out;
        }
        $tops = array_is_list($data) ? $data : [$data];
        foreach ($tops as $top) if (is_array($top) && !str_contains((string) json_encode($top['@context'] ?? '', JSON_UNESCAPED_SLASHES), 'schema.org')) $out['missing'][] = '@context with the value https://schema.org';
        if (!$out['types']) $out['missing'][] = '@type, which says what is described';
        $walk = static function (array $node, bool $inner) use (&$walk, &$out): void {
            if (array_is_list($node)) { foreach ($node as $n) if (is_array($n)) $walk($n, $inner); return; }
            $types = array_filter((array) ($node['@type'] ?? []), 'is_string'); $name = implode(', ', $types) ?: 'Without @type';
            $lacks = static fn(array $keys) => array_filter($keys, static fn($need) => !array_filter(explode('|', $need), static fn($k) => !in_array($node[$k] ?? null, [null, '', []], true)));
            $pointer = isset($node['@id']) && count(array_diff(array_keys($node), ['@id', '@type', '@context'])) === 0;
            if (!$pointer) foreach ($types as $type) {
                foreach ($lacks(self::NEEDED[$type] ?? []) as $need) $out['missing'][] = "$type: $need";
                if (!$inner) foreach ($lacks(self::BETTER[$type] ?? []) as $need) $out['better'][] = "$type: " . str_replace('|', ' or ', $need);
            }
            // A year alone is a good date for a book or a career, but not for what Google sorts by day.
            $daily = (bool) preg_match('/Article|BlogPosting|Event|VideoObject/', $name);
            foreach (self::DATES as $k) if (is_string($v = $node[$k] ?? null) && $v !== '' && ($daily || !preg_match('/^\d{4}(-\d\d)?$/', $v))) {
                if (!preg_match('/^\d{4}-\d\d-\d\d(T\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:?\d\d)?)?$/', $v)) $out['missing'][] = "$name: $k has to look like 2026-01-31T18:00:00+05:30";
                elseif (str_contains($v, 'T') && !preg_match('/(Z|[+-]\d\d:?\d\d)$/', $v)) $out['better'][] = "$name: $k without a time zone, such as +05:30";
            }
            foreach (self::LINKS as $k) foreach (is_array($node[$k] ?? null) && !array_is_list($node[$k]) ? [] : (array) ($node[$k] ?? []) as $v) if (is_string($v) && $v !== '' && !preg_match('#^https?://#i', $v)) { $out['missing'][] = "$name: $k needs the whole address with https://"; break; }
            foreach ($node as $key => $n) if (is_array($n)) $walk($n, $inner || $key !== '@graph');
        };
        $walk($data, false);
        if (in_array('FAQPage', $out['types'], true)) $out['notes'][] = 'Google stopped showing questions in its results in 2026. The code does no harm, and other search engines still read it.';
        $out['better'] = array_diff($out['better'], $out['missing']);
        foreach (['types', 'missing', 'better'] as $k) $out[$k] = array_values(array_unique($out[$k]));
        return $out;
    }

    /** json_decode does not say where it stopped, so this reads along until the first wrong sign. @return array{int,string} */
    private static function stop(string $s): array
    {
        $token = '/\G[ \t\r\n]*+(?:([{}\[\],:])|("(?:[^"\\\\\x00-\x1F]++|\\\\(?:["\\\\\/bfnrt]|u[0-9a-fA-F]{4}))*+")|((?:-?(?:0|[1-9]\d*+)(?:\.\d++)?(?:[eE][+-]?\d++)?|true|false|null)(?![\w.]))|(\z))/';
        $at = 0; $open = []; $want = 'value'; $comma = 0;
        while (preg_match($token, $s, $m, PREG_OFFSET_CAPTURE | PREG_UNMATCHED_AS_NULL, $at)) {
            $kind = $m[1][0] ?? ($m[2][0] !== null ? 'text' : ($m[3][0] !== null ? 'value' : 'end')); $pos = $m[0][1] + strlen($m[0][0]) - ($kind === 'end' ? 0 : strlen(ltrim($m[0][0])));
            if ($want === 'done') return $kind === 'end' ? [0, ''] : [$pos, 'There is more after the end of the code. Two blocks belong into separate fields, or into one list with [ ].'];
            if ($kind === 'end') return [strlen(rtrim($s)), $open ? 'The code ends too early: ' . (end($open) === '{' ? '}' : ']') . ' is missing.' : 'There is no code.'];
            $at = $m[0][1] + strlen($m[0][0]);
            $closes = static fn() => ($kind === '}' && end($open) === '{') || ($kind === ']' && end($open) === '[');
            if ($want === 'key' || $want === 'first key') {
                if ($kind === 'text') { $want = 'colon'; continue; }
                if ($kind === '}' && $want === 'first key') { array_pop($open); $want = $open ? 'next' : 'done'; continue; }
                return $kind === '}' ? [$comma, 'There is a comma too many before the closing }.'] : [$pos, 'Here a name in double quotes has to stand, such as "name".'];
            }
            if ($want === 'colon') { if ($kind === ':') { $want = 'value'; continue; } return [$pos, 'A colon is missing before this place.']; }
            if ($want === 'next') {
                if ($kind === ',') { $comma = $pos; $want = end($open) === '{' ? 'key' : 'value'; continue; }
                if ($closes()) { array_pop($open); $want = $open ? 'next' : 'done'; continue; }
                return [$pos, in_array($kind, ['}', ']'], true) ? 'The wrong bracket is closed here: ' . (end($open) === '{' ? '}' : ']') . ' is expected.' : 'A comma is missing before this place.'];
            }
            if ($kind === '{') { $open[] = '{'; $want = 'first key'; continue; }
            if ($kind === '[') { $open[] = '['; $want = 'first value'; continue; }
            if ($kind === 'text' || $kind === 'value') { $want = $open ? 'next' : 'done'; continue; }
            if ($kind === ']' && $want === 'first value') { array_pop($open); $want = $open ? 'next' : 'done'; continue; }
            return $kind === ']' && end($open) === '[' ? [$comma, 'There is a comma too many before the closing ].'] : [$pos, 'A value is missing here.'];
        }
        if (preg_last_error()) return [0, '']; // far too long to read along
        $pos = $at + strspn($s, " \t\r\n", $at); $sign = mb_substr(substr($s, $pos, 8), 0, 1);
        return [$pos, match (true) {
            $sign === '"' => 'This text is not closed with a quotation mark, or it has a line break or a single \ in it.',
            in_array($sign, ["'", '“', '”', '„', '‘', '’', '«'], true) => 'Only straight double quotes " are allowed here.',
            $sign === '/' || $sign === '#' => 'Remarks are not allowed in this code.',
            $sign === '<' => 'This looks like HTML, not like structured data.',
            default => 'This sign does not belong here.',
        }];
    }

    private static function place(string $s, int $at): array
    {
        $before = substr($s, 0, $at); $line = (int) strrpos("\n$before", "\n");
        $rest = strcspn($s, "\r\n", $at);
        return ['line' => substr_count($before, "\n") + 1, 'column' => mb_strlen(substr($before, $line)) + 1, 'near' => mb_substr(ltrim(substr($before, $line)), -40), 'rest' => mb_substr(substr($s, $at, $rest), 0, 40)];
    }
}
