<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\Crypto;
use App\Core\DB;
use App\Core\HttpError;
use App\Core\Phone;
use App\Core\Settings;

final class Donations
{
    public static function methods(): array
    {
        $cfg = Settings::get('donate');
        $out = array_map(static fn($g) => ['id' => $g, 'label' => $g === 'razorpay' ? 'UPI, card or net banking (Razorpay)' : 'UPI, card or net banking (Cashfree)'], Payments::gateways());
        if ($cfg['upi_id']) $out[] = ['id' => 'upi', 'label' => 'Scan and pay with UPI'];
        if ($cfg['bank_account'] && $cfg['bank_ifsc']) $out[] = ['id' => 'bank', 'label' => 'Bank transfer'];
        $out[] = ['id' => 'pledge', 'label' => 'Pledge now, we will contact you'];
        return $out;
    }

    public static function create(array $data): array
    {
        $cfg = Settings::get('donate');
        if (!$cfg['enabled']) throw new HttpError(422, 'Donations are closed at the moment.');
        $amount = round((float) $data['amount'], 2);
        if ($amount < (float) $cfg['min'] || $amount > (float) $cfg['max']) throw new HttpError(422, 'Please check the amount.', ['amount' => "Enter an amount between ₹{$cfg['min']} and ₹{$cfg['max']}."]);
        if (!in_array($data['method'], array_column(self::methods(), 'id'), true)) throw new HttpError(422, 'Choose how you want to give.', ['method' => 'Choose how you want to give.']);
        $row = ['number' => 'tmp-' . Crypto::token(8), 'access_token' => Crypto::token(20), 'amount' => $amount, 'status' => in_array($data['method'], ['upi', 'bank'], true) ? 'awaiting_verification' : 'pending'] + $data + Traffic::origin();
        $row['id'] = DB::insert('donations', $row);
        $row['number'] = 'DN' . date('ym') . str_pad((string) $row['id'], 4, '0', STR_PAD_LEFT);
        DB::update('donations', ['number' => $row['number']], $row['id']);
        Traffic::goal('donation', '/donate', $data['purpose'] ?? null, $amount);
        return $row;
    }

    public static function present(array $d): array
    {
        return ['number' => $d['number'], 'name' => $d['name'], 'amount' => (float) $d['amount'], 'purpose' => $d['purpose'], 'method' => $d['method'], 'reference' => $d['reference'], 'status' => $d['status'], 'created_at' => $d['created_at'], 'received_at' => $d['received_at'], 'receipt' => Receipts::link($d)];
    }

    /** What a donation looks like in an email. */
    public static function mail(array $d): array
    {
        $amount = '₹' . number_format((float) $d['amount'], 2); $method = array_column(self::methods(), 'label', 'id')[$d['method']] ?? ucfirst((string) $d['method']);
        return ['vars' => ['name' => $d['name'], 'number' => $d['number'], 'amount' => $amount, 'purpose' => (string) $d['purpose'], 'method' => $method, 'status' => str_replace('_', ' ', $d['status']), 'link' => "/donate/thank-you/{$d['number']}?token={$d['access_token']}", 'receipt' => Receipts::link($d)],
            'details' => [['Reference', $d['number']], ['Amount', $amount], ['Purpose', (string) $d['purpose']], ['Method', $method]]];
    }

    public static function notify(int $id): void
    {
        $d = DB::one('SELECT * FROM donations WHERE id=?', [$id]);
        if (!$d) return;
        $mail = self::mail($d);
        Emails::send($d['status'] === 'received' ? 'donation_receipt' : 'donation_thanks', $d['email'], $mail, ['files' => static fn() => Receipts::files($d)]);
        $mail['vars']['link'] = '/admin/donations'; array_push($mail['details'], ['Name', $d['name']], ['Email', $d['email']], ['Phone', Phone::show($d['phone'])], ['Message', (string) $d['message']]);
        Emails::alert('donation', 'staff_donation', $mail, $d['email']);
        if ($d['status'] === 'received') Flows::start('donation_received', "donation:$id", $d['email'], $d['name']);
    }
}
