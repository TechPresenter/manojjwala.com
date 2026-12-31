<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\{Env, HttpClient};

/** Reads pages: many of our own at once, or one of another website without ever reaching into the server's own network. */
final class Fetch
{
    public const AGENT = 'Mozilla/5.0 (compatible; WebsiteCheckBot/1.0)';

    private static function curl(string $url, int $timeout, array $more = []): \CurlHandle
    {
        $c = curl_init($url);
        $o = [CURLOPT_RETURNTRANSFER => true, CURLOPT_FOLLOWLOCATION => false, CURLOPT_TIMEOUT => $timeout, CURLOPT_CONNECTTIMEOUT => min(8, $timeout), CURLOPT_USERAGENT => self::AGENT, CURLOPT_ENCODING => '', CURLOPT_PROTOCOLS => CURLPROTO_HTTP | CURLPROTO_HTTPS];
        $bundle = 'C:/xampp/apache/bin/curl-ca-bundle.crt';
        if (!ini_get('curl.cainfo') && PHP_OS_FAMILY === 'Windows' && is_file($bundle)) $o[CURLOPT_CAINFO] = $bundle;
        curl_setopt_array($c, array_replace($o, $more)); // an own write function has to come after RETURNTRANSFER
        return $c;
    }

    /** The website's address as visitors know it. */
    public static function web(): string { return rtrim((string) Env::get('WEB_URL', ''), '/'); }

    /** The website as this server reaches it. */
    private static function inside(): string { return rtrim((string) (Env::get('WEB_INTERNAL_URL') ?: self::web()), '/'); }

    public static function host(): string { return strtolower((string) parse_url(self::web(), PHP_URL_HOST)); }

    /** True once the website runs on a real domain, so that Google and others can open it. */
    public static function online(): bool
    {
        if (Env::get('APP_ENV') !== 'production' && Env::bool('SEO_TEST_ONLINE')) return true;
        $host = self::host();
        return str_contains($host, '.') && !filter_var($host, FILTER_VALIDATE_IP) && !str_ends_with($host, '.local') && !str_ends_with($host, '.test');
    }

    /** /path for addresses on this website, null for any other. Keeps only ?page=, drops #parts. */
    public static function own(string $url, string $from = '/'): ?string
    {
        $url = trim($url);
        if ($url === '' || $url[0] === '#' || preg_match('/^(mailto|tel|sms|javascript|data|upi|blob|whatsapp):/i', $url)) return null;
        if (str_starts_with($url, '//')) $url = 'https:' . $url;
        if (preg_match('#^https?://#i', $url)) {
            $host = strtolower((string) parse_url($url, PHP_URL_HOST)); $port = parse_url($url, PHP_URL_PORT);
            $mine = static fn(string $base) => strtolower((string) parse_url($base, PHP_URL_HOST)) === $host && parse_url($base, PHP_URL_PORT) === $port;
            $bare = static fn(string $h) => preg_replace('/^www\./', '', $h);
            if (!$mine(self::web()) && !$mine(self::inside()) && !($port === null && str_contains($host, '.') && $bare($host) === $bare(self::host()))) return null;
        }
        $path = (string) (parse_url($url, PHP_URL_PATH) ?? '');
        if ($path !== '' && $path[0] !== '/') $path = rtrim(dirname($from . 'x'), '/\\') . '/' . $path;
        $path = rawurldecode($path === '' ? '/' : $path);
        $path = '/' . trim((string) preg_replace('#/{2,}#', '/', $path), '/');
        parse_str((string) parse_url($url, PHP_URL_QUERY), $q);
        return mb_substr($path, 0, 600) . (is_string($q['page'] ?? null) && (int) $q['page'] > 1 ? '?page=' . (int) $q['page'] : '');
    }

    public static function encode(string $path): string
    {
        [$p, $q] = array_pad(explode('?', $path, 2), 2, null);
        return implode('/', array_map('rawurlencode', explode('/', $p))) . ($q === null ? '' : "?$q");
    }

    /** Opens pages of our own website side by side. @param string[] $paths @return array<string,array{status:int,location:?string,ms:int,bytes:int,type:string,robots:string,body:string}> */
    public static function pages(array $paths, int $timeout = 20): array
    {
        $all = curl_multi_init(); $handles = []; $heads = [];
        foreach ($paths as $path) {
            $heads[$path] = [];
            $handles[$path] = self::curl(self::inside() . self::encode($path), $timeout, HttpClient::near(self::inside()) + [CURLOPT_HTTPHEADER => ['Accept: text/html'], CURLOPT_HEADERFUNCTION => static function ($_, string $line) use (&$heads, $path) { if (str_contains($line, ':')) { [$k, $v] = explode(':', $line, 2); $heads[$path][strtolower(trim($k))] = trim($v); } return strlen($line); }]);
            curl_multi_add_handle($all, $handles[$path]);
        }
        do { $state = curl_multi_exec($all, $running); if ($running) curl_multi_select($all, 1.0); } while ($running && $state === CURLM_OK);
        $out = [];
        foreach ($handles as $path => $c) {
            $body = (string) curl_multi_getcontent($c);
            $out[$path] = ['status' => (int) curl_getinfo($c, CURLINFO_RESPONSE_CODE), 'location' => $heads[$path]['location'] ?? null, 'ms' => (int) round(1000 * curl_getinfo($c, CURLINFO_STARTTRANSFER_TIME)) ?: (int) round(1000 * curl_getinfo($c, CURLINFO_TOTAL_TIME)), 'bytes' => strlen($body), 'type' => strtolower($heads[$path]['content-type'] ?? ''), 'robots' => strtolower($heads[$path]['x-robots-tag'] ?? ''), 'body' => $body];
            curl_multi_remove_handle($all, $c);
        }
        curl_multi_close($all);
        return $out;
    }

