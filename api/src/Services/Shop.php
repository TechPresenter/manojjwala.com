<?php
declare(strict_types=1);

namespace App\Services;

use App\Controllers\ResourceController;
use App\Core\Audit;
use App\Core\Auth;
use App\Core\Crypto;
use App\Core\DB;
use App\Core\HttpError;
use App\Core\Phone;
use App\Core\Settings;

/** Pricing, stock and order state. Prices always come from the database, never from the browser. */
final class Shop
{
    public const STATES = ['Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chhattisgarh','Goa','Gujarat','Haryana','Himachal Pradesh','Jharkhand','Karnataka','Kerala','Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha','Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh','Uttarakhand','West Bengal','Andaman and Nicobar Islands','Chandigarh','Dadra and Nagar Haveli and Daman and Diu','Delhi','Jammu and Kashmir','Ladakh','Lakshadweep','Puducherry'];

    /** Price a cart. $lock takes row locks and must run inside a transaction. */
    public static function quote(array $items, array $o = [], bool $lock = false): array
    {
        $cfg = Settings::get('shop');
        if (!$cfg['enabled']) throw new HttpError(422, 'The bookshop is closed at the moment.');
        $lines = []; $notes = []; $subtotal = 0.0; $printQty = 0; $weight = 0;
        $merged = [];
        foreach (array_slice($items, 0, 50) as $item) {
            if (!is_array($item)) continue;
            $key = (int) ($item['book_id'] ?? 0) . ':' . (($item['format'] ?? 'print') === 'ebook' ? 'ebook' : 'print');
            $merged[$key] = ($merged[$key] ?? 0) + max(0, (int) ($item['qty'] ?? 1));
        }
        ksort($merged); // same lock order for every checkout
        foreach ($merged as $key => $qty) {
            [$id, $format] = explode(':', $key);
            $book = DB::one("SELECT * FROM books WHERE id=? AND " . Resources::LIVE . ' AND deleted_at IS NULL' . ($lock ? ' FOR UPDATE' : ''), [(int) $id]);
            if (!$book || $qty < 1) { $notes[] = 'A book in your cart is no longer available and was removed.'; continue; }
            if ($format === 'ebook') {
                if (!$book['has_ebook'] || $book['ebook_price'] === null || !$book['ebook_media_id']) { $notes[] = "The eBook of “{$book['title']}” is not available."; continue; }
                $qty = 1; $price = self::offer($book['ebook_sale_price'], $book['ebook_price']);
            } else {
                if (!$book['has_print'] || $book['availability'] !== 'available' || $book['price'] === null) { $notes[] = "“{$book['title']}” cannot be ordered online right now."; continue; }
                $most = min((int) $cfg['max_qty'], $book['track_stock'] ? (int) $book['stock'] : PHP_INT_MAX);
                if ($most < 1) { $notes[] = "“{$book['title']}” is out of stock."; continue; }
                if ($qty > $most) { $notes[] = "Only $most copies of “{$book['title']}” can be ordered."; $qty = $most; }
                $price = self::offer($book['sale_price'], $book['price']);
                $printQty += $qty; $weight += $qty * (int) ($book['weight_g'] ?: Settings::get('shipping')['default_weight_g']);
            }
            $subtotal += $price * $qty;
            $lines[] = ['book_id' => (int) $book['id'], 'format' => $format, 'title' => $book['title'], 'slug' => $book['slug'], 'cover' => $book['cover'], 'unit_price' => $price, 'list_price' => (float) $book[$format === 'print' ? 'price' : 'ebook_price'], 'qty' => $qty, 'line_total' => round($price * $qty, 2), 'max_qty' => $format === 'ebook' ? 1 : $most, 'track_stock' => (bool) $book['track_stock'], 'ebook_media_id' => $book['ebook_media_id']];
        }
        $zone = $printQty ? self::zone((string) ($o['state'] ?? ''), (string) ($o['pincode'] ?? '')) : null;
        $shipping = 0.0;
        if ($zone) {
            $shipping = (float) $zone['base_rate'] + max(0, $printQty - 1) * (float) $zone['per_extra_item'];
            if ($zone['free_over'] !== null && $subtotal >= (float) $zone['free_over']) $shipping = 0.0;
        }
        $discount = 0.0; $coupon = null; $couponError = null;
        if (!empty($o['coupon'])) {
            [$coupon, $couponError] = self::coupon((string) $o['coupon'], $subtotal, (string) ($o['email'] ?? ''), $lock);
            // A coupon can be limited to printed books or to eBooks.
            $base = !$coupon || $coupon['applies_to'] === 'all' ? $subtotal : array_sum(array_map(static fn($l) => $l['format'] === $coupon['applies_to'] ? $l['line_total'] : 0, $lines));
            if ($coupon && $base <= 0) { [$coupon, $couponError] = [null, $coupon['applies_to'] === 'ebook' ? 'This code is for eBooks only.' : 'This code is for printed books only.']; }
            if ($coupon) {
                if ($coupon['type'] === 'free_shipping') $shipping = 0.0;
                else {
                    $discount = $coupon['type'] === 'percent' ? $base * min(100, (float) $coupon['value']) / 100 : (float) $coupon['value'];
                    if ($coupon['max_discount'] !== null) $discount = min($discount, (float) $coupon['max_discount']);
                    $discount = round(min($discount, $base), 2);
                }
            }
        }
        $methods = self::methods($printQty && $printQty === array_sum(array_column($lines, 'qty')) && (!$zone || $zone['cod_allowed']));
        $codFee = ($o['method'] ?? '') === 'cod' ? (float) (array_column($methods, 'fee', 'id')['cod'] ?? 0) : 0.0;
        return ['lines' => $lines, 'notes' => array_values(array_unique($notes)), 'subtotal' => round($subtotal, 2), 'discount' => $discount, 'shipping' => round($shipping + $codFee, 2), 'total' => round($subtotal - $discount + $shipping + $codFee, 2), 'coupon' => $coupon['code'] ?? null, 'coupon_id' => $coupon['id'] ?? null, 'coupon_error' => $couponError, 'needs_shipping' => $printQty > 0, 'eta' => $zone['eta'] ?? null, 'zone_missing' => $printQty > 0 && !$zone, 'weight_g' => $weight, 'methods' => $methods];
    }

