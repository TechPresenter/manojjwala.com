<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\DB;
use App\Core\Env;
use App\Core\HttpError;
use App\Core\Request;
use App\Core\Settings;

/** Recordings of visits, sent in parts by visitors who agreed. What is typed never leaves their browser. */
final class Replays
{
    private const PART = 3_000_000; // bytes after unpacking
    private const WHOLE = 12_000_000; // packed bytes of one recording

    /** @return array{stop:bool} */
    public static function add(string $raw): array
    {
        $cfg = Settings::get('traffic'); $agent = Traffic::agent(); $stop = ['stop' => true];
        if (!$cfg['replay'] || $agent['device'] === 'bot' || Traffic::skip()) return $stop;
        if (str_starts_with($raw, "\x1f\x8b")) $raw = (string) @gzdecode($raw, self::PART);
        if ($raw === '' || strlen($raw) >= self::PART) throw new HttpError(413, 'This part is too large.');
        $d = json_decode($raw, true, 200); unset($raw);
        if (!is_array($d) || !preg_match('/^[a-f0-9]{16}$/', (string) ($d['id'] ?? '')) || !is_array($d['events'] ?? null) || !$d['events'] || !array_is_list($d['events'])) throw new HttpError(422, 'This part cannot be read.');
        $path = mb_substr((string) strtok((string) ($d['path'] ?? ''), '?'), 0, 255); $part = max(0, min(999, (int) ($d['part'] ?? 0)));
        if (!str_starts_with($path, '/') || preg_match(Traffic::PRIVATE, $path)) return $stop;
        $first = $last = 0;
        foreach ($d['events'] as $e) { if (!is_array($e) || !is_int($e['type'] ?? null) || !is_int($e['timestamp'] ?? null)) throw new HttpError(422, 'This part cannot be read.'); $first = $first ? min($first, $e['timestamp']) : $e['timestamp']; $last = max($last, $e['timestamp']); }
        $row = DB::one('SELECT * FROM replays WHERE id=?', [$d['id']]);
        if (!$row) {
            if ((float) DB::val('SELECT COALESCE(SUM(bytes),0) FROM replays') > max(10, (int) $cfg['replay_mb']) * 1048576) return $stop;
            $come = DB::one("SELECT country, COALESCE(utm_source,referrer_host) source FROM analytics_events WHERE visitor=? AND type='pageview' ORDER BY id LIMIT 1", [$agent['visitor']]);
            DB::run('INSERT IGNORE INTO replays (id,path,paths,device,browser,os,country,source,width,height,first_ms) VALUES (?,?,?,?,?,?,?,?,?,?,?)', [$d['id'], $path, json_encode([]), $agent['device'], $agent['browser'], $agent['os'], $come['country'] ?? null, $come['source'] ?? null, max(0, min(20000, (int) ($d['w'] ?? 0))), max(0, min(20000, (int) ($d['h'] ?? 0))), $first]);
            $row = DB::one('SELECT * FROM replays WHERE id=?', [$d['id']]);
        }
        $seconds = (int) max($row['seconds'], ($last - (int) $row['first_ms']) / 1000);
        if ($seconds > max(1, (int) $cfg['replay_minutes']) * 60 + 60 || (int) $row['bytes'] > self::WHOLE || strtotime($row['created_at']) < time() - 6 * 3600) return $stop;
        $marks = [];
        foreach (array_slice(is_array($d['marks'] ?? null) ? $d['marks'] : [], 0, 300) as $m) if (is_array($m) && in_array($m['k'] ?? '', ['page', 'click', 'rage', 'dead', 'error', 'goal'], true) && is_int($m['t'] ?? null)) $marks[] = ['t' => $m['t'], 'k' => $m['k'], 'l' => mb_substr(is_string($m['l'] ?? null) ? $m['l'] : '', 0, 190)];
        $data = gzencode(json_encode($d['events'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), 7);
        if (!DB::run('INSERT IGNORE INTO replay_parts (replay_id,part,marks,data) VALUES (?,?,?,?)', [$row['id'], $part, json_encode($marks, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), $data])->rowCount()) return ['stop' => false];
        $n = array_count_values(array_column($marks, 'k')); $paths = json_decode((string) $row['paths'], true) ?: [];
        foreach ($marks as $m) if ($m['k'] === 'page' && count($paths) < 60 && end($paths) !== $m['l']) $paths[] = $m['l'];
        DB::run('UPDATE replays SET seconds=GREATEST(seconds,?), paths=?, pages=GREATEST(1,?), clicks=clicks+?, rage=rage+?, dead=dead+?, errors=errors+?, bytes=bytes+? WHERE id=?', [$seconds, json_encode($paths, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), count($paths), $n['click'] ?? 0, $n['rage'] ?? 0, $n['dead'] ?? 0, $n['error'] ?? 0, strlen($data), $row['id']]);
        return ['stop' => $seconds >= max(1, (int) $cfg['replay_minutes']) * 60];
    }

    private static function format(array $x): array
    {
        foreach (['width', 'height', 'seconds', 'pages', 'clicks', 'rage', 'dead', 'errors', 'bytes', 'first_ms'] as $k) $x[$k] = (int) $x[$k];
        return ['paths' => json_decode((string) $x['paths'], true) ?: [$x['path']], 'seen' => (bool) $x['seen'], 'starred' => (bool) $x['starred'], 'live' => strtotime($x['updated_at']) > time() - 45] + $x;
    }

    public static function index(Request $r, string $from, string $to): array
    {
        $w = ['created_at>=?', 'created_at<DATE_ADD(?, INTERVAL 1 DAY)']; $p = [$from, $to];
        foreach (['device', 'country', 'browser', 'source'] as $k) if ($r->query($k) !== null) { $w[] = "$k=?"; $p[] = $r->query($k); }
        if ($r->query('path') !== null) { $w[] = '(path=? OR JSON_CONTAINS(paths,?))'; array_push($p, $r->query('path'), json_encode($r->query('path'), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)); }
        $w[] = match ($r->query('with')) { 'rage' => 'rage>0', 'dead' => 'dead>0', 'errors' => 'errors>0', 'stuck' => '(rage>0 OR dead>0 OR errors>0)', 'starred' => 'starred=1', 'new' => 'seen=0', default => '1=1' };
        $w[] = match ($r->query('length')) { 'short' => 'seconds<30', 'mid' => 'seconds BETWEEN 30 AND 180', 'long' => 'seconds>180', default => '1=1' };
        $sort = ['long' => 'seconds DESC', 'rage' => 'rage*5+dead+errors*3 DESC', 'pages' => 'pages DESC'][$r->query('sort', '')] ?? 'created_at DESC';
        $sql = implode(' AND ', $w); $per = 24; $page = $r->int('page', 1, 1, 100000); $total = (int) DB::val("SELECT COUNT(*) FROM replays WHERE $sql", $p);
        $of = static fn(string $c) => array_column(DB::all("SELECT DISTINCT $c v FROM replays WHERE $c IS NOT NULL ORDER BY 1 LIMIT 200"), 'v');
        return ['items' => array_map(self::format(...), DB::all("SELECT * FROM replays WHERE $sql ORDER BY $sort, id LIMIT $per OFFSET " . ($page - 1) * $per, $p)), 'total' => $total, 'page' => $page, 'pages' => (int) max(1, ceil($total / $per)), 'per_page' => $per, 'on' => (bool) Settings::get('traffic')['replay'], 'stored' => self::stored(), 'choices' => ['path' => $of('path'), 'country' => $of('country'), 'browser' => $of('browser')]];
    }

    public static function stored(): array
    {
        $x = DB::one('SELECT COUNT(*) n, COALESCE(SUM(bytes),0) b FROM replays');
        return ['count' => (int) $x['n'], 'bytes' => (int) $x['b']];
    }

    public static function show(string $id): array
    {
        $x = self::format(DB::one('SELECT * FROM replays WHERE id=?', [$id]) ?? throw new HttpError(404, 'This recording was deleted.'));
        if (!$x['seen']) DB::run('UPDATE replays SET seen=1, updated_at=updated_at WHERE id=?', [$id]);
        $marks = []; $parts = DB::all('SELECT part,marks FROM replay_parts WHERE replay_id=? ORDER BY part', [$id]);
        foreach ($parts as $p) array_push($marks, ...(json_decode((string) $p['marks'], true) ?: []));
        usort($marks, static fn($a, $b) => $a['t'] <=> $b['t']);
        $near = static fn(string $op, string $dir) => DB::val("SELECT id FROM replays WHERE created_at$op? AND id<>? ORDER BY created_at $dir LIMIT 1", [$x['created_at'], $id]);
        return $x + ['marks' => $marks, 'parts' => array_map(static fn($p) => (int) $p['part'], $parts), 'newer' => $near('>=', 'ASC'), 'older' => $near('<=', 'DESC'), 'web' => rtrim(Env::get('WEB_URL', ''), '/')];
    }

    /** One part, sent as it was recorded. */
    public static function part(string $id, int $part): never
    {
        $data = DB::val('SELECT data FROM replay_parts WHERE replay_id=? AND part=?', [$id, $part]) ?? throw new HttpError(404, 'This recording was deleted.');
        header('Content-Type: application/json; charset=utf-8'); header('Cache-Control: private, no-store');
        echo '{"data":', gzdecode($data), '}';
        exit;
    }

    public static function tidy(): int
    {
        $cfg = Settings::get('traffic'); $days = max(1, min(365, (int) $cfg['replay_days']));
        $n = DB::run("DELETE FROM replays WHERE starred=0 AND created_at<DATE_SUB(NOW(), INTERVAL $days DAY)")->rowCount() + DB::run('DELETE FROM replays WHERE seconds<2 AND created_at<DATE_SUB(NOW(), INTERVAL 1 HOUR)')->rowCount();
        // Over the limit the oldest make room, down to nine tenths, so that new visits can be recorded again.
        $room = max(10, (int) $cfg['replay_mb']) * 1048576; $used = (float) DB::val('SELECT COALESCE(SUM(bytes),0) FROM replays');
        if ($used > $room) foreach (DB::all('SELECT id,bytes FROM replays WHERE starred=0 ORDER BY created_at LIMIT 2000') as $x) { if ($used <= $room * .9) break; DB::run('DELETE FROM replays WHERE id=?', [$x['id']]); $used -= $x['bytes']; $n++; }
        return $n;
    }
}
