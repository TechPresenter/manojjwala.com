<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\Audit;
use App\Core\DB;
use App\Core\Env;
use App\Core\HttpClient;
use App\Core\HttpError;
use App\Core\Phone;
use App\Core\Settings;

/** Razorpay and Cashfree, for book orders and donations. Money state changes only in settle(), once per payment. */
final class Payments
{
    public static function gateways(): array
    {
        $cfg = Settings::get('payments');
        $out = [];
        if ($cfg['razorpay_enabled'] && $cfg['razorpay_key_id'] && $cfg['razorpay_key_secret']) $out[] = 'razorpay';
        if ($cfg['cashfree_enabled'] && $cfg['cashfree_app_id'] && $cfg['cashfree_secret']) $out[] = 'cashfree';
        return $out;
    }

    /** Asks Cashfree for an order that does not exist: only right keys get the answer "not found". */
    public static function checkCashfree(): string
    {
        $cfg = Settings::get('payments');
        if (!$cfg['cashfree_app_id'] || !$cfg['cashfree_secret']) throw new HttpError(422, 'Enter the Cashfree app ID and secret key first, and save.');
        $res = self::cashfree('GET', '/orders/connection-check');
        if (in_array($res['status'], [200, 404], true)) return $cfg['cashfree_mode'];
        if (in_array($res['status'], [401, 403], true)) throw new HttpError(422, 'Cashfree does not accept these keys. Check that app ID and secret key belong together and fit the chosen mode.');
        throw new HttpError(502, 'Cashfree did not answer as expected. Please try again in a few minutes.');
    }

    private static function cashfree(string $method, string $path, ?array $body = null): array
    {
        $cfg = Settings::get('payments');
        $base = Env::get('CASHFREE_BASE') ?: ($cfg['cashfree_mode'] === 'production' ? 'https://api.cashfree.com/pg' : 'https://sandbox.cashfree.com/pg');
        return HttpClient::json($method, $base . $path, $body, ['x-client-id: ' . $cfg['cashfree_app_id'], 'x-client-secret: ' . $cfg['cashfree_secret'], 'x-api-version: 2023-08-01']);
    }

    private static function razorpay(string $method, string $path, ?array $body = null): array
    {
        $cfg = Settings::get('payments');
        return HttpClient::json($method, Env::get('RAZORPAY_BASE', 'https://api.razorpay.com/v1') . $path, $body, [], $cfg['razorpay_key_id'] . ':' . $cfg['razorpay_key_secret']);
    }

    /** Opens a payment at the gateway and returns what the browser needs to show the checkout. */
    public static function start(string $purpose, array $ref, float $amount, string $gateway): array
    {
        if (!in_array($gateway, self::gateways(), true)) throw new HttpError(422, 'This payment method is not available right now.');
        $cfg = Settings::get('payments');
        if ($gateway === 'razorpay') {
            $res = self::razorpay('POST', '/orders', ['amount' => (int) round($amount * 100), 'currency' => 'INR', 'receipt' => $ref['number'], 'payment_capture' => 1, 'notes' => ['purpose' => $purpose, 'number' => $ref['number']]]);
            $gatewayId = $res['body']['id'] ?? null;
            $client = ['key' => $cfg['razorpay_key_id'], 'order_id' => $gatewayId, 'amount' => (int) round($amount * 100), 'currency' => 'INR'];
        } else {
            $gatewayId = $ref['number'] . '-' . bin2hex(random_bytes(3));
            // Cashfree wants ten digits from India, and the dial code for everybody else. A number it cannot take must not stop the payment.
            $open = static fn(string $phone) => self::cashfree('POST', '/orders', ['order_id' => $gatewayId, 'order_amount' => round($amount, 2), 'order_currency' => 'INR', 'customer_details' => ['customer_id' => 'c' . substr(hash('sha256', $ref['email']), 0, 20), 'customer_name' => $ref['name'], 'customer_email' => $ref['email'], 'customer_phone' => $phone], 'order_meta' => ['return_url' => rtrim(Env::get('WEB_URL', ''), '/') . ($purpose === 'order' ? '/order/' : '/donate/thank-you/') . $ref['number'] . '?token=' . $ref['access_token'] . '&cf=' . $gatewayId], 'order_note' => $ref['number']]);
            $res = $open(Phone::indian($ref['phone']) ?? Phone::normal($ref['phone']) ?? '9999999999');
            if ($res['status'] >= 400 && $res['status'] < 500 && str_contains($res['raw'], 'phone')) $res = $open('9999999999');
            $client = ['mode' => $cfg['cashfree_mode'], 'payment_session_id' => $res['body']['payment_session_id'] ?? null, 'order_id' => $gatewayId];
            if (empty($client['payment_session_id'])) $gatewayId = null;
        }
        if (!$gatewayId) {
            error_log("Gateway $gateway refused {$ref['number']}: HTTP {$res['status']} " . mb_substr($res['raw'], 0, 500));
            throw new HttpError(502, 'The payment service did not respond. Nothing was charged. Please try again or choose another method.');
        }
        DB::insert('payments', ['purpose' => $purpose, 'ref_id' => $ref['id'], 'gateway' => $gateway, 'gateway_order_id' => $gatewayId, 'amount' => $amount]);
        return ['gateway' => $gateway, 'number' => $ref['number'], 'name' => $ref['name'], 'email' => $ref['email'], 'phone' => Phone::normal($ref['phone'])] + $client;
    }

