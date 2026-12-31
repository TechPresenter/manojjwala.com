<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\DB;
use App\Core\Env;
use App\Core\HttpError;
use App\Core\Jwt;
use App\Core\Mailer;

/** Emails that follow by themselves after something happened: wait, ask a question, send, tell the team, stop. */
final class Flows
{
    public const TRIGGERS = [
        'subscriber' => ['Somebody joins the newsletter', 'subscriber'], 'order_placed' => ['An order is placed', 'order'], 'order_paid' => ['An order is paid', 'order'], 'order_shipped' => ['An order is sent off', 'order'],
        'order_finished' => ['An order is finished', 'order'], 'donation_received' => ['A donation is received', 'donation'], 'form_sent' => ['A form is sent', 'form'],
    ];
    public const QUESTIONS = [
        'paid' => ['The order is paid', ['order']], 'ebook' => ['The order has an eBook', ['order']], 'total' => ['The order is at least ₹…', ['order']], 'reviewed' => ['The person has written a review', ['order', 'subscriber', 'donation', 'form']],
        'bought' => ['The person has bought before', ['order', 'subscriber', 'donation', 'form']], 'donated' => ['The person has donated', ['order', 'subscriber', 'donation', 'form']], 'subscribed' => ['The person gets the newsletter', ['order', 'subscriber', 'donation', 'form']],
    ];
    private const UNITS = ['minutes' => 60, 'hours' => 3600, 'days' => 86400];

