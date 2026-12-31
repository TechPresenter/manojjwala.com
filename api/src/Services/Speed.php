<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\DB;
use App\Core\Env;
use App\Core\HttpClient;
use App\Core\HttpError;
use App\Core\Settings;

/** Google PageSpeed Insights: a test on Google's computers, and the experience of real Chrome users when there are enough of them. */
final class Speed
{
    private const LAB = ['largest-contentful-paint' => ['lcp', 'Main content visible'], 'first-contentful-paint' => ['fcp', 'First content visible'], 'total-blocking-time' => ['tbt', 'Time the page does not react'], 'cumulative-layout-shift' => ['cls', 'Moving of the layout'], 'speed-index' => ['si', 'Speed index']];
    private const REAL = ['LARGEST_CONTENTFUL_PAINT_MS' => ['lcp', 'Main content visible', 1000, 's'], 'INTERACTION_TO_NEXT_PAINT' => ['inp', 'Answer to a tap', 1, 'ms'], 'CUMULATIVE_LAYOUT_SHIFT_SCORE' => ['cls', 'Moving of the layout', 100, ''], 'FIRST_CONTENTFUL_PAINT_MS' => ['fcp', 'First content visible', 1000, 's'], 'EXPERIMENTAL_TIME_TO_FIRST_BYTE' => ['ttfb', 'First answer of the server', 1000, 's']];

    private static function call(array $query, int $timeout): array
    {
        $key = Settings::get('seo_tools')['pagespeed_key'];
        return HttpClient::json('GET', Env::get('PAGESPEED_BASE', 'https://www.googleapis.com/pagespeedonline/v5/runPagespeed') . '?' . http_build_query($query), null, $key !== '' ? ["X-Goog-Api-Key: $key"] : [], null, $timeout);
    }

    /** Google checks the key before it looks at the address, so an empty question is enough. */
    public static function testKey(): string
    {
        if (Settings::get('seo_tools')['pagespeed_key'] === '') throw new HttpError(422, 'Enter the key and save it first.');
        $r = self::call(['strategy' => 'mobile'], 15); $say = (string) ($r['body']['error']['message'] ?? '');
        if ($r['status'] === 0) throw new HttpError(502, 'Google did not answer. Try again in a minute.');
        if ($r['status'] === 403 || stripos($say, 'api key') !== false) throw new HttpError(422, 'Google does not accept this key: ' . ($say ?: 'no reason given.'));
        return 'Google accepts the key.';
    }

    public static function test(string $path, string $device): array
    {
        if (!Fetch::online()) throw new HttpError(409, 'Google can only test the website once it runs on its own domain.');
        $r = self::call(['url' => Fetch::web() . Fetch::encode($path), 'strategy' => $device, 'category' => 'PERFORMANCE', 'locale' => 'en'], 75);
        $say = (string) ($r['body']['error']['message'] ?? '');
        if ($r['status'] === 0) throw new HttpError(504, 'Google needed more than 75 seconds. Try again, or test another page first.');
        if ($r['status'] === 429) throw new HttpError(429, 'Too many tests without a key today. Add the free Google key to go on.');
        if ($r['status'] !== 200) throw new HttpError(502, 'Google could not test the page' . ($say ? ": $say" : '.'));
        $lab = $r['body']['lighthouseResult'] ?? []; $audits = $lab['audits'] ?? []; $numbers = [];
        foreach (self::LAB as $id => [$key, $label]) if (isset($audits[$id])) $numbers[] = ['key' => $key, 'label' => $label, 'show' => $audits[$id]['displayValue'] ?? '', 'score' => isset($audits[$id]['score']) ? (float) $audits[$id]['score'] : null];
        $advice = [];
        foreach ($audits as $a) {
            $ms = (float) ($a['details']['overallSavingsMs'] ?? max([0, ...array_map('floatval', array_values($a['metricSavings'] ?? []))])); $kb = (float) ($a['details']['overallSavingsBytes'] ?? 0) / 1024;
            if (($a['score'] ?? 1) === null || ($a['score'] ?? 1) >= 0.9 || ($ms < 50 && $kb < 20)) continue;
            $advice[] = ['title' => preg_replace('/\s*\[[^\]]*\]\([^)]*\)/', '', (string) ($a['title'] ?? '')), 'text' => trim((string) preg_replace(['/\[([^\]]*)\]\([^)]*\)/', '/\s*Learn (more|how)[^.]*\./i'], ['$1', ''], (string) ($a['description'] ?? ''))), 'save' => $ms >= 50 ? number_format($ms / 1000, 1) . ' s' : round($kb) . ' KB', 'weight' => $ms + $kb / 10];
        }
        usort($advice, static fn($a, $b) => $b['weight'] <=> $a['weight']);
        $score = $lab['categories']['performance']['score'] ?? null;
        DB::insert('seo_speed', ['hash' => md5($path), 'path' => mb_substr($path, 0, 700), 'device' => $device, 'score' => $score === null ? null : (int) round(100 * $score), 'numbers' => json_encode($numbers, JSON_UNESCAPED_UNICODE), 'field' => json_encode(self::field($r['body']), JSON_UNESCAPED_UNICODE), 'advice' => json_encode(array_slice($advice, 0, 6), JSON_UNESCAPED_UNICODE)]);
        return self::latest($path, $device);
    }

