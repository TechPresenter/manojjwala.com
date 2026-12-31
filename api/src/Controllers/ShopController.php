<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Audit;
use App\Core\Auth;
use App\Core\DB;
use App\Core\Fields;
use App\Core\HttpError;
use App\Core\Mailer;
use App\Core\Phone;
use App\Core\RateLimiter;
use App\Core\Request;
use App\Core\Settings;
use App\Services\Csv;
use App\Services\Donations;
use App\Services\Emails;
use App\Services\Flows;
use App\Services\MediaStore;
use App\Services\Payments;
use App\Services\Receipts;
use App\Services\Resources;
use App\Services\Shiprocket;
use App\Services\Shop;
use App\Services\Traffic;

/** Cart, checkout, orders and donations: public side first, admin side below. */
final class ShopController
{
    /** Name, email and phone. $more: remarks on other parts of the same form, so that all of them show at once. */
    private static function person(Request $r, bool $phoneRequired, array $more = []): array
    {
        $rules = ['name' => ['type' => 'text', 'label' => 'Name', 'required' => true, 'max' => 160], 'email' => ['type' => 'email', 'label' => 'Email', 'required' => true], 'phone' => ['type' => 'phone', 'label' => 'Phone', 'required' => $phoneRequired]];
        $out = self::fields($rules, $r->body(), $errors);
        $errors += $more;
        if ($errors) throw new HttpError(422, 'Please check the highlighted fields.', $errors);
        return $out;
    }

    private static function fields(array $rules, array $input, ?array &$errors): array
    {
        $out = []; $errors = [];
        foreach ($rules as $key => $rule) {
            try { $out[$key] = Fields::clean($rule, $input[$key] ?? null, $key); } catch (HttpError $e) { $errors += $e->errors; }
        }
        return $out;
    }

    public static function quote(Request $r): array
    {
        RateLimiter::hit('quote:' . Request::ip(), 240, 600);
        $quote = Shop::quote((array) $r->input('items', []), ['coupon' => $r->str('coupon', 40), 'state' => $r->str('state', 80), 'pincode' => $r->str('pincode', 10), 'email' => $r->str('email'), 'method' => $r->str('method', 30)]);
        foreach ($quote['lines'] as &$line) unset($line['ebook_media_id'], $line['track_stock']);
        unset($quote['coupon_id'], $quote['weight_g']);
        return $quote;
    }

    public static function checkout(Request $r): array
    {
        RateLimiter::hit('checkout:' . Request::ip(), 20, 3600);
        // The same attempt sent again, because its answer got lost on the way, leads to the order it already made.
        $attempt = preg_match('/^[a-f0-9-]{36}$/', $r->str('attempt', 40)) ? $r->str('attempt', 40) : null;
        $known = static fn(): ?array => ($o = DB::one("SELECT number,access_token,total FROM orders WHERE attempt=? AND status<>'cancelled'", [$attempt])) ? ['number' => $o['number'], 'token' => $o['access_token'], 'total' => (float) $o['total']] : null;
        if ($attempt) { if ($before = $known()) return $before; DB::run("UPDATE orders SET attempt=NULL WHERE attempt=? AND status='cancelled'", [$attempt]); }
        $address = null; $errors = []; $given = is_array($r->input('address')) ? $r->input('address') : [];
        if (Shop::quote((array) $r->input('items', []), [])['needs_shipping']) {
            $address = self::fields(['line1' => ['type' => 'text', 'label' => 'Address', 'required' => true], 'line2' => ['type' => 'text', 'label' => 'Landmark'], 'city' => ['type' => 'text', 'label' => 'City', 'required' => true, 'max' => 120], 'state' => ['type' => 'select', 'label' => 'State', 'required' => true, 'options' => array_combine(Shop::STATES, Shop::STATES)], 'pincode' => ['type' => 'text', 'label' => 'PIN code', 'required' => true, 'max' => 6]], $given, $errors);
            if (isset($address['pincode']) && !preg_match('/^[1-9]\d{5}$/', $address['pincode'])) $errors['pincode'] = 'Enter a 6-digit PIN code.';
        }
        $customer = self::person($r, true, $errors);
        try { $order = Shop::place(['attempt' => $attempt] + $r->body(), $customer, $address, Request::ip()); }
        catch (\PDOException $e) { if ($attempt && $e->getCode() === '23000' && ($before = $known())) return $before; throw $e; }
        Traffic::goal('order', '/checkout', $order['number'], (float) $order['total']);
        $result = ['number' => $order['number'], 'token' => $order['access_token'], 'total' => (float) $order['total']];
        if (in_array($order['payment_method'], ['razorpay', 'cashfree'], true) && $order['total'] > 0) {
            try {
                $result['payment'] = Payments::start('order', $order, (float) $order['total'], $order['payment_method']);
            } catch (HttpError $e) {
                Shop::setStatus($order['id'], 'cancelled', 'payment could not be started');
                throw $e;
            }
            Flows::orderEvent((int) $order['id'], 'order_placed');
        } else Shop::notify($order['id'], 'placed');
        Shop::stockAlerts();
        return $result;
    }

