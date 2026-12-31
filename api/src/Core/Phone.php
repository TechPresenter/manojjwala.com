<?php
declare(strict_types=1);

namespace App\Core;

/** Phone numbers. Kept as +919000000000; a number without a dial code is from India. The website follows the same rules in web/src/lib/countries.ts. */
final class Phone
{
    private const HOME = 'IN';
    private static ?array $byDial = null;

    /** [country code, name, dial code, digits after it, is the length right] or null when it is no phone number at all. */
    private static function read(string $value): ?array
    {
        $value = strtr(trim($value), array_combine(['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'], range('0', '9')));
        if (!preg_match('/^[+\d\s().\/-]+$/', $value)) return null;
        $digits = (string) preg_replace('/\D/', '', $value);
        $list = (require dirname(__DIR__, 2) . '/config/countries.php');
        if (self::$byDial === null) foreach ($list['list'] as $iso => $c) self::$byDial[$c[1]][] = $iso;
        $iso = self::HOME;
        if (preg_match('/^\(?(\+|00)/', $value)) {
            if (preg_match('/^\(?00/', $value)) $digits = substr($digits, 2);
            $iso = null;
            foreach ([1, 2, 3] as $n) if (isset(self::$byDial[substr($digits, 0, $n)])) {
                $same = self::$byDial[substr($digits, 0, $n)]; $digits = substr($digits, $n);
                foreach ($same as $x) if ($list['list'][$x][5] !== '' && preg_match('~^(?:' . $list['list'][$x][5] . ')~', $digits)) { $iso = $x; break; }
                $iso ??= array_values(array_intersect($same, $list['main']))[0] ?? $same[0];
                break;
            }
            if ($iso === null) return null;
        }
        [$name, $dial, $lengths, , $trunk] = $list['list'][$iso];
        $fits = static function (string $d) use ($lengths): bool {
            foreach (explode('+', $lengths) as $r) { [$a, $b] = array_pad(explode('-', $r), 2, null); if (strlen($d) >= (int) $a && strlen($d) <= (int) ($b ?? $a)) return true; }
            return false;
        };
        if ($trunk !== '' && str_starts_with($digits, $trunk) && ($trunk[0] === '0' || $dial === '1' || !$fits($digits))) $digits = substr($digits, strlen($trunk));
        if (!$fits($digits) && str_starts_with($digits, $dial) && $fits(substr($digits, strlen($dial)))) $digits = substr($digits, strlen($dial));
        return ['iso' => $iso, 'name' => $name, 'dial' => $dial, 'digits' => $digits, 'ok' => $fits($digits), 'lengths' => $lengths, 'groups' => $list['list'][$iso][3]];
    }

    /** +919000000000, or null when the number cannot be right. */
    public static function normal(?string $value): ?string
    {
        $p = self::read((string) $value);
        return $p && $p['ok'] ? "+{$p['dial']}{$p['digits']}" : null;
    }

    /** What to tell the person who typed it. */
    public static function problem(string $value): string
    {
        $p = self::read($value);
        if (!$p) return 'Enter a phone number with its country code.';
        $need = str_replace(['-', '+'], [' to ', ' or '], $p['lengths']);
        return "A phone number from {$p['name']} has $need digits. This one has " . strlen($p['digits']) . '.';
    }

    /** For people: +91 90000 00000. Older entries that are no phone number stay as they were written. */
    public static function show(?string $value): string
    {
        $p = self::read((string) $value);
        if (!$p || !$p['ok']) return (string) $value;
        $out = []; $at = 0; $sizes = $p['groups'] !== '' ? array_map('intval', str_split($p['groups'])) : [4, 11];
        foreach ($sizes as $i => $n) { $part = $i === count($sizes) - 1 ? substr($p['digits'], $at) : substr($p['digits'], $at, $n); $at += $n; if ($part !== '') $out[] = $part; }
        return "+{$p['dial']} " . implode(' ', $out);
    }

    /** Ten digits for services that work inside India only; null for numbers from elsewhere. */
    public static function indian(?string $value): ?string
    {
        $p = self::read((string) $value);
        return $p && $p['ok'] && $p['iso'] === 'IN' ? $p['digits'] : null;
    }

    /** What to look for in stored numbers when somebody searches for "+91 90000 00000" or "90000-00000". */
    public static function needle(string $term): string
    {
        if (!preg_match('/^[+\d\s().-]{6,}$/', $term)) return $term;
        $p = self::read($term);
        return $p && $p['ok'] ? $p['digits'] : ltrim((string) preg_replace('/\D/', '', $term), '0');
    }
}
