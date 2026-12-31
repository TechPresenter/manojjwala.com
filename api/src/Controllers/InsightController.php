<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Audit;
use App\Core\Auth;
use App\Core\DB;
use App\Core\Mailer;
use App\Core\RateLimiter;
use App\Core\Request;
use App\Core\Settings;
use App\Services\Backup;
use App\Services\Payments;
use App\Services\Resources;
use App\Services\Shop;
use App\Services\Traffic;

/** Dashboard, traffic analytics and SEO checks. */
final class InsightController
{
    public static function collect(Request $r): array
    {
        RateLimiter::hit('collect:' . Request::ip(), 300, 600);
        $device = Traffic::record($r);
        if ($device !== '' && $device !== 'bot' && ($r->str('type', 30) ?: 'pageview') === 'pageview' && preg_match('#^/(articles|news|videos|podcasts|interviews|events|activities|books)/([^/]+)$#', (string) strtok($r->str('path', 500), '?'), $m)) {
            $def = Resources::get($m[1]);
            $scope = $def['fixed'] ? " AND kind='" . $def['fixed']['kind'] . "'" : '';
            DB::run('UPDATE ' . DB::ident($def['table']) . " SET views=views+1, updated_at=updated_at WHERE slug=?$scope", [rawurldecode($m[2])]);
        }
        return ['ok' => $device !== ''] + ($device !== '' && $device !== 'bot' ? Traffic::watch() : []);
    }

    /** ?from=&to= or ?days=, at most two years. */
    public static function span(Request $r): array
    {
        $to = strtotime((string) $r->query('to', '')) ?: time();
        $from = strtotime((string) $r->query('from', '')) ?: $to - ($r->int('days', 30, 1, 730) - 1) * 86400;
        return [date('Y-m-d', max(min($from, $to), $to - 730 * 86400)), date('Y-m-d', max($from, $to))];
    }

    public static function sales(Request $r): array
    {
        [$from, $to] = self::span($r);
        return Shop::report($from, $to, $r->query('export') === 'csv');
    }