    /** Another attempt at paying an order that is still unpaid. */
    public static function retryPayment(Request $r): array
    {
        $order = self::byToken($r);
        if (in_array($order['payment_status'], ['paid', 'refunded'], true) || in_array($order['status'], ['cancelled', 'refunded'], true)) throw new HttpError(409, 'This order cannot be paid online.');
        if (!in_array($order['payment_method'], ['razorpay', 'cashfree'], true)) throw new HttpError(409, 'This order is not paid online.');
        RateLimiter::hit('retry:' . $order['id'], 10, 3600);
        return ['payment' => Payments::start('order', $order, (float) $order['total'], $order['payment_method'])];
    }

    private static function byToken(Request $r): array
    {
        $order = DB::one('SELECT * FROM orders WHERE number=?', [$r->params['number']]);
        $token = $r->query('token') ?? $r->str('token');
        if (!$order || !hash_equals($order['access_token'], $token)) throw new HttpError(404, 'Order not found. Check the link in your email.');
        return $order;
    }

    public static function order(Request $r): array
    {
        return Shop::detail((int) self::byToken($r)['id'], false);
    }

    public static function track(Request $r): array
    {
        RateLimiter::hit('track:' . Request::ip(), 12, 900);
        $number = (string) preg_replace('/[\s#]+/u', '', mb_strtoupper($r->str('number', 40)));
        $contact = trim($r->str('contact', 190) ?: $r->str('email', 190)); $mail = str_contains($contact, '@');
        $value = $mail ? (filter_var($contact, FILTER_VALIDATE_EMAIL) ? strtolower($contact) : null) : Phone::normal($contact);
        $errors = array_filter(['number' => $number === '' ? 'Enter the order number.' : null, 'contact' => $contact === '' ? 'Enter the email or mobile number used for the order.' : ($value !== null ? null : ($mail ? 'Enter a valid email address.' : Phone::problem($contact)))]);
        if ($errors) throw new HttpError(422, 'Please check the highlighted fields.', $errors);
        // Numbers follow each other, so one person's orders must not be found by trying them all.
        RateLimiter::hit('track-who:' . hash('sha256', (string) $value), 10, 86400);
        $order = DB::one('SELECT number,access_token FROM orders WHERE number=? AND ' . ($mail ? 'email' : 'phone') . '=?', [$number, $value]);
        if (!$order) throw new HttpError(404, $mail ? 'No order has this number and this email. Check both, or try the mobile number.' : 'No order has this number and this mobile number. Check both, or try the email.');
        return ['number' => $order['number'], 'token' => $order['access_token']];
    }

    public static function verify(Request $r): array
    {
        RateLimiter::hit('verify:' . Request::ip(), 60, 600);
        return Payments::verify($r->body());
    }

