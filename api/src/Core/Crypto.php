<?php
declare(strict_types=1);

namespace App\Core;

/** AES-256-GCM for secrets at rest (gateway keys, SMTP password, TOTP seeds). */
final class Crypto
{
    private static function key(): string
    {
        return hash('sha256', Env::require('APP_KEY'), true);
    }

    public static function encrypt(string $plain): string
    {
        $iv = random_bytes(12);
        $cipher = openssl_encrypt($plain, 'aes-256-gcm', self::key(), OPENSSL_RAW_DATA, $iv, $tag);
        return 'enc:' . base64_encode($iv . $tag . $cipher);
    }

    public static function decrypt(?string $value): string
    {
        if (!$value || !str_starts_with($value, 'enc:')) return (string) $value;
        $raw = base64_decode(substr($value, 4), true) ?: '';
        if (strlen($raw) < 28) return '';
        $plain = openssl_decrypt(substr($raw, 28), 'aes-256-gcm', self::key(), OPENSSL_RAW_DATA, substr($raw, 0, 12), substr($raw, 12, 16));
        return $plain === false ? '' : $plain;
    }

    public static function token(int $bytes = 20): string
    {
        return bin2hex(random_bytes($bytes));
    }
}
