<?php
/**
 * The four pages a payment provider asks for. They describe what this website really does.
 * The time limits (3, 7 and 5 to 10 days) are proposals: the owner confirms them before taking money.
 */
declare(strict_types=1);

$updated = '<p><em>Last updated: 31 December 2026</em></p>';

return [
    ['title' => 'Privacy policy', 'slug' => 'privacy', 'kicker' => 'निजता नीति', 'html' => <<<HTML
<h2>What we store</h2>
<p>When you order a book, contribute, send a form, write a review or subscribe, we store what you enter: your name, email, phone number, address and message. We use it to deliver, to reply and to keep accounts. A review appears on the website with the name you give; your email address is never shown.</p>
<p>With an order, a contribution or a message we also store the network address it came from, to stop misuse.</p>
<h2>Payments</h2>
<p>Online payments are handled by our payment provider, Cashfree Payments. You enter your card, UPI or bank details with them, and those details never reach this website. We receive only the result, the amount and a reference number.</p>
<h2>Who receives your details</h2>
<ul><li>The courier receives the name, address and phone number for your parcel.</li><li>The payment provider receives your name, email, phone number and the amount.</li><li>Our email service delivers the messages we send you.</li></ul>
<p>We do not sell personal data. We hand over details to an authority only where the law requires it.</p>
<h2>Visitor statistics</h2>
<p>The page views we count carry no name and no network address. Google Analytics, Microsoft Clarity and recordings of how a page is used start only if you accept them, and only where this website asks you. You can <a href="/privacy#privacy-choice">change that choice</a> at any time.</p>
<h2>Videos, podcasts and maps</h2>
<p>These are shown by YouTube, Vimeo, Spotify or Google. When one of them loads, that service sees your network address.</p>
<h2>Kept in your browser</h2>
<p>Your cart, your saved books and your answer to the question above are kept in your own browser. Clearing the browser data removes them.</p>
<h2>How long we keep it</h2>
<p>Orders and contributions are kept for as long as the law on accounts requires. Your newsletter address is kept until you unsubscribe. Messages are kept until they are dealt with and no longer needed.</p>
<h2>Your choices</h2>
<p>Every newsletter has an unsubscribe link. To see, correct or delete your data, or to complain about how it is used, <a href="/contact">write to us</a>.</p>
$updated
HTML],
    ['title' => 'Terms & conditions', 'slug' => 'terms', 'kicker' => 'नियम एवं शर्तें', 'html' => <<<HTML
<h2>Who we are</h2>
<p>This website is run by Manoj Jwala (M. K. Pandey), journalist and author. The postal address, phone number and email are on the <a href="/contact">contact page</a>. By using the website, ordering or contributing you accept these terms.</p>
<h2>Orders and prices</h2>
<ul><li>Prices are in Indian rupees. The full amount, with any delivery charge, is shown before you pay.</li><li>Your order is accepted when we confirm it or send it.</li><li>If a book is out of stock or its price was shown wrongly by mistake, we tell you and return whatever you have paid.</li><li>Please give a correct address and phone number. We use them for delivery.</li></ul>
<h2>Payment</h2>
<p>Online payments are handled by Cashfree Payments. An online order that is not paid for within a few hours is cancelled by itself, and nothing is charged.</p>
<h2>Delivery, cancellation and refunds</h2>
<p>These are explained on the pages <a href="/shipping">Shipping &amp; delivery</a> and <a href="/refunds">Refunds &amp; cancellation</a>, which are part of these terms.</p>
<h2>eBooks</h2>
<p>An eBook is for your own reading. Please do not share, copy, print for others or sell the file.</p>
<h2>Contributions</h2>
<p>A contribution is voluntary. It supports writing, publishing and public programmes, and gives no right to goods or services in return.</p>
<h2>Writing and pictures</h2>
<p>The articles, books and pictures on this website belong to Manoj Jwala or to the people and publications named with them. You may quote a short passage with the author’s name and a link. For anything longer, <a href="/contact">ask first</a>.</p>
<h2>Reviews and messages</h2>
<p>We read reviews before they appear and leave out anything abusive, unlawful, misleading or written as advertising.</p>
<h2>Other websites</h2>
<p>Links to other websites are given for convenience. We are not responsible for what is on them.</p>
<h2>Law</h2>
<p>These terms follow the laws of India. If something goes wrong, please write to us first, so that we can put it right.</p>
$updated
HTML],
    ['title' => 'Refunds & cancellation', 'slug' => 'refunds', 'kicker' => 'रद्दीकरण एवं धन-वापसी', 'html' => <<<HTML
<h2>Cancelling an order</h2>
<p>You can cancel an order at any time before it is sent. <a href="/contact">Write to us</a> with your order number. If you have already paid, the full amount is returned. Once a parcel is with the courier, the order can no longer be cancelled.</p>
<h2>Damaged, wrong or missing books</h2>
<p>Tell us within 7 days of delivery, with your order number and a photo. We send the right copy at no cost to you. If we no longer have the book, we return your money.</p>
<h2>Other returns</h2>
<p>Books that arrived in good condition are not taken back. If you are unsure about a book, ask us before you order.</p>
<h2>eBooks</h2>
<p>An eBook cannot be returned after it has been downloaded. If the file does not open, write to us and we send a working one or return your money.</p>
<h2>Paid twice, or paid for a cancelled order</h2>
<p>If money was taken twice, or arrived after an order was cancelled, the extra amount is returned in full.</p>
<h2>Contributions</h2>
<p>Contributions are voluntary and are normally not returned. If you gave a wrong amount or gave twice by mistake, write to us within 7 days and we return it.</p>
<h2>How the money comes back</h2>
<p>We start a refund within 3 working days of agreeing to it. It goes back to the card, UPI or bank account you paid from, and usually arrives within 5 to 10 working days, depending on your bank.</p>
$updated
HTML],
    ['title' => 'Shipping & delivery', 'slug' => 'shipping', 'kicker' => 'वितरण', 'html' => <<<HTML
<h2>Where we send</h2>
<p>Printed books are sent to addresses in India. To order from another country, <a href="/contact">write to us</a> first.</p>
<h2>What it costs</h2>
<p>The delivery charge for your address is shown at checkout before you pay.</p>
<h2>How long it takes</h2>
<p>We send an order within 3 working days of the payment being confirmed. A parcel then usually arrives within 5 to 10 working days. Remote places can take longer.</p>
<h2>Following your parcel</h2>
<p>When the parcel is sent, its courier and tracking number appear on your order page. You can open that page at any time under <a href="/track-order">Track an order</a>, with your order number and the email or mobile number you ordered with.</p>
<h2>If it does not arrive</h2>
<p>Write to us with your order number. We ask the courier, and if the parcel is lost we send another copy or return your money.</p>
<h2>eBooks</h2>
<p>Nothing is posted. The download link appears on your order page as soon as the payment is confirmed. The page also says how often and until when it works.</p>
$updated
HTML],
];