    public static function download(Request $r): never
    {
        $row = DB::tx(static function () use ($r) {
            $row = DB::one("SELECT d.*, m.url, m.mime, m.is_private, m.filename, m.size, o.payment_status, o.status FROM downloads d JOIN media m ON m.id=d.media_id JOIN order_items i ON i.id=d.order_item_id JOIN orders o ON o.id=i.order_id WHERE d.token=? FOR UPDATE", [$r->params['token']]);
            if (!$row || $row['payment_status'] !== 'paid' || in_array($row['status'], ['cancelled', 'refunded'], true)) throw new HttpError(404, 'This download link is not valid.');
            if (strtotime($row['expires_at']) < time() || (int) $row['uses'] >= (int) $row['max_uses']) throw new HttpError(410, 'This download link has expired. Please contact us for a new one.');
            DB::run('UPDATE downloads SET uses=uses+1 WHERE id=?', [$row['id']]);
            return $row;
        });
        Traffic::goal('download', '/order', $row['filename']);
        $path = MediaStore::path($row);
        if (!is_file($path)) throw new HttpError(404, 'The file is missing. Please contact us.');
        header('Content-Type: ' . $row['mime']);
        header('Content-Length: ' . filesize($path));
        header('Content-Disposition: attachment; filename="ebook.' . pathinfo($path, PATHINFO_EXTENSION) . '"; filename*=UTF-8\'\'' . rawurlencode($row['filename']));
        header('Cache-Control: private, no-store');
        readfile($path);
        exit;
    }

    public static function storefront(): array
    {
        return Shop::storefront();
    }

    public static function donateOptions(): array
    {
        return ['methods' => Donations::methods()];
    }

    public static function donate(Request $r): array
    {
        RateLimiter::hit('donate:' . Request::ip(), 15, 3600);
        FormsController::assertHuman($r);
        $person = self::person($r, false);
        $purposes = array_map('trim', explode(',', (string) Settings::get('donate')['purposes']));
        $donation = Donations::create($person + ['amount' => (float) $r->input('amount', 0), 'method' => $r->str('method', 30), 'purpose' => in_array($r->str('purpose', 160), $purposes, true) ? $r->str('purpose', 160) : null, 'message' => $r->str('message', 1000) ?: null, 'reference' => $r->str('reference', 120) ?: null, 'is_anonymous' => $r->input('is_anonymous') ? 1 : 0, 'ip' => Request::ip()]);
        $result = ['number' => $donation['number'], 'token' => $donation['access_token']];
        if (in_array($donation['method'], ['razorpay', 'cashfree'], true)) $result['payment'] = Payments::start('donation', $donation, (float) $donation['amount'], $donation['method']);
        else Donations::notify($donation['id']);
        return $result;
    }

    public static function donation(Request $r): array
    {
        $d = DB::one('SELECT * FROM donations WHERE number=?', [$r->params['number']]);
        if (!$d || !hash_equals($d['access_token'], (string) $r->query('token', ''))) throw new HttpError(404, 'Not found.');
        return Donations::present($d);
    }

    public static function receipt(Request $r): never
    {
        $d = DB::one('SELECT * FROM donations WHERE number=?', [$r->params['number']]);
        if (!$d || !hash_equals($d['access_token'], (string) $r->query('token', ''))) throw new HttpError(404, 'Not found.');
        RateLimiter::hit('receipt:' . Request::ip(), 20, 600);
        self::withReceipt($d); Receipts::download($d);
    }

    private static function withReceipt(array $d): void
    {
        if (!Receipts::ready($d)) throw new HttpError(404, $d['status'] === 'received' ? 'Receipts are switched off.' : 'A receipt is ready once the contribution has been received.');
    }

    // ---- Admin ----

