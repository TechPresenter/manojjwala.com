<?php
declare(strict_types=1);

namespace App\Core;

final class Request
{
    public readonly string $method;
    public readonly string $path;
    public array $params = [];
    private ?array $json = null;
    private ?string $raw = null;

    public function __construct()
    {
        $this->method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
        $path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
        $path = preg_replace('#^/api/v1#', '', $path);
        $this->path = '/' . trim($path, '/');
    }

    public function raw(): string
    {
        return $this->raw ??= (string) file_get_contents('php://input');
    }

    public function body(): array
    {
        if ($this->json !== null) return $this->json;
        if (str_starts_with($_SERVER['CONTENT_TYPE'] ?? '', 'multipart/form-data')) return $this->json = $_POST;
        $raw = $this->raw();
        if ($raw === '') return $this->json = [];
        $data = json_decode($raw, true, 64);
        if (!is_array($data)) throw new HttpError(400, 'The request body is not valid JSON.');
        return $this->json = $data;
    }

    public function input(string $key, mixed $default = null): mixed
    {
        return $this->body()[$key] ?? $default;
    }

    public function str(string $key, int $max = 255): string
    {
        $value = $this->body()[$key] ?? '';
        return is_scalar($value) ? mb_substr(trim((string) $value), 0, $max) : '';
    }

    public function query(string $key, ?string $default = null): ?string
    {
        $value = $_GET[$key] ?? null;
        return is_string($value) && $value !== '' ? $value : $default;
    }

    public function int(string $key, int $default, int $min, int $max): int
    {
        return max($min, min($max, (int) ($this->query($key) ?? $default)));
    }

    public function header(string $name): ?string
    {
        return $_SERVER['HTTP_' . strtoupper(str_replace('-', '_', $name))] ?? null;
    }

    public function bearer(): ?string
    {
        $header = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
        return preg_match('/^Bearer\s+(\S+)$/i', $header, $m) ? $m[1] : null;
    }

    /** Client IP: from our own website when it proves itself with the shared key, or from X-Forwarded-For when the peer is a configured proxy. */
    public static function ip(): string
    {
        $peer = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
        $trusted = array_map('trim', explode(',', Env::get('TRUSTED_PROXIES', '127.0.0.1,::1')));
        $key = (string) Env::get('REVALIDATE_SECRET'); $visitor = $_SERVER['HTTP_X_VISITOR_IP'] ?? '';
        if ($key !== '' && hash_equals($key, $_SERVER['HTTP_X_WEBSITE_KEY'] ?? '') && filter_var($visitor, FILTER_VALIDATE_IP) && !in_array($visitor, $trusted, true)) return $visitor;
        if (!in_array($peer, $trusted, true)) return $peer;
        $chain = array_reverse(array_map('trim', explode(',', $_SERVER['HTTP_X_FORWARDED_FOR'] ?? '')));
        foreach ($chain as $ip) {
            if (filter_var($ip, FILTER_VALIDATE_IP) && !in_array($ip, $trusted, true)) return $ip;
        }
        return $peer;
    }

    public static function userAgent(): string
    {
        return mb_substr($_SERVER['HTTP_USER_AGENT'] ?? '', 0, 255);
    }
}
