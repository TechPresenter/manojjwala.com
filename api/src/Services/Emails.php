<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\DB;
use App\Core\Fields;
use App\Core\Html;
use App\Core\HttpError;
use App\Core\Mailer;
use App\Core\Settings;

/** The emails of the website: what is written in config/emails.php, with the changes made in the admin. */
final class Emails
{
    private static ?array $defs = null;

    public static function defs(): array
    {
        return self::$defs ??= require API_ROOT . '/config/emails.php';
    }

    private static function row(string $key, array $row): array
    {
        $def = self::defs()[$key] ?? null;
        return ['key' => $key, 'name' => $row['name'] ?? $def['name'], 'category' => $def['category'] ?? 'Your own', 'to' => $def['to'] ?? 'customer', 'own' => $def === null, 'changed' => $def !== null && isset($row['id']), 'can_turn_off' => $def === null || $def['off'],
            'enabled' => isset($row['id']) ? (bool) $row['enabled'] : empty($def['default_off']), 'subject' => $row['subject'] ?? $def['subject'], 'preheader' => $row['preheader'] ?? $def['preheader'] ?? '',
            'blocks' => isset($row['blocks']) ? (json_decode((string) $row['blocks'], true) ?: []) : $def['blocks'], 'design' => json_decode((string) ($row['design'] ?? ''), true) ?: null, 'vars' => $def['vars'] ?? ['name' => 'Asha Verma'], 'data' => $def['data'] ?? [], 'updated_at' => $row['updated_at'] ?? null];
    }

    /** @return array<string,array> */
    public static function all(): array
    {
        $rows = array_column(DB::all('SELECT * FROM email_templates ORDER BY id'), null, 'k'); $out = [];
        foreach (self::defs() as $key => $def) $out[$key] = self::row($key, $rows[$key] ?? []);
        foreach ($rows as $key => $row) if ($row['is_own']) $out[$key] = self::row($key, $row);
        return $out;
    }

    public static function get(string $key): array
    {
        $row = DB::one('SELECT * FROM email_templates WHERE k=?', [$key]);
        if (!$row && !isset(self::defs()[$key])) throw new HttpError(404, 'This email does not exist.');
        return self::row($key, $row ?? []);
    }

    /** Checks a layout that comes from the designer. */
    public static function blocks(mixed $blocks): array
    {
        if (!is_array($blocks) || !array_is_list($blocks) || count($blocks) > 60) throw new HttpError(422, 'The email could not be read.');
        return Fields::scrub(array_values(array_filter($blocks, static fn($b) => is_array($b) && in_array($b['type'] ?? '', EmailRenderer::BLOCKS, true))));
    }

    /** Fills a template. Used for sending and, with example data, for the preview. */
    public static function render(array $tpl, array $data, bool $edit = false): array
    {
        return (new EmailRenderer($data, $tpl['design'] ?? [], $edit))->message($tpl['subject'], $tpl['preheader'] ?? '', $tpl['blocks']);
    }

    /** @param array $opt reply_to, stop (link), headers, flow_id, subject (instead of the one in the template), files (a function that gives the attachments) */
    public static function send(string $key, string $to, array $data, array $opt = []): bool
    {
        $tpl = self::get($key);
        if (!$tpl['enabled'] && $tpl['can_turn_off'] && empty($opt['flow_id']) && empty($opt['force'])) return false;
        if (!empty($opt['subject'])) $tpl['subject'] = $opt['subject'];
        return self::deliver($tpl, $to, $data, $opt + ['template' => $key]);
    }

    public static function deliver(array $tpl, string $to, array $data, array $opt = []): bool
    {
        if (!empty($opt['stop'])) $data += ['stop' => $opt['stop']];
        $m = self::render($tpl, $data);
        $headers = ($opt['headers'] ?? []) + (empty($opt['stop']) ? [] : ['List-Unsubscribe' => "<{$opt['stop']}>"]);
        // Whoever may read the email log must not find a code or a link there that opens somebody's account.
        $secret = isset(self::defs()[$opt['template'] ?? '']['must']);
        return Mailer::deliver($to, $m['subject'], $m['html'], $m['text'], $opt['reply_to'] ?? null, $headers, ['template' => $opt['template'] ?? null, 'flow_id' => $opt['flow_id'] ?? null] + ($secret ? ['subject' => self::defs()[$opt['template']]['name']] : []), isset($opt['files']) ? $opt['files']() : []);
    }

    /** Example data for the preview: made-up people, real books. */
    public static function sample(array $tpl): array
    {
        $books = DB::all('SELECT title,slug,price FROM books WHERE deleted_at IS NULL AND ' . Resources::LIVE . ' ORDER BY price DESC, id LIMIT 2');
        $money = static fn($n) => '₹' . number_format((float) $n, 2);
        $has = static fn(string $part) => in_array($part, $tpl['data'], true) || $tpl['own'];
        $total = 50 + array_sum(array_map(static fn($b) => (float) $b['price'], $books));
        $vars = $tpl['vars']; if (isset($vars['total']) && $books) $vars['total'] = $money($total);
        $details = match (true) {
            $tpl['key'] === 'new_device' => [['Time', date('j M Y, g:i a')], ['Address', '203.0.113.7'], ['Browser', 'Chrome on Windows']],
            $tpl['key'] === 'staff_summary' => [['Visitors', '128'], ['Orders', '3'], ['Sales', '₹1,650.00'], ['Donations', '₹1,100.00'], ['Messages', '2'], ['New subscribers', '5']],
            $tpl['key'] === 'staff_order' => [['Name', 'Asha Verma'], ['Phone', '98765 43210'], ['City', 'Ranchi'], ['Payment', 'Paid']],
            str_contains($tpl['key'], 'donation') => [['Reference', 'MJD-1001'], ['Amount', '₹1,100.00'], ['Purpose', 'Writing and research'], ['Method', 'UPI'], ['Name', $tpl['to'] === 'staff' ? 'Asha Verma' : '']],
            $tpl['key'] === 'staff_note' => [['Book', $books[0]['title'] ?? ''], ['Copies left', '2']],
            default => [['Your name', 'Asha Verma'], ['Email', 'asha@example.com'], ['Message', 'I would like to invite you to a book discussion.']],
        };
        return ['vars' => $vars, 'items' => $has('items') ? array_map(static fn($b) => [$b['title'] . ' × 1', $money($b['price'])], $books) : [], 'totals' => $has('items') ? [['Delivery', $money(50)], ['Total', $money($total)]] : [], 'details' => $has('details') ? $details : [], 'links' => $has('links') ? array_map(static fn($b) => [$b['title'], "/books/{$b['slug']}#reviews"], $books) : [], 'downloads' => [],
            'stop' => in_array($tpl['category'], ['Newsletter', 'Your own'], true) ? EmailRenderer::web('/unsubscribe') : null];
    }

