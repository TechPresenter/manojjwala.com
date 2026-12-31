<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Audit;
use App\Core\Auth;
use App\Core\Crypto;
use App\Core\DB;
use App\Core\Fields;
use App\Core\Html;
use App\Services\Resources;
use App\Core\HttpError;
use App\Core\Jwt;
use App\Core\Mailer;
use App\Core\Phone;
use App\Core\RateLimiter;
use App\Core\Request;
use App\Core\Settings;
use App\Services\Csv;
use App\Services\Emails;
use App\Services\Flows;
use App\Services\Traffic;

/** Website forms, spam checks, newsletter sign-up and sending. */
final class FormsController
{
    public static function form(Request $r): array
    {
        $form = DB::one("SELECT name,slug,fields,submit_label,success_message FROM forms WHERE slug=? AND status='published' AND deleted_at IS NULL", [$r->params['slug']]) ?? throw new HttpError(404, 'Form not found.');
        $form['fields'] = json_decode($form['fields'], true) ?: [];
        return $form;
    }

    /** A signed timestamp; a form sent back faster than a person could type is treated as automated. */
    public static function ticket(): array
    {
        return ['ticket' => Jwt::issue('form', ['t' => time()], 86400)];
    }

    /** Checks shared by every public form. Throws, or returns a spam score for borderline content. */
    public static function assertHuman(Request $r, string $text = ''): int
    {
        $cfg = Settings::get('spam');
        RateLimiter::hit('form:' . Request::ip(), 8, 3600);
        if ($cfg['honeypot'] && $r->str('website_url') !== '') throw new HttpError(422, 'The form could not be sent.');
        $ticket = Jwt::verify($r->str('ticket', 2000), 'form') ?? throw new HttpError(422, 'The form expired. Please send it again.');
        if (time() - (int) $ticket['t'] < (int) $cfg['min_seconds']) throw new HttpError(422, 'That was very quick. Please wait a moment and send again.');
        if ($cfg['turnstile_secret']) {
            $ch = curl_init('https://challenges.cloudflare.com/turnstile/v0/siteverify');
            curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8, CURLOPT_POSTFIELDS => ['secret' => $cfg['turnstile_secret'], 'response' => $r->str('turnstile', 3000), 'remoteip' => Request::ip()]]);
            if (!(json_decode((string) curl_exec($ch), true)['success'] ?? false)) throw new HttpError(422, 'Please complete the check that you are human.');
        }
        $score = max(0, preg_match_all('#https?://|www\.#i', $text) - (int) $cfg['max_links']) * 3;
        foreach (array_filter(array_map('trim', explode("\n", (string) $cfg['blocked_words']))) as $word) if (mb_stripos($text, $word) !== false) $score += 5;
        return $score;
    }

    public static function submit(Request $r): array
    {
        $form = DB::one("SELECT * FROM forms WHERE slug=? AND status='published' AND deleted_at IS NULL", [$r->params['slug']]) ?? throw new HttpError(404, 'Form not found.');
        $input = (array) $r->input('data', []);
        $data = []; $errors = []; $replyTo = null;
        foreach (json_decode($form['fields'], true) ?: [] as $field) {
            $key = (string) ($field['name'] ?? '');
            if ($key === '') continue;
            $options = array_filter(array_map('trim', explode(',', (string) ($field['options'] ?? ''))));
            $def = ['label' => $field['label'] ?? $key, 'required' => !empty($field['required'])] + match ($field['type'] ?? 'text') {
                'email' => ['type' => 'email'], 'tel' => ['type' => 'phone'], 'textarea' => ['type' => 'textarea', 'max' => 5000],
                'select' => ['type' => 'select', 'options' => array_combine($options, $options)], 'checkbox' => ['type' => 'bool'], 'date' => ['type' => 'date'], default => ['type' => 'text', 'max' => 300],
            };
            try {
                $value = Fields::clean($def, ($def['type'] === 'bool' && empty($input[$key])) ? null : ($input[$key] ?? null), $key);
                $data[] = ['label' => $def['label'], 'value' => match ($def['type']) { 'bool' => $value ? 'Yes' : 'No', 'phone' => Phone::show($value), default => $value }];
                if ($def['type'] === 'email' && $value) $replyTo = $value;
            } catch (HttpError $e) { $errors += $e->errors; }
        }
        if ($errors) throw new HttpError(422, 'Please check the highlighted fields.', $errors);
        $score = self::assertHuman($r, implode("\n", array_map(static fn($d) => (string) $d['value'], $data)));
        $id = DB::insert('form_submissions', ['form_id' => $form['id'], 'data' => json_encode($data, JSON_UNESCAPED_UNICODE), 'status' => $score >= 5 ? 'spam' : 'new', 'spam_score' => $score, 'page' => $r->str('page') ?: null, 'ip' => Request::ip()]);
        if ($score < 5) {
            Traffic::goal('message', $r->str('page') ?: '/', $form['name']);
            $details = array_map(static fn($d) => [$d['label'], (string) $d['value']], $data);
            $name = (string) (array_values(array_filter($data, static fn($d) => (bool) preg_match('/name|नाम/iu', $d['label'])))[0]['value'] ?? '');
            Emails::alert('form', 'staff_form', ['vars' => ['form' => $form['name'], 'number' => (string) $id, 'name' => $name, 'link' => '/admin/messages'], 'details' => $details], $replyTo, $form['notify_email'] ? [$form['notify_email']] : []);
            if ($replyTo) { Emails::send('form_reply', $replyTo, ['vars' => ['name' => $name, 'form' => $form['name']], 'details' => $details]); Flows::start('form_sent', "form:$id", $replyTo, $name, $form['slug']); }
        }
        return ['message' => $form['success_message']];
    }

    public static function submissions(Request $r): array
    {
        $where = ['1=1']; $params = [];
        if ($r->query('form_id')) { $where[] = 's.form_id=?'; $params[] = (int) $r->query('form_id'); }
        if ($r->query('status')) { $where[] = 's.status=?'; $params[] = $r->query('status'); } else $where[] = "s.status<>'spam'";
        if ($r->query('q')) { $where[] = '(s.data LIKE ? OR s.data LIKE ?)'; array_push($params, DB::like($r->query('q')), DB::like(Phone::show($r->query('q')))); }
        foreach (['from' => '>=', 'to' => '<='] as $key => $op) if ($t = strtotime((string) $r->query($key, ''))) { $where[] = "DATE(s.created_at)$op?"; $params[] = date('Y-m-d', $t); }
        $sql = implode(' AND ', $where);
        if ($r->query('export') === 'csv') {
            Auth::can('submissions.export');
            Audit::log('submissions.export', 'submissions', null, 'Exported form messages');
            Csv::send('messages', array_map(static fn($s) => ['form' => $s['form'], 'date' => $s['created_at'], 'status' => $s['status'], 'message' => implode(' | ', array_map(static fn($d) => "{$d['label']}: {$d['value']}", json_decode($s['data'], true) ?: []))], DB::all("SELECT s.*, f.name form FROM form_submissions s JOIN forms f ON f.id=s.form_id WHERE $sql ORDER BY s.id DESC", $params)));
        }
        $per = 20; $page = $r->int('page', 1, 1, 100000);
        $total = (int) DB::val("SELECT COUNT(*) FROM form_submissions s WHERE $sql", $params);
        return ['items' => array_map(static fn($s) => ['data' => json_decode($s['data'], true)] + $s, DB::all("SELECT s.*, f.name form FROM form_submissions s JOIN forms f ON f.id=s.form_id WHERE $sql ORDER BY s.id DESC LIMIT $per OFFSET " . ($page - 1) * $per, $params)), 'total' => $total, 'page' => $page, 'pages' => (int) max(1, ceil($total / $per)), 'counts' => DB::all('SELECT status, COUNT(*) n FROM form_submissions GROUP BY status')];
    }

    public static function updateSubmission(Request $r): array
    {
        $status = $r->str('status', 20);
        if (!in_array($status, ['new', 'read', 'replied', 'spam'], true)) throw new HttpError(422, 'Unknown status.');
        DB::update('form_submissions', ['status' => $status], (int) $r->params['id']);
        return ['ok' => true];
    }

    public static function deleteSubmission(Request $r): array
    {
        DB::run('DELETE FROM form_submissions WHERE id=?', [(int) $r->params['id']]);
        Audit::log('submissions.delete', 'submissions', $r->params['id'], 'Deleted a form message');
        return ['ok' => true];
    }

    // ---- Newsletter ----

    public static function subscribe(Request $r): array
    {
        $email = Fields::clean(['type' => 'email', 'label' => 'Email', 'required' => true], $r->input('email'), 'email');
        self::assertHuman($r);
        $known = DB::val("SELECT id FROM subscribers WHERE email=? AND status='active'", [$email]);
        DB::run("INSERT INTO subscribers (email,name,token,source) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE status='active', name=COALESCE(VALUES(name),name)", [$email, $r->str('name', 120) ?: null, Crypto::token(20), $r->str('source', 120) ?: null]);
        DB::run('DELETE FROM email_stops WHERE email=?', [$email]);
        if (!$known) {
            $s = DB::one('SELECT id,name,source FROM subscribers WHERE email=?', [$email]);
            Traffic::goal('subscribe', $r->str('page') ?: '/', $s['source']);
            Emails::note('subscriber', 'A new subscriber', 'Somebody joined the newsletter.', [['Email', $email], ['Name', (string) $s['name']], ['From', (string) $s['source']]], '/admin/subscribers');
            Flows::start('subscriber', "subscriber:{$s['id']}", $email, $s['name']);
        }
        return ['message' => 'Thank you. You are on the list.'];
    }

    public static function unsubscribe(Request $r): array
    {
        $token = $r->str('token', 600) ?: (string) $r->query('token', '');
        $email = DB::val('SELECT email FROM subscribers WHERE token=?', [$token]) ?: (Jwt::verify($token, 'stop')['e'] ?? null);
        if (!$email) return ['ok' => true, 'changed' => false];
        $done = DB::run("UPDATE subscribers SET status='unsubscribed' WHERE email=? AND status='active'", [$email])->rowCount();
        $done += DB::run('INSERT IGNORE INTO email_stops (email) VALUES (?)', [$email])->rowCount();
        DB::run("UPDATE email_runs SET status='stopped', next_at=NULL, note='Asked for no more emails' WHERE email=? AND status='waiting'", [$email]);
        return ['ok' => true, 'changed' => $done > 0];
    }

    public static function subscribers(Request $r): array
    {
        if ($r->query('export') === 'csv') { Auth::can('subscribers.export'); Audit::log('subscribers.export', 'subscribers', null, 'Exported subscribers'); Csv::send('subscribers', DB::all('SELECT email,name,status,source,created_at FROM subscribers ORDER BY id DESC')); }
        $where = ['1=1']; $params = [];
        if ($r->query('q')) { $where[] = '(email LIKE ? OR name LIKE ?)'; array_push($params, DB::like($r->query('q')), DB::like($r->query('q'))); }
        if ($r->query('status')) { $where[] = 'status=?'; $params[] = $r->query('status'); }
        foreach (['from' => '>=', 'to' => '<='] as $key => $op) if ($t = strtotime((string) $r->query($key, ''))) { $where[] = "DATE(created_at)$op?"; $params[] = date('Y-m-d', $t); }
        $sql = implode(' AND ', $where); $per = 25; $page = $r->int('page', 1, 1, 100000);
        $total = (int) DB::val("SELECT COUNT(*) FROM subscribers WHERE $sql", $params);
        return ['items' => DB::all("SELECT id,email,name,status,source,created_at FROM subscribers WHERE $sql ORDER BY id DESC LIMIT $per OFFSET " . ($page - 1) * $per, $params), 'total' => $total, 'page' => $page, 'pages' => (int) max(1, ceil($total / $per)), 'active' => (int) DB::val("SELECT COUNT(*) FROM subscribers WHERE status='active'")];
    }

    public static function deleteSubscriber(Request $r): array
    {
        DB::run('DELETE FROM subscribers WHERE id=?', [(int) $r->params['id']]);
        Audit::log('subscribers.delete', 'subscribers', $r->params['id'], 'Deleted a subscriber');
        return ['ok' => true];
    }

    /** Starts sending. Each call (or cron run) sends one batch, so long lists never time out. */
    public static function sendCampaign(Request $r): array
    {
        $id = (int) $r->params['id'];
        $campaign = DB::one('SELECT * FROM campaigns WHERE id=? AND deleted_at IS NULL', [$id]) ?? throw new HttpError(404, 'Newsletter not found.');
        if ($campaign['status'] === 'sent') throw new HttpError(409, 'This newsletter was already sent.');
        if (trim((string) $campaign['content']) === '' && !json_decode((string) $campaign['blocks'], true)) throw new HttpError(422, 'Write the message first.');
        if (!Mailer::configured()) throw new HttpError(422, 'Add the SMTP details in Settings → Email first.');
        if ($r->input('test')) {
            $tpl = self::campaignMail(['subject' => '[Test] ' . $campaign['subject']] + $campaign);
            if (!Emails::deliver($tpl, Auth::user()['email'], Emails::sample($tpl), ['template' => 'newsletter'])) throw new HttpError(502, 'The email could not be sent. The mail server said: ' . Mailer::$error);
            return ['test' => true, 'to' => Auth::user()['email']];
        }
        if (in_array($campaign['status'], ['draft', 'scheduled'], true)) { DB::update('campaigns', ['status' => 'sending'], $id); Audit::log('campaigns.send', 'campaigns', $id, 'Started sending: ' . $campaign['subject']); }
        return self::sendBatch($id);
    }

    /** Sets the time a newsletter goes out, or takes it back. cron.php does the sending. */
    public static function scheduleCampaign(Request $r): array
    {
        $def = Resources::get('campaigns');
        $campaign = Resources::find($def, (int) $r->params['id']);
        if (!in_array($campaign['status'], ['draft', 'scheduled'], true)) throw new HttpError(409, 'This newsletter is already on its way.');
        $at = $r->input('send_at') ? Fields::clean(['type' => 'datetime', 'label' => 'Send at'], $r->input('send_at'), 'send_at') : null;
        if ($at !== null) {
            if ($at <= date('Y-m-d H:i:s')) throw new HttpError(422, 'Please check the highlighted fields.', ['send_at' => 'Choose a date and time in the future.']);
            if (!Mailer::configured()) throw new HttpError(422, 'Add the SMTP details in Settings → Email first.');
        }
        DB::update('campaigns', ['status' => $at ? 'scheduled' : 'draft', 'send_at' => $at], $campaign['id']);
        Audit::log('campaigns.schedule', 'campaigns', $campaign['id'], ($at ? 'Scheduled for ' . date('j M Y, g:i a', strtotime($at)) : 'Schedule removed') . ": {$campaign['subject']}");
        return Resources::find($def, $campaign['id']);
    }

    /** A newsletter is written as text, or built from blocks like every other email. */
    public static function campaignMail(array $c): array
    {
        $blocks = is_string($c['blocks'] ?? null) ? json_decode($c['blocks'], true) : ($c['blocks'] ?? null);
        $design = is_string($c['design'] ?? null) ? json_decode($c['design'], true) : ($c['design'] ?? null);
        return ['key' => 'newsletter', 'subject' => (string) ($c['subject'] ?? ''), 'preheader' => (string) ($c['preheader'] ?? ''), 'blocks' => is_array($blocks) && $blocks ? $blocks : [['type' => 'text', 'html' => (string) ($c['content'] ?? '')]], 'design' => is_array($design) ? $design : [], 'vars' => ['name' => 'Asha Verma'], 'data' => [], 'category' => 'Newsletter', 'own' => false, 'to' => 'customer'];
    }

    /** The finished email, for the preview beside the editor. */
    public static function campaignLook(Request $r): array
    {
        // A newsletter made in the designer keeps its blocks; the simple text is not used then.
        $made = $r->input('id') ? DB::one('SELECT blocks,design FROM campaigns WHERE id=? AND deleted_at IS NULL', [(int) $r->input('id')]) ?? [] : [];
        $tpl = self::campaignMail(['subject' => $r->str('subject', 255), 'preheader' => $r->str('preheader', 255), 'content' => Html::clean((string) $r->input('content', ''))] + $made);
        return ['html' => \App\Services\EmailRenderer::here(Emails::render($tpl, Emails::sample($tpl))['html'])];
    }

    /** Sends the next part. Only one sender works on a newsletter at a time: cron and an open admin page may both ask. */
    public static function sendBatch(int $id, int $size = 25): array
    {
        if (!Mailer::configured()) throw new HttpError(422, 'Add the SMTP details in Settings → Email first.');
        $lock = 'mj_news_' . substr(hash('sha256', (string) DB::val('SELECT DATABASE()')), 0, 16) . "_$id";
        if ((int) DB::val('SELECT GET_LOCK(?,0)', [$lock]) !== 1) return ['done' => false] + self::sentSoFar($id);
        try {
            return self::sendPart($id, $size);
        } finally {
            DB::val('SELECT RELEASE_LOCK(?)', [$lock]);
        }
    }

    private static function sentSoFar(int $id): array
    {
        $now = DB::one('SELECT sent_count,failed_count FROM campaigns WHERE id=?', [$id]);
        return ['sent' => (int) ($now['sent_count'] ?? 0), 'failed' => (int) ($now['failed_count'] ?? 0)];
    }

    private static function sendPart(int $id, int $size): array
    {
        $campaign = DB::one("SELECT * FROM campaigns WHERE id=? AND status='sending'", [$id]);
        if (!$campaign) return ['done' => true] + self::sentSoFar($id);
        $rows = DB::all("SELECT * FROM subscribers WHERE status='active' AND id>? ORDER BY id LIMIT $size", [(int) $campaign['last_subscriber_id']]);
        $tpl = self::campaignMail($campaign);
        $safe = (int) $campaign['last_subscriber_id']; $row = 0; $cut = false; $start = microtime(true);
        foreach ($rows as $s) {
            if (microtime(true) - $start > 40) { $cut = true; break; }
            // Noted before it is sent: if this program is stopped here, nobody gets the newsletter twice.
            DB::run('UPDATE campaigns SET last_subscriber_id=? WHERE id=?', [$s['id'], $id]);
            $ok = Emails::deliver($tpl, $s['email'], ['vars' => ['name' => (string) $s['name'], 'email' => $s['email']]], ['template' => 'newsletter', 'stop' => Flows::stopLink($s['email'])]);
            $row = !$ok && Mailer::$later ? $row + 1 : 0;
            if (!$ok && (Mailer::$down || $row === 5)) {
                // The server is away, or it takes nothing more for now. Those who were put off come first when it goes on.
                DB::run('UPDATE campaigns SET last_subscriber_id=?, failed_count=GREATEST(0,CAST(failed_count AS SIGNED)-?) WHERE id=?', [$safe, max(0, $row - 1), $id]);
                throw new HttpError(502, 'The mail server takes no emails at the moment, so the newsletter is paused. It goes on by itself with the next run of the timed jobs. The server said: ' . mb_substr(Mailer::$error, 0, 200));
            }
            DB::run('UPDATE campaigns SET sent_count=sent_count+?, failed_count=failed_count+? WHERE id=?', [(int) $ok, (int) !$ok, $id]);
            if (!$row) $safe = (int) $s['id'];
        }
        $done = !$cut && count($rows) < $size;
        if ($done) DB::run("UPDATE campaigns SET status='sent', sent_at=NOW() WHERE id=? AND status='sending'", [$id]);
        return ['done' => $done] + self::sentSoFar($id);
    }
}
