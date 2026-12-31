<?php
declare(strict_types=1);

namespace App\Core;

final class RateLimiter
{
    /** The limits in force: the ones from config/limits.php with the changes made in the admin. */
    public static function limits(): array
    {
        $own = Settings::get('limits')['values'] ?? [];
        $out = [];
        foreach (require API_ROOT . '/config/limits.php' as $name => [$group, $label, $max, $minutes, $per]) {
            $out[$name] = ['group' => $group, 'label' => $label, 'max' => (int) ($own[$name]['max'] ?? $max), 'minutes' => (int) ($own[$name]['minutes'] ?? $minutes), 'per' => $per, 'default' => ['max' => $max, 'minutes' => $minutes]];
        }
        return $out;
    }

    /** Counts one hit and throws 429 once the limit for the window is passed. The part before the colon names the limit. */
    public static function hit(string $key, int $limit, int $seconds): void
    {
        $now = time(); $name = explode(':', $key, 2)[0];
        if (isset(self::limits()[$name])) ['max' => $limit, 'minutes' => $minutes] = self::limits()[$name];
        $seconds = isset($minutes) ? $minutes * 60 : $seconds;
        $key = substr($key, 0, 60) . ':' . substr(hash('sha256', $key), 0, 40);
        DB::run('INSERT INTO rate_limits (k,hits,reset_at) VALUES (?,1,?) ON DUPLICATE KEY UPDATE hits=IF(reset_at<=?,1,hits+1), reset_at=IF(reset_at<=?,?,reset_at)', [$key, $now + $seconds, $now, $now, $now + $seconds]);
        $row = DB::one('SELECT hits,reset_at FROM rate_limits WHERE k=?', [$key]);
        if ($row && (int) $row['hits'] > $limit) {
            DB::run('INSERT INTO rate_refusals (name,day,hits) VALUES (?,CURDATE(),1) ON DUPLICATE KEY UPDATE hits=hits+1', [mb_substr($name, 0, 40)]);
            $wait = max(1, (int) $row['reset_at'] - $now);
            if (!headers_sent()) header("Retry-After: $wait");
            throw new HttpError(429, 'Too many attempts. Please try again in ' . ($wait > 90 ? ceil($wait / 60) . ' minutes.' : "$wait seconds."));
        }
        if (random_int(1, 200) === 1) DB::run('DELETE FROM rate_limits WHERE reset_at<?', [$now]);
    }
}