    /** WHERE and its values, from the filters of the order and donation lists. */
    private static function filters(Request $r, string $table, array $search, array $statuses): array
    {
        $where = ['1=1']; $params = [];
        $equal = $table === 'orders' ? ['payment_status', 'payment_method', 'source', 'campaign', 'coupon_code'] : ['method', 'purpose', 'source', 'campaign'];
        if ($r->query('status') && in_array($r->query('status'), $statuses, true)) { $where[] = 'status=?'; $params[] = $r->query('status'); }
        foreach ($equal as $key) if ($r->query($key) !== null) { $where[] = "$key=?"; $params[] = $r->query($key); }
        if ($r->query('q')) { $where[] = '(' . implode(' OR ', array_map(static fn($c) => "$c LIKE ?", $search)) . ')'; foreach ($search as $c) $params[] = DB::like($c === 'phone' ? Phone::needle($r->query('q')) : $r->query('q')); }
        foreach (['from' => '>=', 'to' => '<='] as $key => $op) if ($t = strtotime((string) $r->query($key, ''))) { $where[] = "DATE(created_at)$op?"; $params[] = date('Y-m-d', $t); }
        $money = $table === 'orders' ? 'total' : 'amount';
        foreach (['min' => '>=', 'max' => '<='] as $key => $op) if (is_numeric($r->query($key))) { $where[] = "$money$op?"; $params[] = (float) $r->query($key); }
        if ($table === 'orders' && in_array($r->query('format'), ['print', 'ebook'], true)) { $where[] = 'EXISTS (SELECT 1 FROM order_items i WHERE i.order_id=orders.id AND i.format=?)'; $params[] = $r->query('format'); }
        if ($table === 'orders' && $r->query('book_id')) { $where[] = 'EXISTS (SELECT 1 FROM order_items i WHERE i.order_id=orders.id AND i.book_id=?)'; $params[] = (int) $r->query('book_id'); }
        return [implode(' AND ', $where), $params];
    }

    private static function listing(Request $r, string $table, array $search, array $statuses, string $columns): array
    {
        [$sql, $params] = self::filters($r, $table, $search, $statuses);
        $money = $table === 'orders' ? 'total' : 'amount';
        $per = $r->int('per_page', 20, 1, 100); $page = $r->int('page', 1, 1, 100000);
        $sum = DB::one("SELECT COUNT(*) n, COALESCE(SUM($money),0) amount FROM $table WHERE $sql", $params);
        // Values that really occur, for the filter menus.
        $facets = [];
        foreach ($table === 'orders' ? ['payment_method', 'source', 'campaign', 'coupon_code'] : ['method', 'purpose', 'source', 'campaign'] as $c) $facets[$c] = DB::run("SELECT DISTINCT $c FROM $table WHERE $c IS NOT NULL AND $c<>'' ORDER BY 1 LIMIT 60")->fetchAll(\PDO::FETCH_COLUMN);
        $sort = in_array($r->query('sort'), [$money, "-$money", 'id', '-id'], true) ? $r->query('sort') : '-id';
        $order = ltrim($sort, '-') . ($sort[0] === '-' ? ' DESC' : ' ASC');
        return ['items' => DB::all("SELECT $columns FROM $table WHERE $sql ORDER BY $order, id DESC LIMIT $per OFFSET " . ($page - 1) * $per, $params), 'total' => (int) $sum['n'], 'amount' => (float) $sum['amount'], 'page' => $page, 'per_page' => $per, 'pages' => (int) max(1, ceil($sum['n'] / $per)), 'counts' => DB::all("SELECT status, COUNT(*) n FROM $table GROUP BY status"), 'facets' => $facets];
    }

    private const ORDER_STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'];
    private const DONATION_STATUSES = ['pending', 'awaiting_verification', 'received', 'failed', 'refunded'];

    private const ORDER_SEARCH = ['number', 'name', 'email', 'phone', 'tracking_number'];

    public static function orders(Request $r): array
    {
        $columns = "id,number,name,email,phone,status,payment_status,payment_method,total,source,campaign,created_at,(SELECT GROUP_CONCAT(DISTINCT i.format) FROM order_items i WHERE i.order_id=orders.id) formats,(SELECT COALESCE(SUM(i.qty),0) FROM order_items i WHERE i.order_id=orders.id) books";
        if ($r->query('export') === 'csv') {
            Auth::can('orders.export');
            [$sql, $params] = self::filters($r, 'orders', self::ORDER_SEARCH, self::ORDER_STATUSES);
            Audit::log('orders.export', 'orders', null, 'Exported orders');
            Csv::send('orders', DB::all("SELECT $columns,subtotal,discount,shipping,coupon_code,tracking_number FROM orders WHERE $sql ORDER BY id DESC", $params));
        }
        return self::listing($r, 'orders', self::ORDER_SEARCH, self::ORDER_STATUSES, $columns);
    }