    /** Checks the steps that come from the editor; every step gets a lasting id, so people who are waiting keep their place. */
    public static function steps(mixed $steps, int $depth = 0): array
    {
        if (!is_array($steps) || !array_is_list($steps) || count($steps) > 40 || $depth > 4) throw new HttpError(422, 'The steps could not be read.');
        $out = [];
        foreach ($steps as $s) {
            $type = is_array($s) ? ($s['type'] ?? '') : '';
            $id = preg_match('/^[a-z0-9]{4,20}$/', (string) ($s['id'] ?? '')) ? $s['id'] : bin2hex(random_bytes(5));
            $out[] = ['id' => $id, 'type' => $type] + match ($type) {
                'wait' => ['amount' => max(1, min(365, (int) ($s['amount'] ?? 1))), 'unit' => isset(self::UNITS[$s['unit'] ?? '']) ? $s['unit'] : 'days', 'at' => preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', (string) ($s['at'] ?? '')) ? $s['at'] : ''],
                'email' => ['template' => self::template((string) ($s['template'] ?? '')), 'subject' => mb_substr(trim((string) ($s['subject'] ?? '')), 0, 200)],
                'if' => ['ask' => isset(self::QUESTIONS[$s['ask'] ?? '']) ? $s['ask'] : throw new HttpError(422, 'Choose a question for every branch.'), 'value' => max(0, (int) ($s['value'] ?? 0)), 'yes' => self::steps($s['yes'] ?? [], $depth + 1), 'no' => self::steps($s['no'] ?? [], $depth + 1)],
                'note' => ['text' => mb_substr(trim((string) ($s['text'] ?? '')), 0, 500)],
                'stop' => [],
                default => throw new HttpError(422, 'Unknown step.'),
            };
        }
        return $out;
    }

    private static function template(string $key): string
    {
        if ($key === '') throw new HttpError(422, 'Choose an email for every “Send an email” step.');
        Emails::get($key);
        return $key;
    }

    /** @return array<string,array{step:array,next:?string}> what follows each step, branches included */
    public static function chart(array $steps, ?string $after = null): array
    {
        $out = [];
        foreach ($steps as $i => $s) {
            $next = $steps[$i + 1]['id'] ?? $after;
            $out[$s['id']] = ['step' => $s, 'next' => $next];
            if ($s['type'] === 'if') $out += self::chart($s['yes'], $next) + self::chart($s['no'], $next);
        }
        return $out;
    }

    /** Something happened. Everyone goes through a flow once for each order, donation or message. */
    public static function start(string $trigger, string $subject, string $email, ?string $name, string $form = ''): void
    {
        if (!Mailer::configured()) return;
        foreach (DB::all("SELECT * FROM email_flows WHERE trigger_key=? AND status='active' AND deleted_at IS NULL", [$trigger]) as $flow) {
            $only = json_decode((string) $flow['options'], true)['form'] ?? '';
            if ($trigger === 'form_sent' && $only !== '' && $only !== $form) continue;
            $first = (json_decode($flow['steps'], true) ?: [])[0]['id'] ?? null;
            if (!$first || !DB::run('INSERT IGNORE INTO email_runs (flow_id,email,name,subject_key,step_id,next_at) VALUES (?,?,?,?,?,NOW())', [$flow['id'], $email, $name, $subject, $first])->rowCount()) continue;
            try { self::advance((int) DB::pdo()->lastInsertId()); } catch (\Throwable $e) { error_log("flow {$flow['id']}: $e"); }
        }
    }

    /** Called by cron. */
    public static function run(): int
    {
        if (!Mailer::configured()) return 0;
        $n = 0;
        foreach (DB::all("SELECT r.id FROM email_runs r JOIN email_flows f ON f.id=r.flow_id WHERE r.status='waiting' AND r.next_at<=NOW() AND f.status='active' AND f.deleted_at IS NULL ORDER BY r.next_at LIMIT 200") as $r) $n += self::advance((int) $r['id']);
        return $n;
    }

    private static function advance(int $id): int
    {
        // Claimed first, so two cron runs at once never send the same email twice.
        if (!DB::run("UPDATE email_runs SET next_at=DATE_ADD(NOW(), INTERVAL 1 HOUR) WHERE id=? AND status='waiting' AND next_at<=NOW()", [$id])->rowCount()) return 0;
        $run = DB::one('SELECT r.*, f.steps, f.name flow, f.trigger_key FROM email_runs r JOIN email_flows f ON f.id=r.flow_id WHERE r.id=?', [$id]);
        $end = static function (string $status, ?string $note, int $sent) use ($id): int { DB::update('email_runs', ['status' => $status, 'note' => $note, 'next_at' => null, 'sent' => $sent], $id); return $sent; };
        $chart = self::chart(json_decode($run['steps'], true) ?: []); $at = $run['step_id']; $sent = (int) $run['sent']; $before = $sent; $asked = null;
        for ($i = 0; $i < 100 && $at !== null; $i++) {
            if (!isset($chart[$at])) return $end('stopped', 'The step was taken out of the flow', $sent) - $before;
            ['step' => $s, 'next' => $next] = $chart[$at];
            if ($s['type'] === 'stop') return $end('done', null, $sent) - $before;
            if ($s['type'] === 'wait') {
                if ($next === null) break;
                $time = time() + $s['amount'] * self::UNITS[$s['unit']];
                if ($s['at'] !== '' && $s['unit'] === 'days') $time = strtotime(date('Y-m-d ', $time) . $s['at']);
                DB::update('email_runs', ['step_id' => $next, 'next_at' => date('Y-m-d H:i:s', $time), 'note' => null, 'sent' => $sent], $id);
                return $sent - $before;
            }
            $about = self::about($run);
            if (is_string($about)) return $end('stopped', $about, $sent) - $before;
            if ($s['type'] === 'if') { $asked = $at; $branch = self::answer($s, $about, $run) ? $s['yes'] : $s['no']; $at = $branch[0]['id'] ?? $next; continue; }
            if ($s['type'] === 'note') Emails::note('', $run['flow'], strtr($s['text'], ['{name}' => (string) $run['name'], '{email}' => $run['email']]), [['Name', (string) $run['name']], ['Email', $run['email']]], '/admin/flows');
            if ($s['type'] === 'email') {
                if ($s['template'] === 'payment_reminder' && ($about['order']['payment_status'] ?? '') === 'paid') { $at = $next; continue; }
                $ok = Emails::send($s['template'], $run['email'], $about['data'], ['flow_id' => (int) $run['flow_id'], 'subject' => $s['subject'], 'stop' => self::stopLink($run['email'])]);
                // The question before it is asked again then: the order may be paid by that time.
                // Tried again after 30 minutes, 1, 2, 4, 8 and 16 hours; then the flow goes on without it.
                $tries = $ok ? 0 : (int) DB::val("SELECT COUNT(*) FROM email_log WHERE flow_id=? AND to_email=? AND template=? AND status='failed' AND created_at>DATE_SUB(NOW(), INTERVAL 2 DAY)", [(int) $run['flow_id'], mb_substr($run['email'], 0, 190), $s['template']]);
                if (!$ok && $tries > 0 && $tries < 7) { DB::update('email_runs', ['step_id' => $asked ?? $at, 'next_at' => date('Y-m-d H:i:s', time() + 1800 * 2 ** ($tries - 1)), 'note' => 'The mail server refused it. Trying again.', 'sent' => $sent], $id); return $sent - $before; }
                if ($ok) { $sent++; if ($s['template'] === 'payment_reminder' && isset($about['order'])) { DB::run('UPDATE orders SET reminded_at=NOW(), updated_at=updated_at WHERE id=?', [$about['order']['id']]); Shop::event((int) $about['order']['id'], 'reminder', 'Payment reminder sent', false); } }
            }
            $at = $next; $asked = null;
        }
        return $end('done', null, $sent) - $before;
    }

    /** The order, donation or person a run is about, or the reason why it ends here. */
    private static function about(array $run): array|string
    {
        if (DB::val('SELECT 1 FROM email_stops WHERE email=?', [$run['email']])) return 'Asked for no more emails';
        [$kind, $id] = explode(':', $run['subject_key'], 2); $vars = ['name' => (string) $run['name'], 'email' => $run['email']];
        if ($kind === 'order') {
            $o = DB::val('SELECT id FROM orders WHERE id=?', [(int) $id]) ? Shop::detail((int) $id, false) : null;
            if (!$o) return 'The order was deleted';
            if (in_array($o['status'], ['cancelled', 'refunded'], true)) return 'The order was ' . $o['status'];
            $o['id'] = (int) $id;
            return ['data' => Emails::order($o), 'order' => $o];
        }
        if ($kind === 'donation') { $d = DB::one('SELECT * FROM donations WHERE id=?', [(int) $id]); return $d ? ['data' => Donations::mail($d)] : 'The donation was deleted'; }
        if ($kind === 'form') { $f = DB::one('SELECT s.*, f.name form FROM form_submissions s JOIN forms f ON f.id=s.form_id WHERE s.id=?', [(int) $id]); return !$f || $f['status'] === 'spam' ? 'The message was deleted' : ['data' => ['vars' => $vars + ['form' => $f['form']], 'details' => array_map(static fn($x) => [$x['label'], (string) $x['value']], json_decode($f['data'], true) ?: [])]]; }
        return DB::val("SELECT 1 FROM subscribers WHERE email=? AND status='active'", [$run['email']]) ? ['data' => ['vars' => $vars]] : 'Left the newsletter';
    }

    private static function answer(array $s, array $about, array $run): bool
    {
        $o = $about['order'] ?? null; $e = [$run['email']];
        return match ($s['ask']) {
            'paid' => $o !== null && $o['payment_status'] === 'paid', 'ebook' => $o !== null && in_array('ebook', array_column($o['items'], 'format'), true), 'total' => $o !== null && $o['total'] >= $s['value'],
            'reviewed' => (bool) DB::val('SELECT 1 FROM book_reviews WHERE email=? LIMIT 1', $e), 'bought' => (int) DB::val("SELECT COUNT(*) FROM orders WHERE email=? AND payment_status='paid' AND id<>?", [$run['email'], $o['id'] ?? 0]) > 0,
            'donated' => (bool) DB::val("SELECT 1 FROM donations WHERE email=? AND status='received' LIMIT 1", $e), 'subscribed' => (bool) DB::val("SELECT 1 FROM subscribers WHERE email=? AND status='active'", $e), default => false,
        };
    }

    public static function stopLink(string $email): string
    {
        $token = DB::val('SELECT token FROM subscribers WHERE email=?', [$email]) ?: Jwt::issue('stop', ['e' => $email], 86400 * 1000);
        return rtrim(Env::get('WEB_URL', ''), '/') . '/unsubscribe?token=' . $token;
    }

    /** An order is finished when it is delivered, or at once when it holds only eBooks. */
    public static function orderEvent(int $id, string $trigger): void
    {
        $o = DB::one('SELECT id,email,name FROM orders WHERE id=?', [$id]);
        if (!$o) return;
        self::start($trigger, "order:$id", $o['email'], $o['name']);
        if ($trigger === 'order_paid' && !DB::val("SELECT 1 FROM order_items WHERE order_id=? AND format='print' LIMIT 1", [$id])) self::start('order_finished', "order:$id", $o['email'], $o['name']);
    }
}
