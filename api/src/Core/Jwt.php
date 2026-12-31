<?php
declare(strict_types=1);

namespace App\Core;

/** HS256 only. The algorithm is fixed here and never read from the token. */
final class Jwt
{
    public static function b64(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    private static function unb64(string $data): string
    {
        return (string) base64_decode(strtr($data, '-_', '+/'));
    }

    public static function issue(string $type, array $claims, int $ttl): string
    {
        $now = time();
        $payload = ['typ' => $type, 'iat' => $now, 'exp' => $now + $ttl] + $claims;
        $head = self::b64('{"alg":"HS256","typ":"JWT"}') . '.' . self::b64(json_encode($payload, JSON_UNESCAPED_UNICODE));
        return $head . '.' . self::b64(hash_hmac('sha256', $head, Env::require('JWT_SECRET'), true));
    }

    public static function verify(string $token, string $type): ?array
    {
        $parts = explode('.', $token);
        if (count($parts) !== 3) return null;
        $expected = hash_hmac('sha256', "$parts[0].$parts[1]", Env::require('JWT_SECRET'), true);
        if (!hash_equals($expected, self::unb64($parts[2]))) return null;
        $payload = json_decode(self::unb64($parts[1]), true);
        if (!is_array($payload) || ($payload['typ'] ?? '') !== $type || ($payload['exp'] ?? 0) < time()) return null;
        return $payload;
    }
}