    /** The same change for several orders. Orders that cannot take it are reported and left as they were. */
    public static function bulkOrders(Request $r): array
    {
        $status = $r->str('status', 20); $failed = []; $done = 0;
        if (!in_array($status, self::ORDER_STATUSES, true) || in_array($status, ['refunded', 'pending'], true)) throw new HttpError(422, 'Choose a status.');
        foreach (array_slice(array_unique(array_map('intval', (array) $r->input('ids', []))), 0, 100) as $id) {
            $order = DB::one('SELECT id,number,status FROM orders WHERE id=?', [$id]);
            if (!$order || $order['status'] === $status) continue;
            if ($order['status'] === 'refunded') { $failed[] = "{$order['number']} was refunded."; continue; }
            try { Shop::setStatus($id, $status); if ($r->input('notify', true)) Shop::notify($id, $status); $done++; } catch (HttpError $e) { $failed[] = "{$order['number']}: {$e->getMessage()}"; }
        }
        Audit::log('orders.bulk', 'orders', null, "Marked $done orders as $status");
        return ['done' => $done, 'failed' => $failed];
    }

    public static function remindOrder(Request $r): array
    {
        $order = DB::one('SELECT * FROM orders WHERE id=?', [(int) $r->params['id']]) ?? throw new HttpError(404, 'Order not found.');
        if ($order['payment_status'] === 'paid' || in_array($order['status'], ['cancelled', 'refunded'], true)) throw new HttpError(409, 'This order does not need a reminder.');
        if (!Mailer::configured()) throw new HttpError(422, 'Add the SMTP details in Settings, Email first.');
        if (!Emails::send('payment_reminder', $order['email'], Emails::order(Shop::detail((int) $order['id'], false)), ['force' => true])) throw new HttpError(502, 'The email could not be sent. Check the SMTP details.');
        DB::run('UPDATE orders SET reminded_at=NOW(), updated_at=updated_at WHERE id=?', [$order['id']]);
        Shop::event((int) $order['id'], 'reminder', 'Payment reminder sent', false);
        Audit::log('orders.remind', 'orders', $order['id'], "Sent a payment reminder for {$order['number']}");
        return Shop::detail((int) $order['id'], true);
    }

    /** Everyone who ordered, one row per email address. */
    public static function customers(Request $r): array
    {
        $where = "1=1"; $params = [];
        if ($r->query('q')) { $where = '(name LIKE ? OR email LIKE ? OR phone LIKE ?)'; $params = [DB::like($r->query('q')), DB::like($r->query('q')), DB::like(Phone::needle($r->query('q')))]; }
        $having = match ($r->query('kind')) { 'repeat' => 'HAVING orders>1', 'unpaid' => 'HAVING spent=0', 'paid' => 'HAVING spent>0', default => '' };
        $sort = ['spent' => 'spent DESC', 'orders' => 'orders DESC', 'name' => 'name'][$r->query('sort', '')] ?? 'last_order DESC';
        $sql = "SELECT email, SUBSTRING_INDEX(GROUP_CONCAT(name ORDER BY id DESC SEPARATOR '\n'),'\n',1) name, MAX(phone) phone, COUNT(*) orders, SUM(IF(payment_status='paid',total,0)) spent, MIN(created_at) first_order, MAX(created_at) last_order, MAX(JSON_UNQUOTE(JSON_EXTRACT(address,'$.city'))) city, MAX(JSON_UNQUOTE(JSON_EXTRACT(address,'$.state'))) state FROM orders WHERE $where GROUP BY email $having";
        if ($r->query('export') === 'csv') { Auth::can('orders.export'); Audit::log('orders.export', 'orders', null, 'Exported customers'); Csv::send('customers', DB::all("$sql ORDER BY $sort", $params)); }
        $per = 25; $page = $r->int('page', 1, 1, 100000);
        $total = (int) DB::val("SELECT COUNT(*) FROM ($sql) c", $params);
        return ['items' => array_map(static fn($c) => ['orders' => (int) $c['orders'], 'spent' => (float) $c['spent']] + $c, DB::all("$sql ORDER BY $sort LIMIT $per OFFSET " . ($page - 1) * $per, $params)), 'total' => $total, 'page' => $page, 'pages' => (int) max(1, ceil($total / $per))];
    }

    // ---- Reviews ----