    /** Called by the browser after checkout. The result is checked with the gateway's own signature or API. */
    public static function verify(array $input): array
    {
        $gateway = $input['gateway'] ?? '';
        $cfg = Settings::get('payments');
        $orderId = (string) ($input['gateway_order_id'] ?? '');
        $payment = DB::one('SELECT * FROM payments WHERE gateway=? AND gateway_order_id=?', [$gateway, $orderId]) ?? throw new HttpError(404, 'Payment not found.');
        if ($gateway === 'razorpay') {
            $paymentId = (string) ($input['payment_id'] ?? '');
            $expected = hash_hmac('sha256', "$orderId|$paymentId", (string) $cfg['razorpay_key_secret']);
            if ($paymentId === '' || !hash_equals($expected, (string) ($input['signature'] ?? ''))) throw new HttpError(400, 'The payment could not be verified. If money was deducted, it will be matched automatically.');
        } else {
            $res = self::cashfree('GET', '/orders/' . rawurlencode($orderId));
            if (($res['body']['order_status'] ?? '') !== 'PAID' || abs((float) ($res['body']['order_amount'] ?? 0) - (float) $payment['amount']) > 0.01) return ['status' => strtolower($res['body']['order_status'] ?? 'pending')];
            $paymentId = (string) ($res['body']['cf_order_id'] ?? '');
        }
        self::settle((int) $payment['id'], $paymentId, 'verified in browser');
        return ['status' => 'paid'];
    }

    public static function razorpayWebhook(string $raw, string $signature): void
    {
        $secret = (string) Settings::get('payments')['razorpay_webhook_secret'];
        if ($secret === '' || !hash_equals(hash_hmac('sha256', $raw, $secret), $signature)) throw new HttpError(400, 'Bad signature.');
        $event = json_decode($raw, true) ?: [];
        $entity = $event['payload']['payment']['entity'] ?? [];
        $payment = DB::one("SELECT * FROM payments WHERE gateway='razorpay' AND gateway_order_id=?", [$entity['order_id'] ?? '']);
        if (!$payment) return;
        if (in_array($event['event'] ?? '', ['payment.captured', 'order.paid'], true)) {
            if ((int) ($entity['amount'] ?? 0) !== (int) round($payment['amount'] * 100)) { error_log("Razorpay amount mismatch on {$payment['gateway_order_id']}"); return; }
            self::settle((int) $payment['id'], (string) $entity['id'], 'webhook');
        } elseif (($event['event'] ?? '') === 'payment.failed') self::failed($payment, (string) ($entity['error_description'] ?? 'Payment failed'));
    }

    public static function cashfreeWebhook(string $raw, string $signature, string $timestamp): void
    {
        $secret = (string) Settings::get('payments')['cashfree_secret'];
        $expected = base64_encode(hash_hmac('sha256', $timestamp . $raw, $secret, true));
        $seconds = (int) (strlen($timestamp) > 11 ? (int) $timestamp / 1000 : (int) $timestamp);
        if ($secret === '' || !hash_equals($expected, $signature) || abs(time() - $seconds) > 900) throw new HttpError(400, 'Bad signature.');
        $data = (json_decode($raw, true) ?: [])['data'] ?? [];
        $payment = DB::one("SELECT * FROM payments WHERE gateway='cashfree' AND gateway_order_id=?", [$data['order']['order_id'] ?? '']);
        if (!$payment) return;
        if (($data['payment']['payment_status'] ?? '') === 'SUCCESS') {
            if (abs((float) $data['order']['order_amount'] - (float) $payment['amount']) > 0.01) { error_log("Cashfree amount mismatch on {$payment['gateway_order_id']}"); return; }
            self::settle((int) $payment['id'], (string) $data['payment']['cf_payment_id'], 'webhook');
        } elseif (($data['payment']['payment_status'] ?? '') === 'FAILED') self::failed($payment, 'Payment failed at the bank');
    }

    private static function failed(array $payment, string $why): void
    {
        if ($payment['status'] !== 'created') return;
        DB::update('payments', ['status' => 'failed'], $payment['id']);
        if ($payment['purpose'] === 'order') Shop::event((int) $payment['ref_id'], 'payment', "Payment attempt failed: $why", false);
    }

