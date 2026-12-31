<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Audit;
use App\Core\Auth;
use App\Core\DB;
use App\Core\Fields;
use App\Core\HttpError;
use App\Core\Mailer;
use App\Core\Request;
use App\Core\Settings;
use App\Services\EmailRenderer;
use App\Services\Emails;
use App\Services\Flows;

/** The email designer, the flows, the log, and the checks around the sending domain. */
final class EmailsController
{
    // ---- Templates ----

    public static function index(?Request $r = null): array
    {
        // With ?looks each email comes drawn, for the small pictures in the list.
        $look = static fn($t) => $r?->query('looks') ? ['html' => EmailRenderer::here(Emails::render($t, Emails::sample($t))['html'])] : [];
        $sent = array_column(DB::all("SELECT template, SUM(status='sent') sent, SUM(status='failed') failed FROM email_log WHERE created_at>=DATE_SUB(NOW(), INTERVAL 30 DAY) AND template IS NOT NULL GROUP BY template"), null, 'template');
        return ['connected' => Mailer::configured(), 'items' => array_values(array_map(static fn($t) => array_diff_key($t, ['blocks' => 1, 'design' => 1, 'vars' => 1, 'data' => 1]) + $look($t) + ['sent' => (int) ($sent[$t['key']]['sent'] ?? 0), 'failed' => (int) ($sent[$t['key']]['failed'] ?? 0)], Emails::all()))];
    }

    /** A template, or a newsletter that is written with blocks ("campaign-12"). */
    private static function load(string $key): array
    {
        if (!preg_match('/^campaign-(\d+)$/', $key, $m)) return Emails::get($key);
        $c = DB::one('SELECT * FROM campaigns WHERE id=? AND deleted_at IS NULL', [(int) $m[1]]) ?? throw new HttpError(404, 'Newsletter not found.');
        return ['key' => $key, 'name' => $c['subject'], 'campaign' => ['id' => (int) $c['id'], 'status' => $c['status']], 'can_turn_off' => false, 'enabled' => true, 'changed' => false] + FormsController::campaignMail($c);
    }

    private static function full(string $key): array
    {
        $t = self::load($key);
        return $t + ['original' => isset(Emails::defs()[$key]) ? array_intersect_key(Emails::defs()[$key], ['subject' => 1, 'preheader' => 1, 'blocks' => 1]) : null, 'connected' => Mailer::configured(), 'me' => Auth::user()['email']];
    }

    public static function show(Request $r): array
    {
        return self::full($r->params['key']);
    }