    /** An offer price of 0 means that there is no offer. */
    private static function offer(mixed $offer, mixed $price): float
    {
        return (float) $offer > 0 ? (float) $offer : (float) $price;
    }

    /** The ways to pay that are switched on. */
    private static function methods(bool $cod): array
    {
        $pay = Settings::get('payments');
        $out = array_map(static fn($g) => ['id' => $g, 'label' => $g === 'razorpay' ? 'UPI, card or net banking (Razorpay)' : 'UPI, card or net banking (Cashfree)'], Payments::gateways());
        if ($pay['cod_enabled'] && $cod) $out[] = ['id' => 'cod', 'label' => 'Cash on delivery', 'fee' => (float) $pay['cod_fee']];
        if ($pay['manual_enabled']) $out[] = ['id' => 'manual', 'label' => 'Order now, pay after confirmation', 'note' => $pay['manual_instructions']];
        return $out;
    }

    /** Everything the shop page shows: the books, how they travel and how they can be paid for. */
    public static function storefront(): array
    {
        $cfg = Settings::get('shop');
        $def = Resources::get('books');
        $rows = Resources::paginate($def, ['live' => true, 'per_page' => 500])['items'];
        $stars = $cfg['reviews'] ? array_column(DB::all("SELECT book_id,COUNT(*) n,ROUND(AVG(rating),1) average FROM book_reviews WHERE status='published' GROUP BY book_id"), null, 'book_id') : [];
        // The order of the best sellers. How many were sold stays in the admin.
        $best = array_flip(array_column(DB::all("SELECT i.book_id FROM order_items i JOIN orders o ON o.id=i.order_id WHERE i.book_id IS NOT NULL AND o.status NOT IN ('pending','cancelled','refunded') AND o.created_at>DATE_SUB(NOW(), INTERVAL 1 YEAR) GROUP BY i.book_id ORDER BY SUM(i.qty) DESC,i.book_id"), 'book_id'));
        $text = array_column(DB::all('SELECT id,content FROM books WHERE deleted_at IS NULL AND ' . Resources::LIVE), 'content', 'id');
        $books = array_map(static function (array $row) use ($def, $stars, $best, $text): array {
            $id = (int) $row['id'];
            $about = trim((string) ($row['excerpt'] ?? '')) ?: trim(preg_replace('/\s+/u', ' ', html_entity_decode(strip_tags(preg_replace('#</(p|h[1-6]|li|blockquote)>#i', ' ', (string) ($text[$id] ?? ''))), ENT_QUOTES | ENT_HTML5, 'UTF-8')));
            $out = Resources::toPublic($def, $row);
            unset($out['seo'], $out['content'], $out['extract'], $out['excerpt'], $out['category_id'], $out['sort']);
            return $out + ['about' => mb_strlen($about) > 420 ? rtrim(mb_substr($about, 0, 420)) . '…' : $about, 'rating' => isset($stars[$id]) ? (float) $stars[$id]['average'] : null, 'reviews' => (int) ($stars[$id]['n'] ?? 0), 'best' => isset($best[$id]) ? $best[$id] + 1 : null];
        }, $rows);
        $zones = array_map(static fn($z) => ['name' => $z['name'], 'everywhere' => !array_filter(json_decode((string) $z['states'], true) ?: []) && trim((string) $z['pincode_prefixes']) === '', 'rate' => (float) $z['base_rate'], 'extra' => (float) $z['per_extra_item'], 'free_over' => $z['free_over'] === null ? null : (float) $z['free_over'], 'eta' => $z['eta'], 'cod' => (bool) $z['cod_allowed']], DB::all('SELECT * FROM shipping_zones WHERE active=1 ORDER BY sort,id'));
        return ['books' => $books, 'zones' => $zones, 'methods' => $cfg['enabled'] ? array_map(static fn($m) => ['id' => $m['id'], 'label' => $m['label'], 'fee' => $m['fee'] ?? 0], self::methods((bool) array_filter(array_column($zones, 'cod')))) : [], 'returns' => (bool) DB::val("SELECT id FROM pages WHERE slug='refunds' AND kind='page' AND deleted_at IS NULL AND " . Resources::LIVE)];
    }

