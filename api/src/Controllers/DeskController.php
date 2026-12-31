<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Auth;
use App\Core\DB;
use App\Core\Phone;
use App\Core\Request;
use App\Services\Resources;

/** The search box and the bell at the top of the admin. */
final class DeskController
{
    /** What is waiting for someone, limited to what this person may see. */
    public static function alerts(): array
    {
        $out = [];
        $add = static function (string $permission, string $key, string $sql, string $one, string $many, string $href) use (&$out) {
            if (!Auth::has($permission)) return;
            $n = (int) DB::val($sql);
            if ($n) $out[] = ['key' => $key, 'count' => $n, 'text' => $n === 1 ? $one : str_replace('{n}', (string) $n, $many), 'href' => $href];
        };
        $add('orders.view', 'orders', "SELECT COUNT(*) FROM orders WHERE status IN ('confirmed','processing') OR (status='pending' AND payment_method IN ('cod','manual'))", '1 order to process', '{n} orders to process', '/admin/orders');
        $add('submissions.view', 'messages', "SELECT COUNT(*) FROM form_submissions WHERE status='new'", '1 unread message', '{n} unread messages', '/admin/messages');
        $add('donations.view', 'donations', "SELECT COUNT(*) FROM donations WHERE status='awaiting_verification'", '1 donation to confirm', '{n} donations to confirm', '/admin/donations');
        $add('book_reviews.view', 'book_reviews', "SELECT COUNT(*) FROM book_reviews WHERE status='draft'", '1 review to read', '{n} reviews to read', '/admin/content/book_reviews');
        $add('books.view', 'inventory', 'SELECT COUNT(*) FROM books WHERE track_stock=1 AND has_print=1 AND stock<=low_stock AND deleted_at IS NULL', '1 book is low on stock', '{n} books are low on stock', '/admin/inventory');
        $add('security.view', 'security', "SELECT COUNT(*) FROM users WHERE locked_until>NOW()", '1 account is locked', '{n} accounts are locked', '/admin/security');
        return $out;
    }

    public static function search(Request $r): array
    {
        $q = mb_substr(trim((string) $r->query('q', '')), 0, 80);
        if (mb_strlen($q) < 2) return [];
        $like = DB::like($q); $out = [];
        if (Auth::has('pages.view')) foreach (DB::all('SELECT id,title,slug FROM pages WHERE kind=\'page\' AND deleted_at IS NULL AND (title LIKE ? OR slug LIKE ?) LIMIT 5', [$like, $like]) as $x) $out[] = ['group' => 'Pages', 'title' => $x['title'], 'text' => $x['slug'] === 'home' ? '/' : "/{$x['slug']}", 'href' => "/admin/builder/{$x['id']}"];
        if (Auth::has('orders.view')) foreach (DB::all('SELECT id,number,name,total FROM orders WHERE number LIKE ? OR name LIKE ? OR email LIKE ? OR phone LIKE ? ORDER BY id DESC LIMIT 5', [$like, $like, $like, DB::like(Phone::needle($q))]) as $x) $out[] = ['group' => 'Orders', 'title' => $x['number'], 'text' => "{$x['name']}, ₹" . number_format((float) $x['total']), 'href' => "/admin/orders/{$x['id']}"];
        foreach (array_keys(Resources::all()) as $name) {
            if (count($out) >= 30) break;
            if (!Auth::has("$name.view")) continue;
            $def = Resources::get($name);
            if (!$def['search']) continue;
            foreach (Resources::paginate($def, ['q' => $q, 'per_page' => 4])['items'] as $x) $out[] = ['group' => $def['label'], 'title' => (string) $x[$def['title']], 'text' => (string) ($x['slug'] ?? $x['status'] ?? ''), 'href' => "/admin/content/$name/{$x['id']}"];
        }
        return $out;
    }
}