    /** @return array the parts of a template that may be edited, checked */
    private static function given(Request $r): array
    {
        $subject = $r->str('subject', 255) ?: throw new HttpError(422, 'Please check the highlighted fields.', ['subject' => 'Write a subject.']);
        $design = $r->input('design'); $known = Settings::schema()['email_design']['defaults'];
        return ['subject' => $subject, 'preheader' => $r->str('preheader', 255) ?: null, 'blocks' => json_encode(Emails::blocks($r->input('blocks')), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), 'design' => is_array($design) && $design ? json_encode(Fields::scrub(array_intersect_key($design, $known)), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : null];
    }

    public static function save(Request $r): array
    {
        $key = $r->params['key']; $old = self::load($key); $data = self::given($r);
        if (isset($old['campaign'])) {
            Auth::can('campaigns.edit');
            if (!in_array($old['campaign']['status'], ['draft', 'scheduled'], true)) throw new HttpError(409, 'This newsletter is already on its way.');
            DB::update('campaigns', ['blocks' => $data['blocks'] === '[]' ? null : $data['blocks']] + $data, $old['campaign']['id']); // no blocks: the simple text is used
        } else {
            $must = Emails::defs()[$key]['must'] ?? null;
            // These emails carry a code or a link that opens an account, so their wording is a matter of security.
            if ($must) Auth::can('security.edit');
            if ($must && !str_contains((string) $data['blocks'], $must)) throw new HttpError(422, "This email needs a button or text with $must. Without it the reader cannot go on.");
            $data += ['enabled' => (int) (!$old['can_turn_off'] || $r->input('enabled', true)), 'name' => $old['own'] ? ($r->str('name', 160) ?: $old['name']) : $old['name']];
            $id = DB::val('SELECT id FROM email_templates WHERE k=?', [$key]);
            $id ? DB::update('email_templates', $data, (int) $id) : DB::insert('email_templates', $data + ['k' => $key, 'is_own' => 0]);
        }
        Audit::log('emails.update', 'emails', $key, "Changed the email: {$old['name']}");
        return self::full($key);
    }

    public static function toggle(Request $r): array
    {
        $t = Emails::get($r->params['key']);
        if (!$t['can_turn_off']) throw new HttpError(409, 'This email is needed and stays on.');
        $on = (int) (bool) $r->input('enabled');
        DB::run('INSERT INTO email_templates (k,name,subject,preheader,blocks,enabled) VALUES (?,?,?,?,?,?) ON DUPLICATE KEY UPDATE enabled=VALUES(enabled)', [$t['key'], $t['name'], $t['subject'], $t['preheader'] ?: null, json_encode($t['blocks'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), $on]);
        Audit::log('emails.update', 'emails', $t['key'], ($on ? 'Switched on' : 'Switched off') . " the email: {$t['name']}");
        return self::index();
    }

    public static function create(Request $r): array
    {
        $name = $r->str('name', 160) ?: throw new HttpError(422, 'Please check the highlighted fields.', ['name' => 'Give the email a name.']);
        $from = $r->str('copy_of', 60) ? self::load($r->str('copy_of', 60)) : ['subject' => $name, 'preheader' => '', 'blocks' => [['type' => 'heading', 'text' => $name], ['type' => 'text', 'html' => '<p>Namaste {name},</p><p></p>']], 'design' => null];
        $key = 'own-' . bin2hex(random_bytes(5));
        DB::insert('email_templates', ['k' => $key, 'name' => $name, 'subject' => $from['subject'], 'preheader' => $from['preheader'] ?: null, 'blocks' => json_encode($from['blocks'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), 'design' => $from['design'] ? json_encode($from['design']) : null, 'is_own' => 1]);
        Audit::log('emails.create', 'emails', $key, "Created the email: $name");
        return self::full($key);
    }

    /** Your own emails are deleted; the ones that belong to the website go back to their first wording. */
    public static function destroy(Request $r): array
    {
        $t = Emails::get($r->params['key']);
        if ($t['own'] && DB::val('SELECT id FROM email_flows WHERE deleted_at IS NULL AND steps LIKE ? LIMIT 1', ['%"' . $t['key'] . '"%'])) throw new HttpError(409, 'A flow uses this email. Take it out there first.');
        DB::run('DELETE FROM email_templates WHERE k=?', [$t['key']]);
        Audit::log('emails.delete', 'emails', $t['key'], ($t['own'] ? 'Deleted the email: ' : 'Went back to the first wording: ') . $t['name']);
        return $t['own'] ? ['ok' => true] : self::full($t['key']);
    }

    /** What is on the designer's screen right now, not yet saved. */
    private static function draft(Request $r): array
    {
        $key = $r->str('key', 60); $t = $key !== '' ? self::load($key) : Emails::get('test');
        $design = is_array($r->input('design')) ? $r->input('design') : ($t['design'] ?? []);
        if (is_array($r->input('shared'))) $design['_shared'] = Fields::scrub(array_intersect_key($r->input('shared'), Settings::schema()['email_design']['defaults']));
        return ['subject' => $r->str('subject', 255) ?: $t['subject'], 'preheader' => $r->input('preheader') !== null ? $r->str('preheader', 255) : $t['preheader'], 'blocks' => $r->input('blocks') !== null ? Emails::blocks($r->input('blocks')) : $t['blocks'], 'design' => $design ?: []] + $t;
    }

    public static function look(Request $r): array
    {
        $t = self::draft($r); $data = Emails::sample($t);
        $m = Emails::render($t, $data, (bool) $r->input('edit'));
        return ['html' => EmailRenderer::here($m['html'])] + $m + ['sample' => $data['vars']];
    }

    public static function test(Request $r): array
    {
        if (!Mailer::configured()) throw new HttpError(422, 'Add the SMTP server under Settings, Domain & email first.');
        $to = $r->str('to', 190) ?: Auth::user()['email'];
        if (!filter_var($to, FILTER_VALIDATE_EMAIL)) throw new HttpError(422, 'Please check the highlighted fields.', ['to' => 'Enter a valid email address.']);
        $t = self::draft($r);
        if (!Emails::deliver(['subject' => '[Test] ' . $t['subject']] + $t, $to, Emails::sample($t), ['template' => $t['key'] ?? 'test'])) throw new HttpError(502, 'The email could not be sent. The mail server said: ' . mb_substr(Mailer::$error, 0, 200));
        return ['ok' => true, 'to' => $to];
    }

    // ---- Flows ----

    public static function flows(): array
    {
        $runs = array_column(DB::all("SELECT flow_id, SUM(status='waiting') waiting, COUNT(*) total, SUM(sent) sent FROM email_runs GROUP BY flow_id"), null, 'flow_id');
        $ready = require API_ROOT . '/config/flows.php';
        return ['connected' => Mailer::configured(), 'cron' => json_decode((string) DB::val("SELECT v FROM settings WHERE k='_cron'")), 'triggers' => array_map(static fn($t) => ['label' => $t[0], 'about' => $t[1]], Flows::TRIGGERS), 'ready' => array_map(static fn($k, $f) => ['key' => $k] + $f, array_keys($ready), $ready),
            'items' => array_map(static fn($f) => self::flow($f) + ['waiting' => (int) ($runs[$f['id']]['waiting'] ?? 0), 'total' => (int) ($runs[$f['id']]['total'] ?? 0), 'sent' => (int) ($runs[$f['id']]['sent'] ?? 0)], DB::all('SELECT * FROM email_flows WHERE deleted_at IS NULL ORDER BY id'))];
    }

    private static function flow(array $f): array
    {
        return ['id' => (int) $f['id'], 'name' => $f['name'], 'trigger_key' => $f['trigger_key'], 'options' => json_decode((string) $f['options'], true) ?: new \stdClass(), 'steps' => json_decode($f['steps'], true) ?: [], 'status' => $f['status'], 'updated_at' => $f['updated_at']];
    }

    private static function findFlow(Request $r): array
    {
        return DB::one('SELECT * FROM email_flows WHERE id=? AND deleted_at IS NULL', [(int) $r->params['id']]) ?? throw new HttpError(404, 'Flow not found.');
    }

    public static function showFlow(Request $r): array
    {
        $f = self::findFlow($r);
        return self::flow($f) + [
            'connected' => Mailer::configured(), 'triggers' => array_map(static fn($t) => ['label' => $t[0], 'about' => $t[1]], Flows::TRIGGERS), 'questions' => array_map(static fn($q) => ['label' => $q[0], 'about' => $q[1]], Flows::QUESTIONS),
            'forms' => DB::all('SELECT slug,name FROM forms WHERE deleted_at IS NULL ORDER BY name'), 'emails' => array_values(array_map(static fn($t) => ['key' => $t['key'], 'name' => $t['name'], 'subject' => $t['subject'], 'category' => $t['category']], array_filter(Emails::all(), static fn($t) => $t['to'] === 'customer'))),
            'at' => array_map('intval', array_column(DB::all("SELECT step_id, COUNT(*) n FROM email_runs WHERE flow_id=? AND status='waiting' GROUP BY step_id", [$f['id']]), 'n', 'step_id')) ?: new \stdClass(),
            'runs' => DB::all('SELECT id,email,name,subject_key,step_id,next_at,status,note,sent,created_at,updated_at FROM email_runs WHERE flow_id=? ORDER BY id DESC LIMIT 50', [$f['id']]),
        ];
    }

    public static function createFlow(Request $r): array
    {
        $ready = require API_ROOT . '/config/flows.php';
        if ($r->input('copy_of')) { $x = DB::one('SELECT * FROM email_flows WHERE id=? AND deleted_at IS NULL', [(int) $r->input('copy_of')]) ?? throw new HttpError(404, 'Flow not found.'); $new = ['name' => mb_substr($x['name'], 0, 150) . ' (copy)', 'trigger' => $x['trigger_key'], 'steps' => json_decode($x['steps'], true) ?: []]; }
        else $new = $ready[$r->str('ready', 20)] ?? $ready['blank'];
        $id = DB::insert('email_flows', ['name' => $r->str('name', 160) ?: $new['name'], 'trigger_key' => $new['trigger'], 'options' => '{}', 'steps' => json_encode(Flows::steps($new['steps']), JSON_UNESCAPED_UNICODE)]);
        Audit::log('emails.flow', 'flows', $id, 'Created the flow: ' . $new['name']);
        return ['id' => $id];
    }

    public static function saveFlow(Request $r): array
    {
        $f = self::findFlow($r);
        $trigger = $r->str('trigger_key', 40);
        if (!isset(Flows::TRIGGERS[$trigger])) throw new HttpError(422, 'Choose what starts the flow.');
        $steps = Flows::steps($r->input('steps', [])); $about = Flows::TRIGGERS[$trigger][1];
        foreach (Flows::chart($steps) as $x) if ($x['step']['type'] === 'if' && !in_array($about, Flows::QUESTIONS[$x['step']['ask']][1], true)) throw new HttpError(422, 'The question “' . Flows::QUESTIONS[$x['step']['ask']][0] . '” does not fit this start.');
        if ($f['status'] === 'active' && !$steps) throw new HttpError(422, 'A running flow needs at least one step. Pause it first.');
        DB::update('email_flows', ['name' => $r->str('name', 160) ?: $f['name'], 'trigger_key' => $trigger, 'options' => json_encode(['form' => mb_substr((string) ($r->input('options', [])['form'] ?? ''), 0, 120)]), 'steps' => json_encode($steps, JSON_UNESCAPED_UNICODE)], (int) $f['id']);
        Audit::log('emails.flow', 'flows', $f['id'], "Changed the flow: {$f['name']}");
        return self::showFlow($r);
    }

    public static function flowStatus(Request $r): array
    {
        $f = self::findFlow($r); $on = (bool) $r->input('active');
        if ($on) {
            if (!Mailer::configured()) throw new HttpError(422, 'Add the SMTP server under Settings, Domain & email first. Without it no email can go out.');
            if (!array_filter(Flows::chart(json_decode($f['steps'], true) ?: []), static fn($x) => in_array($x['step']['type'], ['email', 'note'], true))) throw new HttpError(422, 'Add an email to the flow first.');
        }
        DB::update('email_flows', ['status' => $on ? 'active' : 'paused'], (int) $f['id']);
        Audit::log('emails.flow', 'flows', $f['id'], ($on ? 'Started' : 'Paused') . " the flow: {$f['name']}");
        return ['ok' => true, 'status' => $on ? 'active' : 'paused'];
    }

    public static function deleteFlow(Request $r): array
    {
        $f = self::findFlow($r);
        DB::run("UPDATE email_runs SET status='stopped', next_at=NULL, note='The flow was deleted' WHERE flow_id=? AND status='waiting'", [$f['id']]);
        DB::update('email_flows', ['deleted_at' => date('Y-m-d H:i:s'), 'status' => 'paused'], (int) $f['id']);
        Audit::log('emails.flow', 'flows', $f['id'], "Deleted the flow: {$f['name']}");
        return ['ok' => true];
    }

    /** Every email of the flow at once, with example data, to your own address. */
    public static function tryFlow(Request $r): array
    {
        $f = self::findFlow($r);
        if (!Mailer::configured()) throw new HttpError(422, 'Add the SMTP server under Settings, Domain & email first.');
        $n = 0;
        foreach (Flows::chart(json_decode($f['steps'], true) ?: []) as $x) {
            if ($x['step']['type'] !== 'email' || $n >= 10) continue;
            $t = Emails::get($x['step']['template']); if ($x['step']['subject'] !== '') $t['subject'] = $x['step']['subject'];
            if (!Emails::deliver(['subject' => '[Test ' . ($n + 1) . '] ' . $t['subject']] + $t, Auth::user()['email'], Emails::sample($t), ['template' => $t['key']])) throw new HttpError(502, 'The email could not be sent. The mail server said: ' . mb_substr(Mailer::$error, 0, 200));
            $n++;
        }
        if (!$n) throw new HttpError(422, 'This flow has no email yet.');
        return ['sent' => $n, 'to' => Auth::user()['email']];
    }

    public static function stopRun(Request $r): array
    {
        DB::run("UPDATE email_runs SET status='stopped', next_at=NULL, note='Stopped by hand' WHERE id=? AND status='waiting'", [(int) $r->params['id']]);
        return ['ok' => true];
    }

    // ---- Log ----

    public static function log(Request $r): array
    {
        $where = ['1=1']; $p = [];
        if (in_array($r->query('status'), ['sent', 'failed', 'stored'], true)) { $where[] = 'l.status=?'; $p[] = $r->query('status'); }
        if ($r->query('template')) { $where[] = 'l.template=?'; $p[] = $r->query('template'); }
        if ($r->query('q')) { $where[] = '(l.to_email LIKE ? OR l.subject LIKE ?)'; array_push($p, DB::like($r->query('q')), DB::like($r->query('q'))); }
        $sql = implode(' AND ', $where); $per = 30; $page = $r->int('page', 1, 1, 100000); $total = (int) DB::val("SELECT COUNT(*) FROM email_log l WHERE $sql", $p);
        $names = array_map(static fn($t) => $t['name'], Emails::all()) + ['newsletter' => 'Newsletter'];
        return ['connected' => Mailer::configured(), 'items' => array_map(static fn($x) => $x + ['name' => $names[$x['template']] ?? null], DB::all("SELECT l.id,l.to_email,l.subject,l.template,l.status,l.error,l.created_at,f.name flow FROM email_log l LEFT JOIN email_flows f ON f.id=l.flow_id WHERE $sql ORDER BY l.id DESC LIMIT $per OFFSET " . ($page - 1) * $per, $p)), 'total' => $total, 'page' => $page, 'pages' => (int) max(1, ceil($total / $per)),
            'counts' => array_map('intval', array_column(DB::all('SELECT status, COUNT(*) n FROM email_log WHERE created_at>=DATE_SUB(NOW(), INTERVAL 30 DAY) GROUP BY status'), 'n', 'status')) ?: new \stdClass(), 'names' => $names, 'stops' => (int) DB::val('SELECT COUNT(*) FROM email_stops')];
    }

    // ---- Alerts and domain ----

    /** The alerts with an example of each, for the preview beside the switches. */
    public static function alertLook(Request $r): array
    {
        $book = DB::val('SELECT title FROM books WHERE deleted_at IS NULL AND ' . \App\Services\Resources::LIVE . ' ORDER BY id LIMIT 1') ?: 'A book';
        [$key, $data] = match ($r->str('kind', 20)) {
            'order_paid' => ['staff_order', ['vars' => ['event' => 'Paid order']]], 'donation' => ['staff_donation', []], 'form' => ['staff_form', []],
            'review' => ['staff_note', ['vars' => ['title' => 'A new review is waiting', 'message' => 'Read it and decide whether it appears on the website.'], 'details' => [['Book', $book], ['Stars', '5'], ['Name', 'Asha Verma']]]],
            'subscriber' => ['staff_note', ['vars' => ['title' => 'A new subscriber', 'message' => 'Somebody joined the newsletter.'], 'details' => [['Email', 'asha@example.com'], ['From', 'Footer']]]],
            'stock' => ['staff_note', []],
            'security' => ['staff_note', ['vars' => ['title' => 'An account was locked', 'message' => 'Somebody entered too many wrong passwords for ' . Auth::user()['email'] . '.'], 'details' => [['Address', '203.0.113.7'], ['Browser', 'Chrome on Windows'], ['Locked for', '15 minutes']]]],
            'backup' => ['staff_note', ['vars' => ['title' => 'The backup failed', 'message' => 'The automatic copy of the website could not be made.'], 'details' => [['Reason', 'No space left on the disk']]]],
            'summary' => ['staff_summary', []], default => ['staff_order', []],
        };
        $t = Emails::get($key); $sample = Emails::sample($t);
        $m = Emails::render($t, ['vars' => ($data['vars'] ?? []) + $sample['vars']] + array_diff_key($data, ['vars' => 1]) + $sample);
        return ['html' => EmailRenderer::here($m['html'])] + $m + ['to' => Emails::team(), 'template' => $key, 'connected' => Mailer::configured()];
    }

    /** Looks up the DNS records that decide whether mail lands in the inbox. */
    public static function domain(Request $r): array
    {
        $cfg = Settings::get('email');
        $domain = strtolower(trim((string) $r->query('domain', ''))) ?: substr(strrchr($cfg['from_email'], '@') ?: '', 1);
        if ($domain === '') return ['domain' => '', 'checks' => []];
        if (!preg_match('/^(?=.{4,190}$)([a-z0-9-]+\.)+[a-z]{2,}$/', $domain)) throw new HttpError(422, 'Please check the highlighted fields.', ['domain' => 'Enter a domain such as example.com.']);
        $txt = static function (string $host): array { $rows = @dns_get_record($host, DNS_TXT); return is_array($rows) ? array_map(static fn($x) => implode('', $x['entries'] ?? [$x['txt'] ?? '']), $rows) : []; };
        $find = static fn(array $rows, string $start) => array_values(array_filter($rows, static fn($x) => stripos(ltrim($x), $start) === 0))[0] ?? null;
        $mx = @dns_get_record($domain, DNS_MX) ?: []; $spf = $find($txt($domain), 'v=spf1'); $dmarc = $find($txt("_dmarc.$domain"), 'v=DMARC1'); $dkim = null; $by = '';
        $selector = preg_replace('/[^a-z0-9._-]/i', '', (string) $r->query('selector', ''));
        foreach (array_filter([$selector ?: null, 'google', 'default', 'selector1', 'selector2', 'mail', 'dkim', 'k1', 's1', 'zoho', 'zmail', 'brevo', 'hostingermail1', 'titan1', 'amazonses', 'smtp']) as $s) {
            $row = $find($txt("$s._domainkey.$domain"), 'v=DKIM1') ?? (@dns_get_record("$s._domainkey.$domain", DNS_CNAME)[0]['target'] ?? null);
            if ($row) { $dkim = $row; $by = $s; break; }
        }
        return ['domain' => $domain, 'checks' => [
            ['key' => 'mx', 'label' => 'MX: the domain can receive mail', 'ok' => (bool) $mx, 'found' => implode(', ', array_slice(array_column($mx, 'target'), 0, 3)), 'help' => 'Set by your email provider. Without it nobody can answer your emails.'],
            ['key' => 'spf', 'label' => 'SPF: which servers may send for you', 'ok' => $spf !== null, 'found' => (string) $spf, 'help' => 'A TXT record on ' . $domain . ' that begins with v=spf1. Your email provider gives you the exact text.'],
            ['key' => 'dkim', 'label' => 'DKIM: the emails are signed', 'ok' => $dkim !== null, 'found' => $dkim ? "$by: " . mb_substr($dkim, 0, 90) . '…' : '', 'help' => 'A TXT or CNAME record at …._domainkey.' . $domain . '. If your provider uses its own selector, enter it above.'],
            ['key' => 'dmarc', 'label' => 'DMARC: what happens to forged emails', 'ok' => $dmarc !== null, 'found' => (string) $dmarc, 'help' => 'A TXT record at _dmarc.' . $domain . ', for example: v=DMARC1; p=none; rua=mailto:postmaster@' . $domain],
        ]];
    }
}
