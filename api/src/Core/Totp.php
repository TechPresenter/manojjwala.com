<?php
declare(strict_types=1);

namespace App\Core;

/** RFC 6238 time-based one-time passwords (SHA-1, 6 digits, 30 s). */
final class Totp
{
    private const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

    public static function secret(): string
    {
        $out = '';
        foreach (str_split(random_bytes(32)) as $byte) $out .= self::ALPHABET[ord($byte) & 31];
        return $out;
    }

    public static function code(string $secret, int $step): string
    {
        $bits = '';
        foreach (str_split(strtoupper($secret)) as $char) {
            $pos = strpos(self::ALPHABET, $char);
            if ($pos !== false) $bits .= str_pad(decbin($pos), 5, '0', STR_PAD_LEFT);
        }
        $key = '';
        foreach (str_split($bits, 8) as $chunk) if (strlen($chunk) === 8) $key .= chr((int) bindec($chunk));
        $hash = hash_hmac('sha1', pack('J', $step), $key, true);
        $offset = ord($hash[19]) & 15;
        $number = unpack('N', substr($hash, $offset, 4))[1] & 0x7FFFFFFF;
        return str_pad((string) ($number % 1000000), 6, '0', STR_PAD_LEFT);
    }

    /** Returns the matched time step, or null. Pass $lastStep to reject a code that was already used. */
    public static function match(string $secret, string $code, ?int $lastStep = null): ?int
    {
        $code = preg_replace('/\D/', '', $code);
        $now = intdiv(time(), 30);
        foreach ([0, -1, 1] as $drift) {
            $step = $now + $drift;
            if ($lastStep !== null && $step <= $lastStep) continue;
            if (hash_equals(self::code($secret, $step), $code)) return $step;
        }
        return null;
    }

    public static function uri(string $secret, string $account): string
    {
        return 'otpauth://totp/' . rawurlencode('Manoj Jwala CMS:' . $account) . "?secret=$secret&issuer=" . rawurlencode('Manoj Jwala CMS');
    }
}