    /** What an order looks like in an email. */
    public static function order(array $o): array
    {
        $money = static fn($n) => '₹' . number_format((float) $n, 2);
        $totals = [];
        if ($o['discount'] > 0) $totals[] = ['Discount' . (empty($o['coupon_code']) ? '' : " ({$o['coupon_code']})"), '−' . $money($o['discount'])];
        if ($o['shipping'] > 0) $totals[] = ['Delivery', $money($o['shipping'])];
        $totals[] = ['Total', $money($o['total'])];
        return ['vars' => ['name' => $o['name'], 'number' => $o['number'], 'total' => $money($o['total']), 'status' => $o['status'], 'payment' => ucfirst((string) $o['payment_status']), 'carrier' => (string) $o['carrier'], 'tracking' => (string) $o['tracking_number'], 'link' => "/order/{$o['number']}?token={$o['access_token']}"],
            'items' => array_map(static fn($i) => [$i['title'] . ($i['format'] === 'ebook' ? ' (eBook)' : '') . " × {$i['qty']}", $money($i['line_total'])], $o['items']), 'totals' => $totals,
            'links' => array_values(array_map(static fn($i) => [$i['title'], "/books/{$i['slug']}#reviews"], array_filter(array_column($o['items'], null, 'slug'), static fn($i) => !empty($i['slug'])))),
            'downloads' => []];
    }

    public static function text(string $message): string
    {
        return (string) Html::clean('<p>' . nl2br(htmlspecialchars($message)) . '</p>');
    }

    /** Where alerts for the team go. */
    public static function team(): array
    {
        $list = array_filter(array_map('trim', preg_split('/[\s,;]+/', (string) Settings::get('alerts')['addresses'])), static fn($e) => (bool) filter_var($e, FILTER_VALIDATE_EMAIL));
        if (!$list && Settings::get('email')['notify_email']) $list = [Settings::get('email')['notify_email']];
        if (!$list && Settings::get('contact')['email']) $list = [Settings::get('contact')['email']]; // the official address
        return array_slice(array_values(array_unique($list)), 0, 10);
    }

    /** Sends an alert to the team, if this kind of alert is switched on. */
    public static function alert(string $kind, string $key, array $data, ?string $replyTo = null, array $to = []): void
    {
        if ($kind !== '' && empty(Settings::get('alerts')[$kind])) return;
        foreach ($to ?: self::team() as $email) self::send($key, $email, $data, ['reply_to' => $replyTo]);
    }

    public static function note(string $kind, string $title, string $message, array $details = [], string $link = '/admin'): void
    {
        self::alert($kind, 'staff_note', ['vars' => ['title' => $title, 'message' => $message, 'link' => $link], 'details' => $details]);
    }

    /** Called by cron: numbers of yesterday or of last week. */
    public static function summary(): bool
    {
        $cfg = Settings::get('alerts');
        if ($cfg['summary'] === 'off' || !Mailer::configured() || (int) date('G') < (int) $cfg['summary_hour'] || ($cfg['summary'] === 'weekly' && date('N') !== '1')) return false;
        if (json_decode((string) DB::val("SELECT v FROM settings WHERE k='_summary'")) === date('Y-m-d')) return false;
        DB::run("INSERT INTO settings (k,v) VALUES ('_summary',?) ON DUPLICATE KEY UPDATE v=VALUES(v)", [json_encode(date('Y-m-d'))]);
        $days = $cfg['summary'] === 'weekly' ? 7 : 1;
        $n = static fn(string $sql) => (float) DB::val($sql . " AND created_at>=DATE_SUB(CURDATE(), INTERVAL $days DAY) AND created_at<CURDATE()");
        $money = static fn(float $x) => '₹' . number_format($x, 2);
        self::alert('', 'staff_summary', ['vars' => ['period' => $days === 1 ? 'yesterday' : 'last week', 'link' => '/admin'], 'details' => array_map(static fn($x) => [$x[0], (string) $x[1]], [
            ['Visitors', (int) $n("SELECT COUNT(DISTINCT visitor) FROM analytics_events WHERE type='pageview'")], ['Orders', (int) $n("SELECT COUNT(*) FROM orders WHERE 1=1")], ['Sales', $money($n("SELECT COALESCE(SUM(total),0) FROM orders WHERE payment_status='paid'"))],
            ['Donations', $money($n("SELECT COALESCE(SUM(amount),0) FROM donations WHERE status='received'"))], ['Messages', (int) $n("SELECT COUNT(*) FROM form_submissions WHERE status<>'spam'")], ['New subscribers', (int) $n("SELECT COUNT(*) FROM subscribers WHERE 1=1")],
        ])]);
        return true;
    }
}