    /** Only addresses anybody on the internet can reach. */
    public static function isPublic(string $ip): bool
    {
        if (preg_match('/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i', $ip, $m)) $ip = $m[1];
        if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) return false;
        if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) { $n = ip2long($ip); foreach ([['100.64.0.0', 10], ['192.0.0.0', 24], ['198.18.0.0', 15], ['224.0.0.0', 4]] as [$net, $bits]) if ($n >> (32 - $bits) === ip2long($net) >> (32 - $bits)) return false; return true; }
        $b = inet_pton($ip); // IPv6: ordinary addresses only, and none that wrap an IPv4 address
        return $b !== false && (ord($b[0]) & 0xE0) === 0x20 && !str_starts_with($b, "\x20\x02") && !str_starts_with($b, "\x20\x01\x00\x00");
    }

    /**
     * Opens a page of another website. The name is looked up first, private addresses are refused, and curl is tied to
     * the address that was checked, also after each redirect.
     * @return array{status:int,url:string,body:string,error:string}
     */
    public static function outside(string $url, int $max = 2_000_000): array
    {
        $test = Env::get('APP_ENV') !== 'production' ? (string) Env::get('SEO_TEST_HOST', '') : '';
        for ($hop = 0; $hop < 5; $hop++) {
            $fail = static fn(string $error) => ['status' => 0, 'url' => $url, 'body' => '', 'error' => $error];
            $p = parse_url($url); $scheme = strtolower($p['scheme'] ?? ''); $host = trim(strtolower($p['host'] ?? ''), '[]');
            if (!in_array($scheme, ['http', 'https'], true) || $host === '' || isset($p['user'])) return $fail('This is not an ordinary web address.');
            $port = $p['port'] ?? ($scheme === 'https' ? 443 : 80); $more = [];
            if ("$host:$port" !== $test) {
                if (!in_array($port, [80, 443], true)) return $fail('Only the usual web ports are opened.');
                $ips = filter_var($host, FILTER_VALIDATE_IP) ? [$host] : (gethostbynamel($host) ?: array_column(@dns_get_record($host, DNS_AAAA) ?: [], 'ipv6'));
                if (!$ips) return $fail('This website was not found.');
                foreach ($ips as $ip) if (!self::isPublic($ip)) return $fail('This address is inside a private network and is not opened.');
                $more[CURLOPT_RESOLVE] = ["$host:$port:" . (str_contains($ips[0], ':') ? "[$ips[0]]" : $ips[0])];
            }
            $body = ''; $next = null;
            $c = self::curl($url, 10, $more + [CURLOPT_HTTPHEADER => ['Accept: text/html'], CURLOPT_WRITEFUNCTION => static function ($_, string $part) use (&$body, $max) { $body .= $part; return strlen($body) > $max ? 0 : strlen($part); }, CURLOPT_HEADERFUNCTION => static function ($_, string $line) use (&$next) { if (stripos($line, 'location:') === 0) $next = trim(substr($line, 9)); return strlen($line); }]);
            curl_exec($c); $status = (int) curl_getinfo($c, CURLINFO_RESPONSE_CODE);
            if ($status === 0) return $fail('This website did not answer.');
            if ($status < 300 || $status >= 400 || !$next) return ['status' => $status, 'url' => $url, 'body' => $body, 'error' => ''];
            $url = preg_match('#^https?://#i', $next) ? $next : (str_starts_with($next, '//') ? "$scheme:$next" : "$scheme://{$p['host']}" . (isset($p['port']) ? ":{$p['port']}" : '') . '/' . ltrim($next, '/'));
        }
        return ['status' => 0, 'url' => $url, 'body' => '', 'error' => 'This address redirects too often.'];
    }

    /** A form post, as Google's sign-in expects it. @return array{status:int,body:array} */
    public static function form(string $url, array $fields): array
    {
        $c = self::curl($url, 15, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => http_build_query($fields), CURLOPT_HTTPHEADER => ['Accept: application/json']]);
        $raw = curl_exec($c);
        return ['status' => (int) curl_getinfo($c, CURLINFO_RESPONSE_CODE), 'body' => json_decode((string) $raw, true) ?: []];
    }
}
