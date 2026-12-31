<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\Crypto;
use App\Core\Env;
use App\Core\HttpClient;
use App\Core\HttpError;
use App\Core\Jwt;
use App\Core\Settings;

/** Reads clicks, impressions, positions and the state of single pages from Google Search Console with a service account. */
final class SearchConsole
{
    /** Google's own numbers are ready after about two days. */
    private const LAG = 2;
    /** Where on Google something was shown. The feed and Google News know no search words and no places. */
    public const TYPES = ['web', 'discover', 'googleNews', 'image', 'video'];

    public static function configured(): bool
    {
        $cfg = Settings::get('search_console');
        return $cfg['property'] !== '' && $cfg['service_account'] !== '';
    }

    public static function account(): array
    {
        $a = json_decode((string) Settings::get('search_console')['service_account'], true);
        if (!is_array($a) || empty($a['private_key']) || empty($a['client_email'])) throw new HttpError(422, 'The service account JSON is not complete. Download the key file again and paste all of it.');
        return $a;
    }

    /** The address to add as a user in Search Console, or null. */
    public static function email(): ?string
    {
        try { return Settings::get('search_console')['service_account'] !== '' ? (string) self::account()['client_email'] : null; } catch (HttpError) { return null; }
    }

    private static function token(): string
    {
        $a = self::account(); $name = 'gsc:token:' . substr(hash('sha256', $a['private_key'] . $a['client_email']), 0, 24);
        if (is_string($kept = SeoStore::get($name)) && ($plain = Crypto::decrypt($kept)) !== '') return $plain;
        $aud = Env::get('GOOGLE_TOKEN_URL', 'https://oauth2.googleapis.com/token');
        $head = Jwt::b64('{"alg":"RS256","typ":"JWT"}') . '.' . Jwt::b64(json_encode(['iss' => $a['client_email'], 'scope' => 'https://www.googleapis.com/auth/webmasters.readonly', 'aud' => $aud, 'iat' => time(), 'exp' => time() + 3600]));
        if (!@openssl_sign($head, $signature, $a['private_key'], OPENSSL_ALGO_SHA256)) throw new HttpError(422, 'The private key in the service account JSON could not be used. Download the key file again.');
        $r = Fetch::form($aud, ['grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer', 'assertion' => $head . '.' . Jwt::b64($signature)]);
        if (empty($r['body']['access_token'])) throw new HttpError(502, $r['status'] === 0 ? 'Google did not answer. Try again in a minute.' : 'Google did not accept the service account' . (isset($r['body']['error_description']) ? ': ' . $r['body']['error_description'] : '.'));
        SeoStore::put($name, Crypto::encrypt($r['body']['access_token']), 3000);
        return $r['body']['access_token'];
    }

    private static function call(string $method, string $path, ?array $body = null, int $timeout = 25): array
    {
        $r = HttpClient::json($method, Env::get('GSC_BASE', 'https://searchconsole.googleapis.com') . $path, $body, ['Authorization: Bearer ' . self::token()], null, $timeout);
        if ($r['status'] === 200) return $r['body'];
        $say = (string) ($r['body']['error']['message'] ?? '');
        throw new HttpError($r['status'] === 429 ? 429 : 502, match (true) {
            $r['status'] === 0 => 'Google did not answer. Try again in a minute.',
            $r['status'] === 403 && str_contains($say, 'has not been used') => 'The Search Console API is not switched on in your Google Cloud project yet. Enable it there and wait a few minutes.',
            $r['status'] === 403 => 'Google knows the service account, but it may not see this property. Add ' . self::email() . ' as a user in Search Console, and check how the property is written.',
            $r['status'] === 429 => 'Google asks to slow down: today\'s number of requests is used up.',
            default => 'Search Console: ' . ($say ?: "answer {$r['status']}"),
        });
    }

    /** @return list<array{keys:string[],clicks:int,impressions:int,ctr:float,position:float}> */
    public static function query(string $from, string $to, array $dimensions, int $limit = 1000, array $more = []): array
    {
        $rows = self::call('POST', '/webmasters/v3/sites/' . rawurlencode(Settings::get('search_console')['property']) . '/searchAnalytics/query', ['startDate' => $from, 'endDate' => $to, 'dimensions' => $dimensions, 'rowLimit' => $limit] + $more)['rows'] ?? [];
        return array_map(static fn($r) => ['keys' => $r['keys'] ?? [], 'clicks' => (int) $r['clicks'], 'impressions' => (int) $r['impressions'], 'ctr' => (float) $r['ctr'], 'position' => round((float) ($r['position'] ?? 0), 1)], $rows);
    }

