<?php
declare(strict_types=1);

namespace App\Core;

final class HttpClient
{
    /** @return array{status:int, body:array, raw:string} */
    public static function json(string $method, string $url, ?array $payload = null, array $headers = [], ?string $basic = null, int $timeout = 20): array
    {
        $curl = curl_init($url);
        $options = [
            CURLOPT_CUSTOMREQUEST => $method, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => $timeout, CURLOPT_CONNECTTIMEOUT => min(8, $timeout),
            CURLOPT_HTTPHEADER => ['Accept: application/json', ...$headers], CURLOPT_FOLLOWLOCATION => false, CURLOPT_USERAGENT => 'ManojJwalaWebsite/1.0',
        ] + self::near($url);
        if ($payload !== null) {
            $options[CURLOPT_POSTFIELDS] = json_encode($payload, JSON_UNESCAPED_UNICODE);
            $options[CURLOPT_HTTPHEADER][] = 'Content-Type: application/json';
        }
        if ($basic !== null) $options[CURLOPT_USERPWD] = $basic;
        $bundle = 'C:/xampp/apache/bin/curl-ca-bundle.crt';
        if (!ini_get('curl.cainfo') && PHP_OS_FAMILY === 'Windows' && is_file($bundle)) $options[CURLOPT_CAINFO] = $bundle;
        curl_setopt_array($curl, $options);
        $raw = curl_exec($curl);
        $status = (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
        if ($raw === false) {
            error_log('HTTP ' . $method . ' ' . parse_url($url, PHP_URL_HOST) . ' failed: ' . curl_error($curl));
            return ['status' => 0, 'body' => [], 'raw' => ''];
        }
        return ['status' => $status, 'body' => json_decode($raw, true) ?: [], 'raw' => $raw];
    }

    /** WEB_INTERNAL_IP: our own website is asked on the server itself, past a CDN such as Cloudflare in front of it. Name and certificate stay the same. */
    public static function near(string $url): array
    {
        $ip = trim((string) Env::get('WEB_INTERNAL_IP', '')); $at = parse_url($url) ?: []; $host = $at['host'] ?? '';
        if ($ip === '' || $host === '' || $host !== parse_url((string) Env::get('WEB_INTERNAL_URL', ''), PHP_URL_HOST)) return [];
        return [CURLOPT_RESOLVE => ["$host:" . ($at['port'] ?? (($at['scheme'] ?? '') === 'http' ? 80 : 443)) . ":$ip"]];
    }
}
