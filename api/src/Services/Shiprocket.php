<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\DB;
use App\Core\Env;
use App\Core\HttpClient;
use App\Core\HttpError;
use App\Core\Phone;
use App\Core\Settings;

final class Shiprocket
{
    public static function push(array $order): array
    {
        $cfg = Settings::get('shipping');
        if (!$cfg['shiprocket_enabled'] || !$cfg['shiprocket_email'] || !$cfg['shiprocket_password']) throw new HttpError(422, 'Add the Shiprocket details in Settings first.');
        $phone = Phone::indian($order['phone']) ?? throw new HttpError(422, 'Shiprocket needs a phone number from India, and this order has ' . (Phone::show($order['phone']) ?: 'none') . '. Send the parcel yourself and enter the tracking number here.');
        $base = Env::get('SHIPROCKET_BASE', 'https://apiv2.shiprocket.in/v1/external');
        $token = HttpClient::json('POST', "$base/auth/login", ['email' => $cfg['shiprocket_email'], 'password' => $cfg['shiprocket_password']])['body']['token'] ?? throw new HttpError(502, 'Shiprocket did not accept the sign-in details.');
        $a = $order['address'] ?? throw new HttpError(422, 'This order has no delivery address.');
        $print = array_values(array_filter($order['items'], static fn($i) => $i['format'] === 'print'));
        $weights = array_column(DB::all('SELECT DISTINCT b.id,b.weight_g FROM order_items i JOIN books b ON b.id=i.book_id WHERE i.order_id=?', [$order['id']]), 'weight_g', 'id');
        $grams = array_sum(array_map(static fn($i) => $i['qty'] * (int) (($weights[$i['book_id']] ?? 0) ?: $cfg['default_weight_g']), $print));
        $names = explode(' ', $order['name'], 2);
        $res = HttpClient::json('POST', "$base/orders/create/adhoc", [
            'order_id' => $order['number'], 'order_date' => substr($order['created_at'], 0, 16), 'pickup_location' => $cfg['shiprocket_pickup'],
            'billing_customer_name' => $names[0], 'billing_last_name' => $names[1] ?? '', 'billing_address' => $a['line1'], 'billing_address_2' => $a['line2'] ?? '', 'billing_city' => $a['city'], 'billing_pincode' => $a['pincode'], 'billing_state' => $a['state'], 'billing_country' => 'India', 'billing_email' => $order['email'], 'billing_phone' => $phone, 'shipping_is_billing' => true,
            'order_items' => array_map(static fn($i) => ['name' => $i['title'], 'sku' => 'BOOK-' . $i['book_id'], 'units' => $i['qty'], 'selling_price' => $i['unit_price']], $print),
            'payment_method' => $order['payment_status'] === 'paid' ? 'Prepaid' : 'COD', 'sub_total' => $order['subtotal'], 'total_discount' => $order['discount'], 'shipping_charges' => $order['shipping'],
            'length' => 24, 'breadth' => 16, 'height' => 4, 'weight' => max(0.1, $grams / 1000),
        ], ["Authorization: Bearer $token"]);
        if (empty($res['body']['shipment_id'])) throw new HttpError(502, 'Shiprocket: ' . ($res['body']['message'] ?? 'the shipment was not created.'));
        return ['shipment_id' => (string) $res['body']['shipment_id'], 'awb' => (string) ($res['body']['awb_code'] ?? '')];
    }
}