    public static function review(Request $r): array
    {
        if (!Settings::get('shop')['reviews']) throw new HttpError(422, 'Reviews are closed at the moment.');
        $book = DB::one("SELECT id,title,slug FROM books WHERE slug=? AND " . Resources::LIVE . ' AND deleted_at IS NULL', [$r->params['slug']]) ?? throw new HttpError(404, 'Book not found.');
        $data = self::fields(['name' => ['type' => 'text', 'label' => 'Your name', 'required' => true, 'max' => 120], 'email' => ['type' => 'email', 'label' => 'Email', 'required' => true], 'body' => ['type' => 'textarea', 'label' => 'Review', 'required' => true, 'max' => 3000]], $r->body(), $errors);
        $rating = (int) $r->input('rating', 0);
        if ($rating < 1 || $rating > 5) $errors['rating'] = 'Choose one to five stars.';
        if ($errors) throw new HttpError(422, 'Please check the highlighted fields.', $errors);
        $score = FormsController::assertHuman($r, $data['name'] . "\n" . $data['body']);
        if (DB::val('SELECT id FROM book_reviews WHERE book_id=? AND email=?', [$book['id'], $data['email']])) throw new HttpError(409, 'You have already reviewed this book. Thank you.');
        $bought = (bool) DB::val("SELECT o.id FROM orders o JOIN order_items i ON i.order_id=o.id WHERE o.email=? AND i.book_id=? AND o.payment_status='paid' LIMIT 1", [$data['email'], $book['id']]);
        DB::insert('book_reviews', $data + ['book_id' => $book['id'], 'rating' => $rating, 'verified' => (int) $bought, 'status' => $score >= 5 ? 'archived' : 'draft']);
        Traffic::goal('review', "/books/{$book['slug']}", $book['title']);
        if ($score < 5) Emails::note('review', 'A new review is waiting', 'Read it and decide whether it appears on the website.', [['Book', $book['title']], ['Stars', (string) $rating], ['Name', $data['name']], ['Review', $data['body']]], '/admin/content/book_reviews');
        return ['message' => 'Thank you. Your review will appear once it has been read.'];
    }

    public static function adminOrder(Request $r): array
    {
        return Shop::detail((int) $r->params['id'], true);
    }

    public static function updateOrder(Request $r): array
    {
        $id = (int) $r->params['id'];
        $before = Shop::detail($id, true);
        $data = [];
        foreach (['carrier' => 120, 'tracking_number' => 120, 'admin_note' => 5000] as $key => $max) if (array_key_exists($key, $r->body())) $data[$key] = $r->str($key, $max) ?: null;
        if (array_key_exists('tracking_url', $r->body())) $data['tracking_url'] = Fields::clean(['type' => 'url', 'label' => 'Tracking link'], $r->input('tracking_url'), 'tracking_url');
        DB::update('orders', $data, $id);
        // This email carries the download links of the eBooks.
        if ($r->input('mark_paid') && DB::tx(static fn() => Shop::markPaid($id, 'Payment recorded: ' . ($r->str('payment_reference') ?: 'offline'))) && $r->input('notify', true)) Shop::notify($id, 'paid');
        $status = $r->str('status', 20);
        if ($status !== '' && $status !== $before['status']) {
            if (!in_array($status, self::ORDER_STATUSES, true) || $status === 'refunded') throw new HttpError(422, 'Use the refund button for refunds.');
            Shop::setStatus($id, $status);
            if ($r->input('notify', true)) Shop::notify($id, $status);
        }
        Audit::log('orders.update', 'orders', $id, "Updated order {$before['number']}", Audit::diff(array_intersect_key($before, $data + ['status' => 1]), $data + ($status ? ['status' => $status] : [])));
        return Shop::detail($id, true);
    }

