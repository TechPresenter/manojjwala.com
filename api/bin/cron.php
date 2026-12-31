<?php
/** Run every 10 minutes: php api/bin/cron.php */
declare(strict_types=1);

use App\Controllers\DesignController;
use App\Controllers\FormsController;
use App\Core\DB;
use App\Core\Settings;
use App\Services\Backlinks;
use App\Services\Backup;
use App\Services\Emails;
use App\Services\Flows;
use App\Services\IndexNow;
use App\Services\Indexing;
use App\Services\Rankings;
use App\Services\Resources;
use App\Services\Revalidator;
use App\Services\SearchConsole;
use App\Services\SeoAudit;
use App\Services\SeoStore;
use App\Services\Shop;
use App\Services\Speed;
use App\Services\Traffic;

require __DIR__ . '/../src/bootstrap.php';
if (PHP_SAPI !== 'cli') exit(1);

$jobs = [
    'unpaid orders cancelled' => static fn() => Shop::expireUnpaid(),
    'newsletter' => static function () { $n = 0; DB::run("UPDATE campaigns SET status='sending' WHERE status='scheduled' AND send_at<=NOW() AND deleted_at IS NULL"); foreach (DB::all("SELECT id FROM campaigns WHERE status='sending' AND deleted_at IS NULL") as $c) { FormsController::sendBatch((int) $c['id'], 60); $n++; } return $n; },
    'email flows' => static fn() => Flows::run(),
    'summary for the team' => static fn() => Emails::summary() ? 'sent' : 'not due',
    'scheduled items now live' => static function () {
        $n = DesignController::publishDue(); $paths = []; Resources::freeAddresses();
        foreach (array_keys(Resources::all()) as $name) {
            $def = Resources::get($name);
            if (!isset($def['fields']['publish_at'])) continue;
            $new = DB::all('SELECT * FROM ' . DB::ident($def['table']) . " WHERE status='published' AND deleted_at IS NULL AND publish_at BETWEEN DATE_SUB(NOW(), INTERVAL 11 MINUTE) AND NOW() AND publish_at>updated_at" . implode('', array_map(static fn($c, $v) => ' AND ' . DB::ident($c) . '=' . DB::pdo()->quote($v), array_keys($def['fixed']), $def['fixed'])));
            $n += count($new);
            if (!empty($def['path'])) foreach ($new as $row) $paths[] = str_replace('{slug}', $row['slug'], $def['path']);
        }
        if ($n) Revalidator::now();
        if ($paths && IndexNow::enabled()) IndexNow::submit($paths);
        return $n;
    },
    'backup' => static fn() => Backup::runScheduled() ?? 'not due',
    'statistics tidied' => static fn() => Traffic::tidy(),
    'addresses sent to IndexNow again' => static fn() => IndexNow::retry(),
    'site audit' => static fn() => SeoAudit::auto(45),
    'places in Google' => static fn() => SearchConsole::configured() && SeoStore::due('ranks', 72000) ? Rankings::refresh() : 'not due',
    'pages asked about at Google' => static fn() => SearchConsole::configured() ? Indexing::portion(40) : 'not connected',
    'links on other websites' => static fn() => SeoStore::due('links', 21600) ? Backlinks::portion(30) . ' looked at' . (Settings::get('seo_tools')['bing_api_key'] !== '' && SeoStore::due('bing', 604800) ? ', ' . Backlinks::fromBing() . ' new from Bing' : '') : 'not due',
    'speed test' => static fn() => SeoStore::ready() ? Speed::auto() : 'not set up',
    'old SEO records removed' => static fn() => !SeoStore::ready() ? 'not set up' : DB::run('DELETE FROM seo_cache WHERE until<NOW()')->rowCount() + DB::run('DELETE FROM seo_indexnow WHERE created_at<DATE_SUB(NOW(), INTERVAL 6 MONTH)')->rowCount() + DB::run('DELETE FROM seo_speed WHERE created_at<DATE_SUB(NOW(), INTERVAL 13 MONTH)')->rowCount() + DB::run('DELETE FROM seo_places WHERE day<DATE_SUB(CURDATE(), INTERVAL 16 MONTH)')->rowCount(),
    'old records removed' => static function () {
        $days = max(30, (int) Settings::get('security')['audit_days']);
        return DB::run("DELETE FROM audit_logs WHERE created_at<DATE_SUB(NOW(), INTERVAL $days DAY)")->rowCount()
            + DB::run('DELETE FROM refresh_tokens WHERE expires_at<NOW()')->rowCount()
            + DB::run('DELETE FROM blocked_ips WHERE expires_at<DATE_SUB(NOW(), INTERVAL 30 DAY)')->rowCount()
            + DB::run('DELETE FROM email_log WHERE created_at<DATE_SUB(NOW(), INTERVAL 6 MONTH)')->rowCount()
            + DB::run('DELETE FROM not_found WHERE ignored=0 AND (last_seen<DATE_SUB(NOW(), INTERVAL 6 MONTH) OR (hits=1 AND last_seen<DATE_SUB(NOW(), INTERVAL 30 DAY)))')->rowCount()
            + DB::run('DELETE FROM rate_refusals WHERE day<DATE_SUB(CURDATE(), INTERVAL 60 DAY)')->rowCount()
            + DB::run('DELETE FROM previews WHERE updated_at<DATE_SUB(NOW(), INTERVAL 1 DAY)')->rowCount()
            + DB::run('DELETE FROM rate_limits WHERE reset_at<UNIX_TIMESTAMP()')->rowCount();
    },
];
DB::run("INSERT INTO settings (k,v) VALUES ('_cron',?) ON DUPLICATE KEY UPDATE v=VALUES(v)", [json_encode(date('Y-m-d H:i:s'))]);
$failed = false;
foreach ($jobs as $label => $job) {
    try { echo date('H:i:s'), "  $label: ", $job(), PHP_EOL; }
    catch (Throwable $e) { $failed = true; if ($label === 'backup') Emails::note('backup', 'The backup failed', 'The automatic copy of the website could not be made.', [['Reason', $e->getMessage()]], '/admin/security/backup'); error_log("cron [$label] $e"); echo "$label FAILED: {$e->getMessage()}", PHP_EOL; }
}
exit($failed ? 1 : 0);