    private static function settle(int $paymentId, string $gatewayPaymentId, string $via): void
    {
        $fresh = DB::tx(static function () use ($paymentId, $gatewayPaymentId, $via): ?array {
            $payment = DB::one('SELECT * FROM payments WHERE id=? FOR UPDATE', [$paymentId]);
            if (!$payment || in_array($payment['status'], ['paid', 'refunded'], true)) return null;
            DB::update('payments', ['status' => 'paid', 'gateway_payment_id' => $gatewayPaymentId, 'payload' => json_encode(['via' => $via])], $paymentId);
            if ($payment['purpose'] === 'order') {
                $id = (int) $payment['ref_id'];
                $order = DB::one('SELECT number,status,payment_status FROM orders WHERE id=? FOR UPDATE', [$id]);
                $payment['number'] = $order['number'] ?? '';
                if (in_array($order['payment_status'] ?? '', ['paid', 'refunded'], true)) {
                    Shop::event($id, 'payment', "Paid a second time: {$payment['gateway']} $gatewayPaymentId, ₹{$payment['amount']}. Send it back under Payment.", false);
                    // Marked, so that this one can be sent back while the order stays paid.
                    DB::update('payments', ['payload' => json_encode(['via' => $via, 'extra' => true])], $paymentId);
                    $payment['trouble'] = 'twice';
                } else {
                    Shop::markPaid($id, ucfirst($payment['gateway']) . " payment $gatewayPaymentId received");
                    if (($order['status'] ?? '') === 'cancelled' && !Shop::reopenPaid($id)) $payment['trouble'] = 'late';
                }
            }
            // Marked by hand meanwhile: the receipt that went out stays as it is.
            elseif (!DB::run("UPDATE donations SET status='received', reference=?, received_at=NOW() WHERE id=? AND status NOT IN ('received','refunded')", [$gatewayPaymentId, $payment['ref_id']])->rowCount()) {
                $payment['known'] = DB::val('SELECT status FROM donations WHERE id=?', [$payment['ref_id']]);
                $payment['number'] = DB::val('SELECT number FROM donations WHERE id=?', [$payment['ref_id']]);
            }
            return $payment;
        });
        if (!$fresh) return;
        Audit::log('payment.received', $fresh['purpose'], $fresh['ref_id'], ucfirst($fresh['gateway']) . ' ₹' . $fresh['amount'], null, ['id' => null, 'name' => 'Payment gateway']);
        if (isset($fresh['known'])) {
            if ($fresh['known'] === 'refunded') Emails::note('donation', 'A returned contribution was paid', 'This contribution had already been marked as refunded when the payment came. Send the money back in the gateway dashboard, or mark it as received.', [['Contribution', $fresh['number']], ['Amount', '₹' . $fresh['amount']]], '/admin/donations');
            return;
        }
        if (isset($fresh['trouble'])) Emails::note('order_paid', $fresh['trouble'] === 'twice' ? 'An order was paid twice' : 'A cancelled order was paid', $fresh['trouble'] === 'twice' ? 'The second payment has to go back to the buyer. Open the order and press “Send back the second payment”. The order itself stays paid.' : 'The order had been cancelled before the money came, and it could not be reopened by itself. Reopen it by hand or send the money back.', [['Order', $fresh['number']], ['Amount', '₹' . $fresh['amount']]], "/admin/orders/{$fresh['ref_id']}");
        if (($fresh['trouble'] ?? '') === 'twice') return;
        $fresh['purpose'] === 'order' ? Shop::notify((int) $fresh['ref_id'], isset($fresh['trouble']) ? 'late' : 'paid') : Donations::notify((int) $fresh['ref_id']);
    }

    /** Sends back every payment of an order or a donation. Returns null when none of them came through a gateway. */
    public static function refund(string $purpose, int $refId): ?string
    {
        $done = [];
        foreach (DB::all("SELECT * FROM payments WHERE purpose=? AND ref_id=? AND status='paid' ORDER BY id DESC", [$purpose, $refId]) as $payment) {
            try {
                $done[] = [self::sendBack($payment), (float) $payment['amount']];
            } catch (HttpError $e) {
                throw new HttpError(502, $e->getMessage() . ($done ? ' ₹' . array_sum(array_column($done, 1)) . ' was already sent back; press refund again for the rest.' : ' Nothing was changed here.'));
            }
        }
        return $done ? implode(', ', array_column($done, 0)) : null;
    }
    /** Sends one payment back through its gateway and returns the gateway's reference. */
    public static function sendBack(array $payment): string
    {
        $res = $payment['gateway'] === 'razorpay'
            ? self::razorpay('POST', '/payments/' . rawurlencode($payment['gateway_payment_id']) . '/refund', ['amount' => (int) round($payment['amount'] * 100)])
            : self::cashfree('POST', '/orders/' . rawurlencode($payment['gateway_order_id']) . '/refunds', ['refund_amount' => (float) $payment['amount'], 'refund_id' => 'rf' . $payment['id'] . bin2hex(random_bytes(3))]);
        if ($res['status'] < 200 || $res['status'] >= 300) throw new HttpError(502, 'The gateway did not accept the refund: ' . ($res['body']['error']['description'] ?? $res['body']['message'] ?? 'no details given') . '.');
        DB::update('payments', ['status' => 'refunded'], $payment['id']);
        return (string) ($res['body']['id'] ?? $res['body']['cf_refund_id'] ?? 'refund');
    }
}