    public static function refundOrder(Request $r): array
    {
        $order = Shop::detail((int) $r->params['id'], true);
        if ($r->input('payment')) { // only the second of two payments; the order stays paid
            $extra = DB::one("SELECT * FROM payments WHERE id=? AND purpose='order' AND ref_id=? AND status='paid'", [(int) $r->input('payment'), $order['id']]);
            if (!$extra || $order['payment_status'] !== 'paid' || empty(json_decode((string) $extra['payload'], true)['extra'])) throw new HttpError(409, 'Only a second payment can be sent back by itself.');
            $reference = Payments::sendBack($extra);
            Shop::event((int) $order['id'], 'payment', "The second payment of ₹{$extra['amount']} was sent back ($reference)");
            Audit::log('orders.refund', 'orders', $order['id'], "Sent back the second payment of {$order['number']} (₹{$extra['amount']})");
            return Shop::detail((int) $order['id'], true);
        }
        // A second payment can arrive after the first one was sent back.
        if ($order['payment_status'] !== 'paid' && !in_array('paid', array_column($order['payments'], 'status'), true)) throw new HttpError(409, 'Only paid orders can be refunded.');
        $reference = Payments::refund('order', (int) $order['id']);
        DB::update('orders', ['payment_status' => 'refunded'], $order['id']);
        Shop::setStatus((int) $order['id'], 'refunded', $reference ? "refund $reference" : 'refunded outside the website');
        Shop::notify((int) $order['id'], 'refunded');
        Audit::log('orders.refund', 'orders', $order['id'], "Refunded {$order['number']} (₹{$order['total']})");
        return Shop::detail((int) $order['id'], true);
    }

    public static function shipOrder(Request $r): array
    {
        $order = Shop::detail((int) $r->params['id'], true);
        $shipment = Shiprocket::push($order);
        DB::update('orders', ['carrier' => 'Shiprocket', 'tracking_number' => $shipment['awb'] ?: $shipment['shipment_id']], $order['id']);
        Shop::event((int) $order['id'], 'shipping', "Shiprocket shipment {$shipment['shipment_id']} created", false);
        Audit::log('orders.ship', 'orders', $order['id'], "Shiprocket shipment for {$order['number']}");
        return Shop::detail((int) $order['id'], true);
    }

    public static function resetDownloads(Request $r): array
    {
        // The present file of the book, in case it was replaced since.
        DB::run('UPDATE downloads d JOIN order_items i ON i.id=d.order_item_id LEFT JOIN books b ON b.id=i.book_id SET d.uses=0, d.media_id=COALESCE(b.ebook_media_id,d.media_id), d.expires_at=DATE_ADD(NOW(), INTERVAL ' . max(1, (int) Settings::get('shop')['download_days']) . ' DAY) WHERE i.order_id=?', [(int) $r->params['id']]);
        Audit::log('orders.downloads', 'orders', $r->params['id'], 'Renewed eBook download links');
        return Shop::detail((int) $r->params['id'], true);
    }

    public static function inventory(): array
    {
        return ['books' => DB::all('SELECT id,title,cover,track_stock,stock,low_stock,price,availability FROM books WHERE deleted_at IS NULL ORDER BY sort,id'), 'movements' => DB::all('SELECT m.*, b.title FROM stock_movements m JOIN books b ON b.id=m.book_id ORDER BY m.id DESC LIMIT 60')];
    }

    public static function adjustStock(Request $r): array
    {
        $id = (int) $r->params['id'];
        $delta = (int) $r->input('delta', 0);
        $reason = $r->str('reason', 160) ?: 'Manual adjustment';
        DB::tx(static function () use ($id, $delta, $reason) {
            $book = DB::one('SELECT stock,title FROM books WHERE id=? FOR UPDATE', [$id]) ?? throw new HttpError(404, 'Book not found.');
            if ($delta === 0 || $book['stock'] + $delta < 0) throw new HttpError(422, 'Stock cannot go below zero.', ['delta' => 'Enter a change that keeps stock at zero or more.']);
            DB::update('books', ['stock' => $book['stock'] + $delta, 'track_stock' => 1], $id);
            ResourceController::stock($id, $delta, $book['stock'] + $delta, $reason);
            Audit::log('books.stock', 'books', $id, sprintf('Stock %+d for %s (%s)', $delta, $book['title'], $reason));
        });
        return self::inventory();
    }