    private static function field(array $body): ?array
    {
        $page = $body['loadingExperience'] ?? []; $own = !empty($page['metrics']) && empty($page['origin_fallback']);
        $from = $own ? $page : ($body['originLoadingExperience'] ?? []);
        if (empty($from['metrics'])) return null;
        $out = [];
        foreach (self::REAL as $id => [$key, $label, $by, $unit]) if (isset($from['metrics'][$id])) { $m = $from['metrics'][$id]; $v = $m['percentile'] / $by; $out[] = ['key' => $key, 'label' => $label, 'show' => number_format($v, $unit === 'ms' ? 0 : ($unit === 's' ? 1 : 2)) . ($unit ? " $unit" : ''), 'grade' => ['FAST' => 'good', 'AVERAGE' => 'middle', 'SLOW' => 'bad'][$m['category'] ?? ''] ?? 'middle']; }
        return ['of' => $own ? 'page' : 'website', 'grade' => ['FAST' => 'good', 'AVERAGE' => 'middle', 'SLOW' => 'bad'][$from['overall_category'] ?? ''] ?? null, 'numbers' => $out];
    }

    public static function latest(string $path, string $device): ?array
    {
        $rows = DB::all('SELECT * FROM seo_speed WHERE hash=? AND device=? ORDER BY id DESC LIMIT 20', [md5($path), $device]);
        if (!$rows) return null;
        $x = $rows[0];
        return ['score' => $x['score'] === null ? null : (int) $x['score'], 'at' => $x['created_at'], 'numbers' => json_decode((string) $x['numbers'], true) ?: [], 'field' => json_decode((string) $x['field'], true), 'advice' => json_decode((string) $x['advice'], true) ?: [], 'history' => array_reverse(array_map(static fn($r) => ['at' => $r['created_at'], 'score' => $r['score'] === null ? null : (int) $r['score']], $rows))];
    }

    /** One page of each main kind, and every page that was tested before. */
    public static function pages(): array
    {
        $out = ['/' => 'Home page']; $names = ['articles' => 'An article', 'books' => 'A book', 'news' => 'A news item', 'videos' => 'A video', 'interviews' => 'An interview', 'podcasts' => 'A podcast', 'events' => 'An event', 'activities' => 'An activity'];
        $all = SeoPages::byPath();
        foreach (['/books' => 'All books', '/articles' => 'All articles'] as $path => $label) if (isset($all[$path])) $out[$path] = $label;
        foreach ($all as $path => $x) if (isset($names[$x['type']]) && empty($x['seo']['noindex'])) { $out[$path] = $names[$x['type']]; unset($names[$x['type']]); }
        foreach (DB::all('SELECT path FROM seo_speed GROUP BY path ORDER BY MAX(id) DESC LIMIT 40') as $x) $out[$x['path']] ??= 'Tested page';
        return array_map(static fn($path, $label) => ['path' => (string) $path, 'label' => $label, 'title' => SeoPages::name((string) $path), 'mobile' => self::latest((string) $path, 'mobile'), 'desktop' => self::latest((string) $path, 'desktop')], array_keys($out), $out);
    }

    /** Average of the newest tests, phones counted twice; null without tests. */
    public static function score(): ?int
    {
        if (!SeoStore::ready()) return null;
        $sum = $n = 0;
        foreach (DB::all('SELECT s.device,s.score FROM seo_speed s JOIN (SELECT MAX(id) id FROM seo_speed WHERE score IS NOT NULL AND created_at>DATE_SUB(NOW(), INTERVAL 90 DAY) GROUP BY hash,device) l ON l.id=s.id') as $x) { $w = $x['device'] === 'mobile' ? 2 : 1; $sum += $w * $x['score']; $n += $w; }
        return $n ? (int) round($sum / $n) : null;
    }

    /** One test per call of cron, until every main page had its turn. */
    public static function auto(): string
    {
        $every = Settings::get('seo_tools')['speed_every'];
        if ($every === 'off') return 'off';
        if (Settings::get('seo_tools')['pagespeed_key'] === '' || !Fetch::online()) return 'not connected';
        foreach (array_slice(self::pages(), 0, 8) as $p) foreach (['mobile', 'desktop'] as $device) {
            if ($p[$device] && strtotime($p[$device]['at']) > time() - ($every === 'month' ? 30 : 7) * 86400) continue;
            if (!SeoStore::due("speed:$device:{$p['path']}", 21600)) continue;
            self::test($p['path'], $device);
            return "{$p['path']} on $device";
        }
        return 'not due';
    }
}
