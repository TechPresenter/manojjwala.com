<?php
declare(strict_types=1);

namespace App\Core;

/** Minimal SMTP client (STARTTLS / implicit TLS). Without SMTP settings, messages are written to storage/mail. */
final class Mailer
{
    /** What the mail server said when the last message failed; shown only to administrators who send a test. */
    public static string $error = '';
    /** True when the last message failed before any address was named: the server is away or refuses the sign-in, so nobody can be reached. */
    public static bool $down = false;
    /** True when the server put the last message off (a 4xx answer or a sending limit), so the same address may work later. */
    public static bool $later = false;

    public static function configured(): bool
    {
        return (Settings::get('email')['smtp_host'] ?? '') !== '';
    }

    /**
     * @param array{template?:?string,flow_id?:?int,subject?:string} $about noted in the email log
     * @param list<array{name:string,type:string,data:string}> $files attachments
     */
    public static function deliver(string $to, string $subject, string $html, string $text, ?string $replyTo = null, array $headers = [], array $about = [], array $files = []): bool
    {
        $ok = self::send($to, $subject, $html, $text, $replyTo, $headers, $files);
        DB::insert('email_log', ['to_email' => mb_substr($to, 0, 190), 'subject' => mb_substr($about['subject'] ?? $subject, 0, 255), 'template' => $about['template'] ?? null, 'flow_id' => $about['flow_id'] ?? null, 'status' => $ok ? 'sent' : (self::configured() ? 'failed' : 'stored'), 'error' => $ok || !self::configured() ? null : mb_substr(self::$error, 0, 255)]);
        return $ok;
    }

    private static function send(string $to, string $subject, string $html, string $text, ?string $replyTo, array $headers, array $files): bool
    {
        $cfg = Settings::get('email');
        $clean = static fn(string $v): string => trim(str_replace(["\r", "\n"], ' ', $v));
        $from = $cfg['from_email'] ?: 'no-reply@localhost';
        $lines = [
            'Date: ' . date(DATE_RFC2822),
            'From: ' . self::encode($clean($cfg['from_name'] ?: 'Manoj Jwala')) . " <{$clean($from)}>",
            'To: <' . $clean($to) . '>',
            'Subject: ' . self::encode($clean($subject)),
            'Message-ID: <' . bin2hex(random_bytes(12)) . '@' . (substr(strrchr($from, '@') ?: '@localhost', 1)) . '>',
            'MIME-Version: 1.0',
        ];
        $edge = 'mj' . bin2hex(random_bytes(10)); $outer = 'mx' . bin2hex(random_bytes(10)); $words = "Content-Type: multipart/alternative; boundary=\"$edge\"";
        $lines[] = $files ? "Content-Type: multipart/mixed; boundary=\"$outer\"" : $words;
        if ($replyTo && filter_var($replyTo, FILTER_VALIDATE_EMAIL)) $lines[] = "Reply-To: <$replyTo>";
        foreach ($headers as $name => $value) $lines[] = "$name: " . $clean($value);
        $message = implode("\r\n", $lines) . "\r\n\r\n" . ($files ? "--$outer\r\n$words\r\n\r\n" : '');
        foreach (['text/plain' => $text, 'text/html' => $html] as $type => $part) $message .= "--$edge\r\nContent-Type: $type; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($part));
        $message .= "--$edge--";
        foreach ($files as $f) { $name = preg_replace('/[^\w.-]+/', '-', $f['name']); $message .= "\r\n--$outer\r\nContent-Type: {$f['type']}; name=\"$name\"\r\nContent-Transfer-Encoding: base64\r\nContent-Disposition: attachment; filename=\"$name\"\r\n\r\n" . rtrim(chunk_split(base64_encode($f['data']))); }
        if ($files) $message .= "\r\n--$outer--";
        if (!self::configured()) {
            file_put_contents(API_ROOT . '/storage/mail/' . date('Ymd-His-') . bin2hex(random_bytes(3)) . '.eml', $message);
            return false;
        }
        self::$error = ''; self::$down = true; self::$later = false;
        try {
            self::smtp($cfg, $from, $to, $message);
            return true;
        } catch (\Throwable $e) {
            self::$error = $e->getMessage();
            self::$later = self::$down || (bool) preg_match('/^SMTP said: (4\d\d|5\d\d.*(limit|quota|rate|too many|5\.4\.5))/is', self::$error);
            error_log('Mail failed: ' . self::$error);
            return false;
        }
    }

    private static function encode(string $text): string
    {
        return preg_match('/[^\x20-\x7E]/', $text) ? mb_encode_mimeheader($text, 'UTF-8', 'B', "\r\n") : $text;
    }

    private static function smtp(array $cfg, string $from, string $to, string $message): void
    {
        $implicit = $cfg['smtp_security'] === 'ssl';
        $socket = @stream_socket_client(($implicit ? 'ssl://' : 'tcp://') . $cfg['smtp_host'] . ':' . ((int) $cfg['smtp_port'] ?: 587), $code, $error, 10);
        if (!$socket) throw new \RuntimeException("SMTP connection failed: $error");
        stream_set_timeout($socket, 15);
        $talk = static function (?string $command, int $expect) use ($socket): string {
            if ($command !== null) fwrite($socket, $command . "\r\n");
            $reply = '';
            do { $line = (string) fgets($socket, 1024); $reply .= $line; } while (isset($line[3]) && $line[3] === '-');
            if ((int) substr($reply, 0, 3) !== $expect) throw new \RuntimeException('SMTP said: ' . trim($reply));
            return $reply;
        };
        $host = gethostname() ?: 'localhost';
        $talk(null, 220);
        $talk("EHLO $host", 250);
        if ($cfg['smtp_security'] === 'tls') {
            $talk('STARTTLS', 220);
            if (!stream_socket_enable_crypto($socket, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) throw new \RuntimeException('TLS negotiation failed');
            $talk("EHLO $host", 250);
        }
        if ($cfg['smtp_user'] !== '') {
            $talk('AUTH LOGIN', 334);
            $talk(base64_encode($cfg['smtp_user']), 334);
            $talk(base64_encode($cfg['smtp_pass']), 235);
        }
        $talk("MAIL FROM:<$from>", 250);
        self::$down = false;
        $talk("RCPT TO:<$to>", 250);
        $talk('DATA', 354);
        $talk(preg_replace('/^\./m', '..', $message) . "\r\n.", 250);
        fwrite($socket, "QUIT\r\n");
        fclose($socket);
    }
}