    public static function dashboard(): array
    {
        $out = ['cards' => [], 'todo' => []];
        if (Auth::has('analytics.view')) {
            $out['traffic'] = Traffic::daily(date('Y-m-d', time() - 29 * 86400), date('Y-m-d'));
            $out['live'] = (int) DB::val("SELECT COUNT(DISTINCT visitor) FROM analytics_events WHERE created_at>=DATE_SUB(NOW(), INTERVAL 5 MINUTE) AND device<>'bot'");
            $out['cards'][] = ['key' => 'visitors', 'label' => 'Visitors today', 'value' => (int) DB::val("SELECT COUNT(DISTINCT visitor) FROM analytics_events WHERE created_at>=CURDATE() AND device<>'bot'"), 'href' => '/admin/analytics'];
        }
        if (Auth::has('orders.view')) {
            $out['cards'][] = ['key' => 'orders', 'label' => 'Orders to process', 'value' => (int) DB::val("SELECT COUNT(*) FROM orders WHERE status IN ('pending','confirmed','processing')"), 'href' => '/admin/orders'];
            $out['cards'][] = ['key' => 'sales', 'label' => 'Book sales, 30 days', 'value' => (float) DB::val("SELECT COALESCE(SUM(total),0) FROM orders WHERE payment_status='paid' AND created_at>=DATE_SUB(NOW(), INTERVAL 30 DAY)"), 'money' => true, 'href' => '/admin/sales'];
            $out['orders'] = DB::all('SELECT id,number,name,total,status,payment_status,created_at FROM orders ORDER BY id DESC LIMIT 6');
            $out['low_stock'] = DB::all('SELECT id,title,stock FROM books WHERE track_stock=1 AND stock<=low_stock AND deleted_at IS NULL ORDER BY stock LIMIT 6');
        }
        if (Auth::has('donations.view')) $out['cards'][] = ['key' => 'donations', 'label' => 'Donations, 30 days', 'value' => (float) DB::val("SELECT COALESCE(SUM(amount),0) FROM donations WHERE status='received' AND received_at>=DATE_SUB(NOW(), INTERVAL 30 DAY)"), 'money' => true, 'href' => '/admin/donations'];
        if (Auth::has('submissions.view')) $out['cards'][] = ['key' => 'messages', 'label' => 'Unread messages', 'value' => (int) DB::val("SELECT COUNT(*) FROM form_submissions WHERE status='new'"), 'href' => '/admin/messages'];
        if (Auth::has('subscribers.view')) $out['cards'][] = ['key' => 'subscribers', 'label' => 'Subscribers', 'value' => (int) DB::val("SELECT COUNT(*) FROM subscribers WHERE status='active'"), 'href' => '/admin/newsletter'];
        // What the website holds right now.
        $n = static fn(string $sql) => (int) DB::val($sql);
        $out['counts'] = array_filter([
            'live' => $out['live'] ?? null,
            'articles' => Auth::has('articles.view') ? $n("SELECT COUNT(*) FROM articles WHERE " . Resources::LIVE . ' AND deleted_at IS NULL') : null,
            'news' => Auth::has('news.view') ? $n("SELECT COUNT(*) FROM news WHERE " . Resources::LIVE . ' AND deleted_at IS NULL') : null,
            'books' => Auth::has('books.view') ? $n("SELECT COUNT(*) FROM books WHERE " . Resources::LIVE . ' AND deleted_at IS NULL') : null,
            'photos' => Auth::has('photos.view') ? $n("SELECT COUNT(*) FROM photos WHERE " . Resources::LIVE . ' AND deleted_at IS NULL') : null,
            'pages' => Auth::has('pages.view') ? $n("SELECT COUNT(*) FROM pages WHERE kind='page' AND status='published' AND deleted_at IS NULL") : null,
        ], static fn($v) => $v !== null);
        $next = [];
        foreach (array_keys(Resources::all()) as $name) {
            $def = Resources::get($name);
            if (!isset($def['fields']['publish_at']) || !Auth::has("$name.view")) continue;
            $fixed = $def['fixed'] ?? []; // videos, podcasts and interviews share one table
            foreach (DB::all('SELECT id,' . DB::ident($def['title']) . ' title,publish_at at FROM ' . DB::ident($def['table']) . " WHERE status='published' AND publish_at>NOW()" . (empty($def['softDelete']) ? '' : ' AND deleted_at IS NULL') . implode('', array_map(static fn($c) => ' AND ' . DB::ident($c) . '=?', array_keys($fixed))) . ' ORDER BY publish_at LIMIT 6', array_values($fixed)) as $x) $next[] = ['title' => $x['title'], 'kind' => $def['singular'], 'at' => $x['at'], 'href' => "/admin/content/$name/{$x['id']}"];
        }
        if (Auth::has('pages.view')) foreach (DB::all('SELECT id,title,publish_at at FROM pages WHERE publish_at>NOW() AND deleted_at IS NULL ORDER BY publish_at LIMIT 6') as $x) $next[] = ['title' => $x['title'], 'kind' => 'Page', 'at' => $x['at'], 'href' => "/admin/builder/{$x['id']}"];
        if (Auth::has('campaigns.view')) foreach (DB::all("SELECT id,subject title,send_at at FROM campaigns WHERE status='scheduled' ORDER BY send_at LIMIT 6") as $x) $next[] = ['title' => $x['title'], 'kind' => 'Newsletter', 'at' => $x['at'], 'href' => "/admin/content/campaigns/{$x['id']}"];
        usort($next, static fn($a, $b) => $a['at'] <=> $b['at']);
        $out['upcoming'] = array_slice($next, 0, 6);
        if (Auth::has('audit.view')) $out['activity'] = DB::all('SELECT id,user_name,action,summary,created_at FROM audit_logs ORDER BY id DESC LIMIT 8');
        if (!Auth::user()['totp_enabled']) $out['todo'][] = ['text' => 'Turn on two-step login for your account', 'href' => '/admin/account/security'];
        if (Auth::has('settings.edit')) {
            if (!Payments::gateways()) $out['todo'][] = ['text' => 'Add Razorpay or Cashfree keys to take online payments', 'href' => '/admin/settings/payments'];
            if (!Mailer::configured()) $out['todo'][] = ['text' => 'Add SMTP details so order and donation emails are sent', 'href' => '/admin/settings/email'];
            $donate = Settings::get('donate');
            if ($donate['enabled'] && !$donate['upi_id'] && !$donate['bank_account'] && !Payments::gateways()) $out['todo'][] = ['text' => 'Add a UPI ID or bank account so donors can give now', 'href' => '/admin/settings/donate'];
            if (!array_filter(Settings::get('social'))) $out['todo'][] = ['text' => 'Add social media links', 'href' => '/admin/settings/social'];
        }
        if (Auth::has('books.edit') && ($n = (int) DB::val("SELECT COUNT(*) FROM books WHERE price IS NULL AND status='published' AND availability='enquiry' AND deleted_at IS NULL"))) $out['todo'][] = ['text' => "Set prices for $n book(s) shown as “Price on enquiry”", 'href' => '/admin/content/books'];
        if (Auth::has('backups.view') && !Backup::all()) $out['todo'][] = ['text' => 'Make your first backup', 'href' => '/admin/security/backup'];
        return $out;
    }
}
