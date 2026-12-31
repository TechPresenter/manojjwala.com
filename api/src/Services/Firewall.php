<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\Audit;
use App\Core\DB;
use App\Core\Env;
use App\Core\HttpError;
use App\Core\Request;
use App\Core\Settings;

/** Blocked addresses. A blocked visitor can still read pages, but cannot sign in, order, donate or send forms. */
final class Firewall
{
    public static function check(Request $r): void
    {
        if ($r->method === 'GET' && str_starts_with($r->path, '/public/')) return;
        $row = DB::one('SELECT id FROM blocked_ips WHERE ip=? AND (expires_at IS NULL OR expires_at>NOW())', [Request::ip()]);
        if (!$row) return;
        DB::run('UPDATE blocked_ips SET hits=hits+1 WHERE id=?', [$row['id']]);
        throw new HttpError(403, 'Requests from your network are blocked. Please contact us if you think this is a mistake.');
    }

    /** Is the address in a list of addresses and networks such as 203.0.113.0/24? */
    public static function listed(string $ip, string $list): bool
    {
        $mine = @inet_pton($ip);
        foreach (preg_split('/[\s,]+/', $list, -1, PREG_SPLIT_NO_EMPTY) as $entry) {
            [$net, $bits] = explode('/', $entry, 2) + [1 => null];
            $other = @inet_pton($net);
            if ($mine === false || $other === false || strlen($mine) !== strlen($other)) continue;
            $n = $bits === null ? strlen($other) * 8 : max(0, min(strlen($other) * 8, (int) $bits)); $bytes = intdiv($n, 8); $rest = $n % 8;
            if (substr($mine, 0, $bytes) !== substr($other, 0, $bytes)) continue;
            if ($rest === 0 || (ord($mine[$bytes]) >> (8 - $rest)) === (ord($other[$bytes]) >> (8 - $rest))) return true;
        }
        return false;
    }

    /** Cloudflare's own networks (https://www.cloudflare.com/ips): one address there stands for thousands of visitors. */
    private const EDGE = '173.245.48.0/20 103.21.244.0/22 103.22.200.0/22 103.31.4.0/22 141.101.64.0/18 108.162.192.0/18 190.93.240.0/20 188.114.96.0/20 197.234.240.0/22 198.41.128.0/17 162.158.0.0/15 104.16.0.0/13 104.24.0.0/14 172.64.0.0/13 131.0.72.0/22 2400:cb00::/32 2606:4700::/32 2803:f800::/32 2405:b500::/32 2405:8100::/32 2a06:98c0::/29 2c0f:f248::/32';

    public static function mayBlock(string $ip): bool
    {
        $proxies = array_map('trim', explode(',', Env::get('TRUSTED_PROXIES', '127.0.0.1,::1')));
        return filter_var($ip, FILTER_VALIDATE_IP) !== false && !in_array($ip, [...$proxies, '127.0.0.1', '::1'], true) && !self::listed($ip, self::EDGE);
    }

    public static function block(string $ip, string $reason, ?int $hours, string $by): void
    {
        DB::run('INSERT INTO blocked_ips (ip,reason,expires_at,created_by) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE reason=VALUES(reason), expires_at=VALUES(expires_at), created_by=VALUES(created_by), created_at=NOW()', [$ip, mb_substr($reason, 0, 190), $hours ? date('Y-m-d H:i:s', time() + $hours * 3600) : null, $by]);
    }

    /** Called after every failed sign-in. */
    public static function failedLogin(): void
    {
        $cfg = Settings::get('security');
        $ip = Request::ip();
        if (!$cfg['auto_block'] || !self::mayBlock($ip)) return;
        $n = (int) DB::val("SELECT COUNT(*) FROM audit_logs WHERE ip=? AND action IN ('auth.failed','auth.locked','auth.blocked') AND created_at>=DATE_SUB(NOW(), INTERVAL 1 HOUR)", [$ip]);
        if ($n < (int) $cfg['auto_block_after']) return;
        Emails::note('security', 'An address was blocked', "There were $n failed sign-ins within an hour from this address.", [['Address', $ip], ['Blocked for', "{$cfg['auto_block_hours']} hours"]], '/admin/security/ips');
        self::block($ip, "$n failed sign-ins within an hour", (int) $cfg['auto_block_hours'], 'Automatic');
        Audit::log('security.block', 'security', null, "Blocked $ip after $n failed sign-ins");
    }
}