    private static function zone(string $state, string $pincode): ?array
    {
        $fallback = null;
        foreach (DB::all('SELECT * FROM shipping_zones WHERE active=1 ORDER BY sort,id') as $zone) {
            $prefixes = array_filter(array_map('trim', explode(',', (string) $zone['pincode_prefixes'])));
            $states = json_decode((string) $zone['states'], true) ?: [];
            if (!$prefixes && !$states) { $fallback ??= $zone; continue; }
            foreach ($prefixes as $prefix) if ($pincode !== '' && str_starts_with($pincode, $prefix)) return $zone;
            if ($state !== '' && in_array($state, $states, true)) return $zone;
        }
        return $fallback;
    }

    private static function coupon(string $code, float $subtotal, string $email, bool $lock): array
    {
        $c = DB::one('SELECT * FROM coupons WHERE code=? AND active=1' . ($lock ? ' FOR UPDATE' : ''), [strtoupper(trim($code))]);
        $now = time();
        if (!$c || ($c['starts_at'] && strtotime($c['starts_at']) > $now)) return [null, 'This code is not valid.'];
        if ($c['ends_at'] && strtotime($c['ends_at']) < $now) return [null, 'This code has expired.'];
        if ($c['usage_limit'] !== null && (int) $c['used'] >= (int) $c['usage_limit']) return [null, 'This code has been fully used.'];
        if ($c['min_subtotal'] !== null && $subtotal < (float) $c['min_subtotal']) return [null, 'This code needs an order of at least ₹' . (float) $c['min_subtotal'] . '.'];
        if ($c['per_email_limit'] !== null && $email !== '' && (int) DB::val("SELECT COUNT(*) FROM orders WHERE coupon_code=? AND email=? AND status NOT IN ('cancelled','refunded')", [$c['code'], strtolower($email)]) >= (int) $c['per_email_limit']) return [null, 'You have already used this code.'];
        return [$c, null];
    }