    public static function donations(Request $r): array
    {
        $columns = 'id,number,name,email,phone,amount,purpose,message,method,reference,source,campaign,status,is_anonymous,admin_note,created_at,received_at';
        $more = "$columns,EXISTS(SELECT 1 FROM payments p WHERE p.purpose='donation' AND p.ref_id=donations.id AND p.status='paid') AS via_gateway";
        $f = self::filters($r, 'donations', ['number', 'name', 'email', 'phone', 'reference'], self::DONATION_STATUSES);
        if ($r->query('export') === 'csv') { Auth::can('donations.export'); Audit::log('donations.export', 'donations', null, 'Exported donations'); Csv::send('donations', DB::all("SELECT $columns FROM donations WHERE {$f[0]} ORDER BY id DESC", $f[1])); }
        return self::listing($r, 'donations', ['number', 'name', 'email', 'phone', 'reference'], self::DONATION_STATUSES, $more) + ['received_total' => (float) DB::val("SELECT COALESCE(SUM(amount),0) FROM donations WHERE status='received'")];
    }

    public static function updateDonation(Request $r): array
    {
        $id = (int) $r->params['id'];
        $before = DB::one('SELECT * FROM donations WHERE id=?', [$id]) ?? throw new HttpError(404, 'Donation not found.');
        $data = [];
        if (array_key_exists('admin_note', $r->body())) $data['admin_note'] = $r->str('admin_note', 5000) ?: null;
        if (array_key_exists('reference', $r->body())) $data['reference'] = $r->str('reference', 120) ?: null;
        $status = $r->str('status', 30);
        if ($status !== '' && $status !== $before['status']) {
            if (!in_array($status, self::DONATION_STATUSES, true)) throw new HttpError(422, 'Unknown status.');
            if ($status === 'refunded') $refund = Payments::refund('donation', $id) ?? '';
            $data['status'] = $status;
            if ($status === 'received') {
                // The day the money came, which is not always the day somebody looked at the bank statement.
                $day = $r->input('received_at') ? substr((string) Fields::clean(['type' => 'date', 'label' => 'Received on'], $r->input('received_at'), 'received_at'), 0, 10) : date('Y-m-d');
                if ($day > date('Y-m-d')) throw new HttpError(422, 'Please check the highlighted fields.', ['received_at' => 'This day is still to come.']);
                $data['received_at'] = $day === date('Y-m-d') ? date('Y-m-d H:i:s') : "$day 00:00:00";
            }
        }
        DB::update('donations', $data, $id);
        if (($data['status'] ?? '') === 'received') Donations::notify($id);
        Audit::log('donations.update', 'donations', $id, "Updated donation {$before['number']}" . (isset($refund) ? ($refund === '' ? ': refunded outside the website' : ": refund $refund") : ''), Audit::diff(array_intersect_key($before, $data), $data));
        return DB::one('SELECT * FROM donations WHERE id=?', [$id]);
    }

    private static function gift(Request $r): array
    {
        $d = DB::one('SELECT * FROM donations WHERE id=?', [(int) $r->params['id']]) ?? throw new HttpError(404, 'Donation not found.');
        self::withReceipt($d);
        return $d;
    }

    public static function giveReceipt(Request $r): never
    {
        Receipts::download(self::gift($r));
    }

    /** Sends the receipt to the donor once more. */
    public static function sendReceipt(Request $r): array
    {
        $d = self::gift($r);
        if (!Mailer::configured()) throw new HttpError(422, 'No mail server is connected yet. Enter it under Settings, Domain & email.');
        $files = Receipts::files($d) ?: throw new HttpError(503, 'The receipt could not be made just now. Please try again in a minute.');
        if (!Emails::send('donation_receipt', $d['email'], Donations::mail($d), ['force' => true, 'files' => static fn() => $files])) throw new HttpError(502, 'The mail server did not take the email. Look under Email log for the reason.');
        Audit::log('donations.receipt', 'donations', (int) $d['id'], "Sent the receipt {$d['number']} again");
        return ['to' => $d['email']];
    }

    /** An example with what is on the screen, saved or not. */
    public static function sampleReceipt(Request $r): never
    {
        $cfg = Settings::get('receipt');
        foreach (Settings::group('receipt')['fields'] as $key => $field) if (array_key_exists($key, $r->body())) $cfg[$key] = Fields::clean($field, $r->body()[$key], $key) ?? '';
        Receipts::sample($cfg);
    }
}
