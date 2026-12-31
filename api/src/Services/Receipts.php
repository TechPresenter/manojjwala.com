<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\Env;
use App\Core\HttpClient;
use App\Core\HttpError;
use App\Core\Phone;
use App\Core\Settings;

/** The PDF receipt for a contribution. The website draws it (Hindi letters need shaping); everything it says comes from here. */
final class Receipts
{
    public static function ready(array $d): bool
    {
        return $d['status'] === 'received' && !empty(Settings::get('receipt')['on']);
    }

    /** Where the donor downloads it; empty when there is none. */
    public static function link(array $d): string
    {
        return self::ready($d) ? "/api/v1/public/donations/{$d['number']}/receipt?token={$d['access_token']}" : '';
    }

    public static function name(array $d): string
    {
        return "receipt-{$d['number']}.pdf";
    }

    /** For an email. When the PDF cannot be made the email still goes out; its button leads to the download. */
    public static function files(array $d): array
    {
        $pdf = self::ready($d) ? self::pdf($d) : null;
        return $pdf === null ? [] : [['name' => self::name($d), 'type' => 'application/pdf', 'data' => $pdf]];
    }

    public static function pdf(array $d, ?array $cfg = null, bool $sample = false): ?string
    {
        $cfg ??= Settings::get('receipt'); $site = Settings::get('site'); $contact = Settings::get('contact'); $theme = Settings::get('theme');
        $url = Env::get('WEB_INTERNAL_URL'); $secret = Env::get('REVALIDATE_SECRET');
        if (!$url || !$secret) return null;
        $method = array_column(Donations::methods(), 'label', 'id')[$d['method']] ?? ['razorpay' => 'Online (Razorpay)', 'cashfree' => 'Online (Cashfree)', 'upi' => 'UPI', 'bank' => 'Bank transfer'][$d['method']] ?? ucfirst((string) $d['method']);
        $method = ['upi' => 'UPI', 'pledge' => 'Received by hand or transfer'][$d['method']] ?? $method;
        $rows = array_values(array_filter([['Received from', $d['name']], ['Email', $d['email']], ['Mobile', $d['phone'] ? Phone::show($d['phone']) : ''], ['For', (string) $d['purpose']], ['Paid by', $method], ['Transaction reference', (string) $d['reference']], ['Received on', date('j F Y', strtotime($d['received_at'] ?? $d['created_at']))]], static fn($r) => trim((string) $r[1]) !== ''));
        $answer = HttpClient::json('POST', rtrim($url, '/') . '/internal/receipt', [
            'sample' => $sample, 'title' => $cfg['title'] ?: 'Contribution receipt', 'number' => $d['number'], 'date' => date('j F Y', strtotime($d['received_at'] ?? $d['created_at'])),
            'amount' => '₹' . self::money((float) $d['amount']), 'words' => self::words((float) $d['amount']), 'name' => $d['name'], 'rows' => $rows,
            'text' => $cfg['text'], 'extra' => $cfg['extra'], 'foot' => $cfg['foot'], 'sign' => self::picture((string) $cfg['sign'], 500), 'sign_name' => $cfg['sign_name'],
            'from' => $cfg['from'] ?: $site['name'], 'address' => $contact['address'], 'contact' => array_values(array_filter([$contact['email'], $contact['phone'] ? Phone::show($contact['phone']) : '', preg_replace('#^https?://#', '', rtrim((string) Env::get('WEB_URL', ''), '/'))])),
            'logo' => self::picture((string) ($theme['logo_dark'] ?? ''), 700), 'site' => $site['name'], 'colors' => array_intersect_key($theme['colors'], array_flip(['navy', 'navy_deep', 'flame', 'gold', 'cream', 'ink', 'muted'])),
        ], ["X-Revalidate-Secret: $secret"], null, 12);
        if ($answer['status'] === 200 && str_starts_with($answer['raw'], '%PDF-')) return $answer['raw'];
        error_log("Receipt {$d['number']} could not be made: status {$answer['status']}");
        return null;
    }

    /** Sends the PDF to the browser and ends the request. */
    public static function download(array $d, ?array $cfg = null, bool $sample = false): never
    {
        $pdf = self::pdf($d, $cfg, $sample) ?? throw new HttpError(503, 'The receipt could not be made just now. Please try again in a minute.');
        header('Content-Type: application/pdf'); header('Content-Length: ' . strlen($pdf)); header('Cache-Control: private, no-store'); header('X-Robots-Tag: noindex');
        header('Content-Disposition: attachment; filename="' . self::name($d) . '"');
        echo $pdf;
        exit;
    }

    /** An example with a made-up donor, for the settings page. */
    public static function sample(array $cfg): never
    {
        self::download(['number' => 'DN' . date('ym') . '0001', 'name' => 'Asha Verma', 'email' => 'asha@example.com', 'phone' => '+919000000000', 'amount' => 1100, 'purpose' => trim(explode(',', (string) Settings::get('donate')['purposes'])[0]), 'method' => 'upi', 'reference' => '412345678901', 'received_at' => date('Y-m-d H:i:s'), 'created_at' => date('Y-m-d H:i:s'), 'status' => 'received'], $cfg, true);
    }

    /** 1234567.5 as 12,34,567.50 */
    public static function money(float $n): string
    {
        [$whole, $part] = explode('.', number_format($n, 2, '.', ''));
        return (strlen($whole) > 3 ? preg_replace('/\B(?=(\d{2})+$)/', ',', substr($whole, 0, -3)) . ',' . substr($whole, -3) : $whole) . ".$part";
    }

    /** 1100 as “Rupees one thousand one hundred only” */
    public static function words(float $n): string
    {
        $small = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
        $tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
        $say = static function (int $x) use (&$say, $small, $tens): string {
            foreach ([10000000 => 'crore', 100000 => 'lakh', 1000 => 'thousand', 100 => 'hundred'] as $size => $word) if ($x >= $size) return trim($say(intdiv($x, $size)) . " $word " . $say($x % $size));
            return $x < 20 ? $small[$x] : trim($tens[intdiv($x, 10)] . ($x % 10 ? '-' . $small[$x % 10] : ''));
        };
        $paise = (int) round($n * 100); $rupees = intdiv($paise, 100); $paise %= 100;
        return 'Rupees ' . ($rupees ? $say($rupees) : 'zero') . ($paise ? ' and ' . $say($paise) . ' paise' : '') . ' only';
    }

    /** A picture from the media library as PNG, in base64; empty when it cannot be used. */
    private static function picture(string $url, int $width): string
    {
        $root = realpath(PUBLIC_ROOT . '/media'); $path = str_starts_with($url, '/media/') ? realpath(PUBLIC_ROOT . $url) : false;
        if (!$root || !$path || !str_starts_with($path, $root) || !($image = @imagecreatefromstring((string) file_get_contents($path)))) return '';
        if (imagesx($image) > $width) { imagealphablending($image, false); $image = imagescale($image, $width, -1, IMG_BICUBIC) ?: $image; }
        imagepalettetotruecolor($image); imagealphablending($image, false); imagesavealpha($image, true);
        ob_start(); imagepng($image, null, 6);
        return base64_encode((string) ob_get_clean());
    }
}