    public static function place(array $input, array $customer, ?array $address, string $ip): array
    {
        return DB::tx(static function () use ($input, $customer, $address, $ip): array {
            $method = (string) ($input['method'] ?? '');
            $quote = self::quote((array) ($input['items'] ?? []), ['coupon' => $input['coupon'] ?? null, 'state' => $address['state'] ?? '', 'pincode' => $address['pincode'] ?? '', 'email' => $customer['email'], 'method' => $method], true);
            if (!$quote['lines']) throw new HttpError(422, $quote['notes'][0] ?? 'Your cart is empty.');
            if ($quote['notes']) throw new HttpError(409, implode(' ', $quote['notes']) . ' Please review your cart.');
            if ($quote['coupon_error']) throw new HttpError(422, $quote['coupon_error'], ['coupon' => $quote['coupon_error']]);
            if ($quote['needs_shipping'] && !$address) throw new HttpError(422, 'Please add a delivery address.');
            if ($quote['zone_missing']) throw new HttpError(422, 'We do not deliver to this address yet. Please contact us.');
            if (!in_array($method, array_column($quote['methods'], 'id'), true)) throw new HttpError(422, 'Choose a payment method.', ['method' => 'Choose a payment method.']);
            if (isset($input['expected_total']) && abs((float) $input['expected_total'] - $quote['total']) > 0.01) throw new HttpError(409, 'Prices changed while you were checking out. Please review the new total.');
            $order = ['access_token' => Crypto::token(20), 'number' => 'tmp-' . Crypto::token(8), 'payment_method' => $method, 'address' => $address ? json_encode($address, JSON_UNESCAPED_UNICODE) : null, 'subtotal' => $quote['subtotal'], 'discount' => $quote['discount'], 'shipping' => $quote['shipping'], 'total' => $quote['total'], 'coupon_code' => $quote['coupon'], 'attempt' => $input['attempt'] ?? null, 'customer_note' => mb_substr(trim((string) ($input['note'] ?? '')), 0, 1000) ?: null, 'ip' => $ip, 'stock_taken' => 1] + $customer;
            $order += Traffic::origin();
            $order['id'] = DB::insert('orders', $order);
            $order['number'] = (Settings::get('shop')['order_prefix'] ?: 'MJ') . date('ym') . str_pad((string) $order['id'], 4, '0', STR_PAD_LEFT);
            DB::update('orders', ['number' => $order['number']], $order['id']);
            foreach ($quote['lines'] as $line) {
                DB::insert('order_items', ['order_id' => $order['id'], 'book_id' => $line['book_id'], 'format' => $line['format'], 'title' => $line['title'], 'unit_price' => $line['unit_price'], 'qty' => $line['qty'], 'line_total' => $line['line_total']]);
                if ($line['format'] === 'print' && $line['track_stock']) self::moveStock($line['book_id'], -$line['qty'], "Order {$order['number']}");
            }
            if ($quote['coupon_id']) DB::run('UPDATE coupons SET used=used+1 WHERE id=?', [$quote['coupon_id']]);
            self::event($order['id'], 'created', 'Order placed');
            if ($quote['total'] <= 0) self::markPaid($order['id'], 'Nothing to pay');
            return $order;
        });
    }

    /** @var array<int,array{string,int}> books that fell to their warning level during this request */
    private static array $few = [];

    /** Told after the order is stored, so a slow mail server never holds the stock locked. */
    public static function stockAlerts(): void
    {
        foreach (self::$few as [$title, $left]) Emails::note('stock', $left > 0 ? 'A book is running out' : 'A book is sold out', $left > 0 ? "Only $left left of “{$title}”." : "No copies are left of “{$title}”.", [['Book', $title], ['Copies left', (string) $left]], '/admin/inventory');
        self::$few = [];
    }

    private static function moveStock(int $bookId, int $delta, string $reason): void
    {
        DB::run('UPDATE books SET stock=stock+? WHERE id=?', [$delta, $bookId]);
        ['stock' => $left, 'low_stock' => $few, 'title' => $title] = DB::one('SELECT stock,low_stock,title FROM books WHERE id=?', [$bookId]); $left = (int) $left; $few = (int) $few;
        ResourceController::stock($bookId, $delta, $left, $reason);
        if ($delta < 0 && $left <= $few && $left - $delta > $few) self::$few[$bookId] = [$title, $left];
    }

    public static function event(int $orderId, string $type, string $message, bool $public = true): void
    {
        DB::insert('order_events', ['order_id' => $orderId, 'type' => $type, 'message' => mb_substr($message, 0, 500), 'is_public' => (int) $public, 'user_name' => Auth::user()['name'] ?? null]);
    }

