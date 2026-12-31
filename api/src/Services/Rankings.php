<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\DB;

/** The places of your own search words in Google, as Search Console measured them. */
final class Rankings
{
    public static function add(array $words): int
    {
        $n = 0;
        foreach ($words as $w) {
            $w = mb_strtolower(trim((string) preg_replace('/\s+/u', ' ', strip_tags((string) $w))));
            if ($w === '' || mb_strlen($w) > 180 || (int) DB::val('SELECT COUNT(*) FROM seo_words') >= 500) continue;
            $n += DB::run('INSERT IGNORE INTO seo_words (word) VALUES (?)', [$w])->rowCount();
        }
        return $n;
    }

    /** Fetches the days that are still missing, at most 90. */
    public static function refresh(int $days = 10): int
    {
        $words = array_column(DB::all('SELECT id,word FROM seo_words'), 'id', 'word');
        if (!$words || !SearchConsole::configured()) return 0;
        // Word by word, so that one with few searches is not lost among thousands of others; a long list goes in one question.
        $saved = 0;
        foreach (count($words) > 60 ? [null] : array_keys($words) as $word) {
            $more = $word === null ? [] : ['dimensionFilterGroups' => [['filters' => [['dimension' => 'query', 'operator' => 'equals', 'expression' => (string) $word]]]]];
            $rows = SearchConsole::query(SearchConsole::day($days - 1), SearchConsole::day(), ['date', 'query', 'page'], $word === null ? 25000 : 5000, $more);
            $best = [];
            foreach ($rows as $r) {
                [$day, $query, $page] = $r['keys']; $id = $words[mb_strtolower($query)] ?? null;
                if (!$id) continue;
                $x = $best[$id][$day] ?? ['position' => 999, 'clicks' => 0, 'impressions' => 0, 'page' => null];
                $x['clicks'] += $r['clicks']; $x['impressions'] += $r['impressions'];
                if ($r['position'] < $x['position']) { $x['position'] = $r['position']; $x['page'] = Fetch::own($page) ?? $page; }
                $best[$id][$day] = $x;
            }
            foreach ($best as $id => $list) foreach ($list as $day => $x) { DB::run('REPLACE INTO seo_places (word_id,day,position,clicks,impressions,page) VALUES (?,?,?,?,?,?)', [(int) $id, $day, $x['position'], $x['clicks'], $x['impressions'], mb_substr((string) $x['page'], 0, 700)]); $saved++; }
        }
        SeoStore::put('ranks:read', date('Y-m-d H:i:s'), 86400 * 400);
        return $saved;
    }

    public static function table(): array
    {
        $places = [];
        foreach (DB::all('SELECT * FROM seo_places ORDER BY day') as $p) $places[$p['word_id']][] = $p;
        $avg = static function (array $list, int $days): ?float { $from = SearchConsole::day($days - 1); $l = array_filter($list, static fn($p) => $p['day'] >= $from); $n = array_sum(array_column($l, 'impressions')); return $l ? round(array_sum(array_map(static fn($p) => $p['position'] * max(1, $p['impressions']), $l)) / max($n, count($l)), 1) : null; };
        $out = [];
        foreach (DB::all('SELECT * FROM seo_words ORDER BY word') as $w) {
            $list = $places[$w['id']] ?? []; $last = $list ? end($list) : null; $month = array_filter($list, static fn($p) => $p['day'] >= SearchConsole::day(27)); $wrong = $last && $w['page'] && $last['page'] !== $w['page'] ? $last['page'] : null;
            $seen = array_count_values(array_filter(array_column($month, 'page')));
            $out[] = ['id' => (int) $w['id'], 'word' => $w['word'], 'page' => $w['page'], 'now' => $last ? (float) $last['position'] : null, 'day' => $last['day'] ?? null, 'week' => $avg($list, 7), 'month' => $avg($list, 28), 'best' => $list ? (float) min(array_column($list, 'position')) : null, 'shown_page' => $last['page'] ?? null, 'wrong' => $wrong, 'pages' => count($seen),
                'clicks' => array_sum(array_column($month, 'clicks')), 'impressions' => array_sum(array_column($month, 'impressions')), 'line' => array_map(static fn($p) => [$p['day'], (float) $p['position']], array_values(array_slice($list, -60)))];
        }
        return $out;
    }

    /** Words Google already shows the website for: those close to the top come first. */
    public static function suggestions(): array
    {
        $own = array_flip(array_column(DB::all('SELECT word FROM seo_words'), 'word')); $out = [];
        foreach (SearchConsole::report(28)['queries'] as $q) if (!isset($own[mb_strtolower($q['key'])])) $out[] = ['word' => $q['key'], 'clicks' => $q['clicks'], 'impressions' => $q['impressions'], 'position' => $q['position'], 'near' => $q['position'] > 3 && $q['position'] <= 20];
        usort($out, static fn($a, $b) => [$b['near'], $b['impressions']] <=> [$a['near'], $a['impressions']]);
        return array_slice($out, 0, 100);
    }
}