    /** @return array<string,string> the properties this account may read, with its rights */
    public static function sites(): array
    {
        return array_column(self::call('GET', '/webmasters/v3/sites')['siteEntry'] ?? [], 'permissionLevel', 'siteUrl');
    }

    public static function test(): string
    {
        $property = Settings::get('search_console')['property'];
        if ($property === '') throw new HttpError(422, 'Enter the property as well, for example sc-domain:example.com.');
        SeoStore::forget('gsc:');
        $sites = self::sites();
        if (isset($sites[$property]) && $sites[$property] !== 'siteUnverifiedUser') return 'Google accepts the account and it can read this property.';
        throw new HttpError(422, 'The account works, but it may not see “' . $property . '”. ' . ($sites ? 'It can see: ' . implode(', ', array_slice(array_keys($sites), 0, 5)) . '.' : 'Add ' . self::email() . ' as a user of the property in Search Console.'));
    }

    /** The last day Google has numbers for, minus some days. */
    public static function day(int $back = 0): string
    {
        return date('Y-m-d', time() - (self::LAG + $back) * 86400);
    }

    public static function report(int $days, string $type = 'web'): array
    {
        if (!self::configured()) throw new HttpError(409, 'Search Console is not connected yet.');
        if (!in_array($type, self::TYPES, true)) $type = 'web';
        return SeoStore::remember("gsc:report:$type:$days:" . date('Y-m-d-H'), 5400, static function () use ($days, $type) {
            $feed = in_array($type, ['discover', 'googleNews'], true); $kind = ['type' => $type];
            $now = [self::day($days - 1), self::day()]; $before = [self::day(2 * $days - 1), self::day($days)];
            $list = static function (string $dimension, int $limit) use ($now, $before, $kind): array {
                $old = array_column(array_map(static fn($r) => ['k' => $r['keys'][0]] + $r, self::query($before[0], $before[1], [$dimension], 1000, $kind)), null, 'k');
                return array_map(static function ($r) use ($old, $dimension) { $o = $old[$r['keys'][0]] ?? null; return ['key' => $dimension === 'page' ? (Fetch::own($r['keys'][0]) ?? $r['keys'][0]) : $r['keys'][0], 'clicks' => $r['clicks'], 'impressions' => $r['impressions'], 'ctr' => round(100 * $r['ctr'], 1), 'position' => $r['position'], 'before' => $o ? ['clicks' => $o['clicks'], 'impressions' => $o['impressions'], 'position' => $o['position']] : null]; }, self::query($now[0], $now[1], [$dimension], $limit, $kind));
            };
            $sum = static function (string $from, string $to) use ($kind): array { $r = self::query($from, $to, [], 1, $kind)[0] ?? null; return $r ? ['clicks' => $r['clicks'], 'impressions' => $r['impressions'], 'ctr' => round(100 * $r['ctr'], 1), 'position' => $r['position']] : ['clicks' => 0, 'impressions' => 0, 'ctr' => 0, 'position' => 0]; };
            $series = array_column(array_map(static fn($r) => ['day' => $r['keys'][0], 'clicks' => $r['clicks'], 'impressions' => $r['impressions'], 'position' => $r['position']], self::query($now[0], $now[1], ['date'], 500, $kind)), null, 'day');
            $line = [];
            for ($i = $days - 1; $i >= 0; $i--) { $d = self::day($i); $line[] = $series[$d] ?? ['day' => $d, 'clicks' => 0, 'impressions' => 0, 'position' => 0]; }
            // Devices are not counted for the feed on phones; for Google News it depends on the property.
            try { $devices = $type === 'discover' ? [] : $list('device', 5); } catch (HttpError $e) { if (!$feed) throw $e; $devices = []; }
            return ['type' => $type, 'from' => $now[0], 'to' => $now[1], 'totals' => $sum(...$now), 'before' => $sum(...$before), 'days' => $line, 'queries' => $feed ? [] : $list('query', 250), 'pages' => $list('page', 250), 'countries' => $list('country', 30), 'devices' => $devices, 'read_at' => date('Y-m-d H:i:s')];
        });
    }

    /** What Google knows about one page. */
    public static function inspect(string $path): array
    {
        $r = self::call('POST', '/v1/urlInspection/index:inspect', ['inspectionUrl' => Fetch::web() . Fetch::encode($path), 'siteUrl' => Settings::get('search_console')['property'], 'languageCode' => 'en'], 40);
        return $r['inspectionResult']['indexStatusResult'] ?? [];
    }
}