    /** Returns false when the order was paid before. */
    public static function markPaid(int $orderId, string $message): bool
    {
        if (!DB::run("UPDATE orders SET payment_status='paid', status=IF(status='pending','confirmed',status) WHERE id=? AND payment_status<>'paid'", [$orderId])->rowCount()) return false;
        self::event($orderId, 'payment', $message);
        foreach (DB::all("SELECT i.id, b.ebook_media_id FROM order_items i JOIN books b ON b.id=i.book_id WHERE i.order_id=? AND i.format='ebook' AND b.ebook_media_id IS NOT NULL", [$orderId]) as $item) {
            if (!DB::val('SELECT id FROM downloads WHERE order_item_id=?', [$item['id']])) DB::insert('downloads', ['order_item_id' => $item['id'], 'media_id' => $item['ebook_media_id'], 'token' => Crypto::token(24), 'max_uses' => max(1, (int) Settings::get('shop')['download_limit']), 'expires_at' => date('Y-m-d H:i:s', time() + max(1, (int) Settings::get('shop')['download_days']) * 86400)]);
        }
        return true;
    }

    private const UNPAID = 'payment was not completed';

    /**
     * Money that arrives after the order was cancelled for not being paid: the order comes back if every copy is still there.
     * Returns false when it stays cancelled and somebody has to send the money back. Call it inside a transaction.
     */
    public static function reopenPaid(int $orderId): bool
    {
        // An order that a person cancelled stays cancelled.
        if (!str_ends_with((string) DB::val("SELECT message FROM order_events WHERE order_id=? AND type='status' ORDER BY id DESC LIMIT 1", [$orderId]), self::UNPAID)) return false;
        // All books are looked at before any copy is taken.
        foreach (DB::all("SELECT i.qty,b.stock FROM order_items i JOIN books b ON b.id=i.book_id WHERE i.order_id=? AND i.format='print' AND b.track_stock=1 ORDER BY b.id FOR UPDATE", [$orderId]) as $item) if ((int) $item['stock'] < (int) $item['qty']) return false;
        self::setStatus($orderId, 'confirmed', 'the payment arrived later');
        return true;
    }

    /** Cancelled and refunded orders give their copies back; reopening takes them again. */
    public static function setStatus(int $orderId, string $status, ?string $note = null): void
    {
        DB::tx(static function () use ($orderId, $status, $note) {
            $order = DB::one('SELECT * FROM orders WHERE id=? FOR UPDATE', [$orderId]) ?? throw new HttpError(404, 'Order not found.');
            if ($order['status'] === $status) return;
            $released = in_array($status, ['cancelled', 'refunded'], true);
            if ($released === (bool) $order['stock_taken']) {
                foreach (DB::all("SELECT i.book_id,i.qty,b.stock,b.title FROM order_items i JOIN books b ON b.id=i.book_id WHERE i.order_id=? AND i.format='print' AND b.track_stock=1 ORDER BY b.id FOR UPDATE", [$orderId]) as $item) {
                    if (!$released && (int) $item['stock'] < (int) $item['qty']) throw new HttpError(409, "Not enough stock of “{$item['title']}” to reopen this order.");
                    self::moveStock((int) $item['book_id'], $released ? (int) $item['qty'] : -(int) $item['qty'], ($released ? 'Returned from order ' : 'Order reopened ') . $order['number']);
                }
                if ($order['coupon_code']) DB::run('UPDATE coupons SET used=GREATEST(0,CAST(used AS SIGNED)+?) WHERE code=?', [$released ? -1 : 1, $order['coupon_code']]);
            }
            DB::update('orders', ['status' => $status, 'stock_taken' => (int) !$released], $orderId);
            self::event($orderId, 'status', 'Order ' . $status . ($note ? ": $note" : ''));
        });
    }

    public static function detail(int $id, bool $admin): array
    {
        $order = DB::one('SELECT * FROM orders WHERE id=?', [$id]) ?? throw new HttpError(404, 'Order not found.');
        $order['address'] = json_decode((string) $order['address'], true);
        foreach (['subtotal', 'discount', 'shipping', 'total'] as $k) $order[$k] = (float) $order[$k];
        $order['items'] = array_map(static fn($i) => ['qty' => (int) $i['qty'], 'unit_price' => (float) $i['unit_price'], 'line_total' => (float) $i['line_total']] + $i, DB::all('SELECT i.*, b.cover, b.slug FROM order_items i LEFT JOIN books b ON b.id=i.book_id WHERE i.order_id=? ORDER BY i.id', [$id]));
        $order['events'] = DB::all('SELECT type,message,user_name,is_public,created_at FROM order_events WHERE order_id=?' . ($admin ? '' : ' AND is_public=1') . ' ORDER BY id DESC', [$id]);
        $order['downloads'] = $order['payment_status'] === 'paid' && !in_array($order['status'], ['cancelled', 'refunded'], true) ? DB::all('SELECT d.token,d.uses,d.max_uses,d.expires_at,i.title FROM downloads d JOIN order_items i ON i.id=d.order_item_id WHERE i.order_id=?', [$id]) : [];
        if ($admin) $order['payments'] = array_map(static fn($p) => ['amount' => (float) $p['amount'], 'extra' => !empty(json_decode((string) $p['payload'], true)['extra']), 'payload' => null] + $p, DB::all("SELECT id,gateway,gateway_order_id,gateway_payment_id,amount,status,payload,created_at FROM payments WHERE purpose='order' AND ref_id=? ORDER BY id DESC", [$id]));
        else {
            if ($order['payment_method'] === 'manual' && $order['payment_status'] !== 'paid') $order['instructions'] = Settings::get('payments')['manual_instructions'];
            unset($order['admin_note'], $order['ip'], $order['stock_taken']);
            foreach ($order['events'] as &$event) unset($event['user_name']);
        }
        return $order;
    }

    public static function notify(int $orderId, string $kind): void
    {
        $o = self::detail($orderId, false); $mail = Emails::order($o);
        $mail['downloads'] = array_map(static fn($d) => [$d['title'], "/api/v1/public/download/{$d['token']}"], $o['downloads']);
        Emails::send(isset(Emails::defs()["order_$kind"]) ? "order_$kind" : 'order_status', $o['email'], $mail);
        if (in_array($kind, ['placed', 'paid'], true)) {
            $a = is_array($o['address'] ?? null) ? $o['address'] : [];
            Emails::alert("order_" . ($kind === 'paid' ? 'paid' : 'new'), 'staff_order', ['vars' => ['event' => $kind === 'paid' ? 'Paid order' : 'New order', 'link' => "/admin/orders/$orderId"] + $mail['vars'], 'details' => [['Name', $o['name']], ['Email', $o['email']], ['Phone', Phone::show($o['phone'])], ['City', trim(($a['city'] ?? '') . ' ' . ($a['pincode'] ?? ''))], ['Payment', "{$o['payment_method']}, {$o['payment_status']}"]]] + $mail, $o['email']);
        }
        $trigger = ['placed' => 'order_placed', 'paid' => 'order_paid', 'shipped' => 'order_shipped', 'delivered' => 'order_finished'][$kind] ?? null;
        if ($trigger) Flows::orderEvent($orderId, $trigger);
    }

    /** Gateway orders nobody paid for within two hours free their stock again. */
    public static function expireUnpaid(): int
    {
        // A payment that was started a moment ago gets more time, but nobody can hold the copies for longer than six hours.
        $rows = DB::all("SELECT id FROM orders o WHERE status='pending' AND payment_status='unpaid' AND payment_method IN ('razorpay','cashfree') AND created_at<DATE_SUB(NOW(), INTERVAL 2 HOUR) AND (created_at<DATE_SUB(NOW(), INTERVAL 6 HOUR) OR NOT EXISTS (SELECT 1 FROM payments p WHERE p.purpose='order' AND p.ref_id=o.id AND p.created_at>DATE_SUB(NOW(), INTERVAL 30 MINUTE))) LIMIT 200");
        $done = 0;
        foreach ($rows as $row) DB::tx(static function () use ($row, &$done) {
            // It may have been paid since the list was read.
            $now = DB::one('SELECT status,payment_status FROM orders WHERE id=? FOR UPDATE', [$row['id']]);
            if (!$now || $now['status'] !== 'pending' || $now['payment_status'] !== 'unpaid') return;
            self::setStatus((int) $row['id'], 'cancelled', self::UNPAID);
            $done++;
        });
        return $done;
    }

    /** Sales between two days. Money counts paid orders only; refunds are shown on their own. */
    public static function report(string $from, string $to, bool $csv = false): array
    {
        $span = static fn(string $c) => "$c>=? AND $c<DATE_ADD(?, INTERVAL 1 DAY)";
        $p = [$from, $to];
        $paid = "o.payment_status='paid' AND " . $span('o.created_at');
        if ($csv) {
            Auth::can('orders.export');
            Audit::log('orders.export', 'orders', null, "Exported sales $from to $to");
            Csv::send("sales-$from-to-$to", DB::all("SELECT o.created_at,o.number,o.name,i.title,i.format,i.qty,i.unit_price,i.line_total,o.payment_method,o.coupon_code,o.source,o.campaign,o.status FROM orders o JOIN order_items i ON i.order_id=o.id WHERE $paid ORDER BY o.id", $p));
        }
        $sum = static function (array $q) use ($paid, $span): array {
            $x = DB::one("SELECT COUNT(*) orders, COALESCE(SUM(o.total),0) sales, COALESCE(SUM(o.discount),0) discount, COALESCE(SUM(o.shipping),0) shipping, COUNT(DISTINCT o.email) customers FROM orders o WHERE $paid", $q);
            return array_map('floatval', $x) + ['average' => $x['orders'] ? round($x['sales'] / $x['orders'], 2) : 0.0, 'placed' => (int) DB::val('SELECT COUNT(*) FROM orders o WHERE ' . $span('o.created_at'), $q), 'refunds' => (float) DB::val("SELECT COALESCE(SUM(total),0) FROM orders o WHERE o.payment_status='refunded' AND " . $span('o.created_at'), $q), 'books' => (int) DB::val("SELECT COALESCE(SUM(i.qty),0) FROM order_items i JOIN orders o ON o.id=i.order_id WHERE $paid", $q)];
        };
        $days = (int) round((strtotime($to) - strtotime($from)) / 86400) + 1;
        $rows = array_column(DB::all("SELECT DATE(o.created_at) day, SUM(o.total) sales, COUNT(*) orders FROM orders o WHERE $paid GROUP BY 1", $p), null, 'day');
        $series = [];
        for ($t = strtotime($from); $t <= strtotime($to); $t = strtotime('+1 day', $t)) { $d = date('Y-m-d', $t); $series[] = ['day' => $d, 'sales' => (float) ($rows[$d]['sales'] ?? 0), 'orders' => (int) ($rows[$d]['orders'] ?? 0)]; }
        $by = static fn(string $c) => array_map(static fn($x) => ['label' => (string) $x['label'], 'orders' => (int) $x['orders'], 'sales' => (float) $x['sales']], DB::all("SELECT $c label, COUNT(*) orders, SUM(o.total) sales FROM orders o WHERE $paid GROUP BY 1 ORDER BY 3 DESC LIMIT 15", $p));
        return [
            'from' => $from, 'to' => $to, 'days' => $days, 'totals' => $sum($p), 'previous' => $sum([date('Y-m-d', strtotime("$from -$days days")), date('Y-m-d', strtotime("$from -1 day"))]), 'series' => $series,
            'books' => array_map(static fn($x) => ['label' => $x['title'], 'format' => $x['format'], 'qty' => (int) $x['qty'], 'sales' => (float) $x['sales']], DB::all("SELECT i.title,i.format,SUM(i.qty) qty,SUM(i.line_total) sales FROM order_items i JOIN orders o ON o.id=i.order_id WHERE $paid GROUP BY i.book_id,i.title,i.format ORDER BY 4 DESC LIMIT 30", $p)),
            'formats' => array_map(static fn($x) => ['label' => $x['label'], 'orders' => (int) $x['orders'], 'sales' => (float) $x['sales']], DB::all("SELECT i.format label, SUM(i.qty) orders, SUM(i.line_total) sales FROM order_items i JOIN orders o ON o.id=i.order_id WHERE $paid GROUP BY 1 ORDER BY 3 DESC", $p)),
            'methods' => $by('o.payment_method'), 'states' => $by("COALESCE(JSON_UNQUOTE(JSON_EXTRACT(o.address,'$.state')),'eBook orders')"), 'sources' => $by("COALESCE(o.source,'Direct')"), 'coupons' => array_values(array_filter($by("COALESCE(o.coupon_code,'')"), static fn($x) => $x['label'] !== '')),
        ];
    }
}
