<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\DB;

/**
 * Cuts the picture of an item to the three shapes Google asks for: 16:9, 4:3 and 1:1. They are made once, when somebody
 * first asks, and kept beside the pictures:
 *   /media/2026/12/name-1a2b3c_2048x1365.webp  ->  /media/share/2026/12/name-1a2b3c_2048x1365-0f9e8d7c-16x9.jpg
 * The middle part comes from the picture's date and the chosen place, so a changed picture gets a new address.
 * Nobody has to choose a place: the cut then goes where skin colour and fine detail are, which keeps faces whole.
 */
final class ShareImage
{
    public const KINDS = ['articles', 'news', 'events', 'books', 'activities', 'interviews', 'videos'];
    /** Google Discover: at least 1200 pixels wide and more than 300,000 pixels. */
    public const WIDTH = 1200, PIXELS = 300000;
    private const FOLDER = '/media/share';
    /** How much of the height a book cover takes. */
    private const COVER = .88;
    /** shape => [width, height, how often they fit at most] */
    private const SHAPES = ['wide' => [16, 9, 100], 'four' => [4, 3, 400], 'square' => [1, 1, 1200]];

    /** @return array{wide:array{url:string,width:int,height:int},four:array,square:array}|null null when the picture is too small to be cut without blowing it up */
    public static function cuts(array $item, string $resource): ?array
    {
        $from = in_array($resource, self::KINDS, true) ? self::source($item) : null;
        return $from === null ? null : self::make($from['url'], $item['seo']['share_focus'] ?? null, self::whole($resource, $from, self::size($from['url'])));
    }

    /** A book is known by its whole cover. Instead of cutting it, the cover is put on a wide background. A picture chosen for sharing is cut as usual. */
    public static function whole(string $resource, array $from, ?array $size): bool
    {
        return $resource === 'books' && $from['from'] !== 'og_image' && $size !== null && $size[1] > $size[0];
    }

    /** The picture that stands for an item, and where it was found. @return array{url:string,from:string}|null */
    public static function source(array $item): ?array
    {
        foreach (['og_image' => $item['seo']['og_image'] ?? null, 'cover' => $item['cover'] ?? null, 'clipping' => $item['clipping'] ?? null] as $from => $url) if (is_string($url) && $url !== '') return ['url' => $url, 'from' => $from];
        return null;
    }

    /** @return array{0:int,1:int}|null width and height of a picture of the media library */
    public static function size(string $url): ?array
    {
        $file = self::file($url); $info = $file === null ? false : @getimagesize($file);
        return $info ? [$info[0], $info[1]] : null;
    }

    /** Whether a 16:9 cut stays wide enough. */
    public static function fits(int $width, int $height, bool $whole = false): bool
    {
        return $whole ? $height / self::COVER >= self::WIDTH * 9 / 16 : min(intdiv($width, 16), intdiv($height, 9)) * 16 >= self::WIDTH;
    }

    /** The place an editor chose, in percent, or null for finding it here. "of" names the picture it was chosen for, so that it does not count for the next one. @return array{x:float,y:float}|null */
    public static function focus(mixed $chosen, string $url): ?array
    {
        if (is_array($chosen) && ($chosen['of'] ?? $url) !== $url) return null;
        $n = static fn(string $k) => max(0.0, min(100.0, round((float) $chosen[$k], 1)));
        return is_array($chosen) && is_numeric($chosen['x'] ?? null) && is_numeric($chosen['y'] ?? null) ? ['x' => $n('x'), 'y' => $n('y')] : null;
    }

    /** True when nothing has to be calculated any more for this item. */
    public static function made(string $url, mixed $focus, bool $whole = false): bool
    {
        $plan = self::plan($url, $focus, $whole);
        return $plan === null || self::there($plan['cuts']);
    }

    private static function file(string $url): ?string
    {
        return str_starts_with($url, '/media/') && !str_contains($url, '..') && !str_starts_with($url, self::FOLDER . '/') && is_file($file = PUBLIC_ROOT . $url) ? $file : null;
    }

    /** What to cut out and where to put it. */
    private static function plan(string $url, mixed $focus, bool $whole = false): ?array
    {
        $size = self::size($url);
        if ($size === null || !self::fits($size[0], $size[1], $whole) || $size[0] * $size[1] > 60_000_000) return null;
        [$w, $h] = $size; $file = PUBLIC_ROOT . $url; $at = $whole ? null : self::focus($focus, $url); $cuts = [];
        $base = self::FOLDER . substr($url, 6, strrpos($url, '.') - 6) . '-' . substr(md5(filemtime($file) . '|' . ($at ? "{$at['x']}|{$at['y']}" : ($whole ? 'cover' : 'found'))), 0, 8);
        foreach (self::SHAPES as $shape => [$a, $b, $most]) {
            $fit = $whole ? (int) floor($h / self::COVER / $b) : min(intdiv($w, $a), intdiv($h, $b)); $out = min($fit, $most);
            $cuts[$shape] = ['url' => "$base-{$a}x$b.jpg", 'width' => $out * $a, 'height' => $out * $b, 'part' => [$fit * $a, $fit * $b]];
        }
        return ['file' => $file, 'at' => $at, 'cuts' => $cuts, 'whole' => $whole];
    }

    private static function there(array $cuts): bool
    {
        foreach ($cuts as $c) if (!is_file(PUBLIC_ROOT . $c['url'])) return false;
        return true;
    }

    private static function make(string $url, mixed $focus, bool $whole): ?array
    {
        $plan = self::plan($url, $focus, $whole);
        if ($plan === null) return null;
        if (!self::there($plan['cuts'])) {
            // One at a time on this server: a picture of 2400 pixels takes a good deal of memory. The others wait and find it ready.
            $lock = "CONCAT('mj_share_',DATABASE())";
            if (!DB::val("SELECT GET_LOCK($lock,12)")) return null;
            try { if (!self::there($plan['cuts']) && !self::draw($plan)) return null; } finally { DB::val("SELECT RELEASE_LOCK($lock)"); }
            if (SeoStore::due('share:tidy', 86400)) self::tidy();
        }
        return array_map(static fn($c) => ['url' => $c['url'], 'width' => $c['width'], 'height' => $c['height']], $plan['cuts']);
    }

    private static function draw(array $plan): bool
    {
        ini_set('memory_limit', '1G');
        $image = @imagecreatefromstring((string) file_get_contents($plan['file']));
        if (!$image) return false;
        [$width, $height] = [imagesx($image), imagesy($image)]; $lines = $plan['at'] || $plan['whole'] ? null : self::lines($plan['file'], $image);
        foreach ($plan['cuts'] as $c) {
            [$w, $h] = $c['part']; $to = PUBLIC_ROOT . $c['url'];
            if (!is_dir($dir = dirname($to)) && !@mkdir($dir, 0775, true) && !is_dir($dir)) return false;
            $out = imagecreatetruecolor($c['width'], $c['height']);
            imagefill($out, 0, 0, imagecolorallocate($out, 255, 255, 255)); // JPEG has no transparency
            if ($plan['whole']) self::stand($out, $image);
            else {
                // The place counts like object-position in CSS: what was clicked stays at the same height of the cut.
                $x = (int) round(($width - $w) * ($plan['at']['x'] ?? self::find($lines[0], $w / $width, 50)) / 100); $y = (int) round(($height - $h) * ($plan['at']['y'] ?? self::find($lines[1], $h / $height, $height > $width ? 25 : 35)) / 100);
                imagecopyresampled($out, $image, 0, 0, $x, $y, $c['width'], $c['height'], $w, $h);
            }
            imageinterlace($out, true);
            // JPEG, because some apps that show a preview of a link do not read WebP. Finished first, then put in place.
            if (!imagejpeg($out, $part = $to . '.' . bin2hex(random_bytes(4)) . '.part', 84) || !rename($part, $to)) { @unlink($part); return false; }
        }
        return true;
    }

    /** The whole cover in the middle, on a soft, darkened copy of itself. */
    private static function stand(\GdImage $out, \GdImage $image): void
    {
        [$W, $H, $w, $h] = [imagesx($out), imagesy($out), imagesx($image), imagesy($image)];
        $low = imagecreatetruecolor(48, max(2, (int) round(48 * $H / $W))); [$a, $b] = [imagesx($low), imagesy($low)]; $part = min($h, (int) round($w * $b / $a));
        imagecopyresampled($low, $image, 0, 0, 0, intdiv($h - $part, 2), $a, $b, $w, $part);
        for ($i = 0; $i < 8; $i++) imagefilter($low, IMG_FILTER_GAUSSIAN_BLUR);
        $ch = (int) round($H * self::COVER); $cw = (int) round($ch * $w / $h); $x = intdiv($W - $cw, 2); $y = intdiv($H - $ch, 2);
        // Background and shadow are soft, so they are made small and then enlarged; that is ten times as fast.
        $mid = imagecreatetruecolor(400, (int) round(400 * $H / $W)); $z = 400 / $W; imagecopyresampled($mid, $low, 0, 0, 0, 0, 400, imagesy($mid), $a, $b);
        for ($i = 0; $i < 10; $i++) imagefilter($mid, IMG_FILTER_GAUSSIAN_BLUR);
        imagealphablending($mid, true); imagefilledrectangle($mid, 0, 0, 400, imagesy($mid), imagecolorallocatealpha($mid, 8, 22, 44, 62)); $dark = imagecolorallocatealpha($mid, 0, 0, 0, 112);
        for ($i = 7; $i > 0; $i--) imagefilledrectangle($mid, (int) round($x * $z) - $i, (int) round($y * $z) - $i + 2, (int) round(($x + $cw) * $z) + $i, (int) round(($y + $ch) * $z) + $i + 2, $dark);
        for ($i = 0; $i < 3; $i++) imagefilter($mid, IMG_FILTER_GAUSSIAN_BLUR);
        imagecopyresampled($out, $mid, 0, 0, 0, 0, $W, $H, 400, imagesy($mid));
        imagecopyresampled($out, $image, $x, $y, 0, 0, $cw, $ch, $w, $h);
    }

    /** How much every column and every row looks like people: skin colour together with fine detail, so that a wall in the same colour does not count. @return array{0:float[],1:float[]} */
    private static function lines(string $file, \GdImage $image): array
    {
        $small = substr($file, 0, -5) . '-400.webp'; // a copy MediaStore made
        if (str_ends_with($file, '.webp') && is_file($small)) $image = @imagecreatefromwebp($small) ?: $image;
        $w = 64; $h = max(8, (int) round($w * imagesy($image) / imagesx($image)));
        $tiny = imagecreatetruecolor($w, $h); imagecopyresampled($tiny, $image, 0, 0, 0, 0, $w, $h, imagesx($image), imagesy($image));
        $light = $skin = [];
        for ($y = 0; $y < $h; $y++) for ($x = 0; $x < $w; $x++) {
            $c = imagecolorat($tiny, $x, $y); [$r, $g, $b] = [$c >> 16 & 255, $c >> 8 & 255, $c & 255];
            $blue = 128 - .169 * $r - .331 * $g + .5 * $b; $red = 128 + .5 * $r - .419 * $g - .081 * $b;
            $light[$y][$x] = .3 * $r + .59 * $g + .11 * $b; $skin[$y][$x] = $blue > 85 && $blue < 127 && $red > 136 && $red < 170 && $r > 60 ? 1 : 0;
        }
        $columns = array_fill(0, $w, 0.0); $rows = array_fill(0, $h, 0.0);
        for ($y = 0; $y < $h; $y++) for ($x = 0; $x < $w; $x++) {
            $n = $sum = $squares = $near = 0;
            for ($j = max(0, $y - 2); $j <= min($h - 1, $y + 2); $j++) for ($i = max(0, $x - 2); $i <= min($w - 1, $x + 2); $i++) { $n++; $sum += $light[$j][$i]; $squares += $light[$j][$i] ** 2; $near += $skin[$j][$i]; }
            $much = $near / $n * max(0, sqrt(max(0, $squares / $n - ($sum / $n) ** 2)) - 8);
            $columns[$x] += $much; $rows[$y] += $much;
        }
        return [$columns, $rows];
    }

    /** The place, in percent, where a cut of this length keeps most of it, and not at its edge. The usual place wins when there is little to choose. */
    private static function find(array $line, float $part, float $usual): float
    {
        $n = count($line); $long = $n * $part; $free = $n - $long; $all = array_sum($line);
        if ($free < 1 || $all <= 0) return $usual;
        $best = -1.0; $place = $usual;
        for ($p = 0; $p <= 100; $p += 2) {
            $from = $free * $p / 100; $got = 0.0;
            foreach ($line as $i => $v) if (($in = $i + .5 - $from) > 0 && $in < $long) $got += $v * min(1, .55 + 3 * min($in, $long - $in) / $long);
            $got = $got / $all - abs($p - $usual) / 700;
            if ($got > $best) { $best = $got; $place = $p; }
        }
        return $place;
    }

    /** Removes the cuts of a picture that is deleted. */
    public static function forget(string $url): void
    {
        if (!preg_match('#^/media/[A-Za-z0-9/_.-]+\.[a-z0-9]+$#', $url) || str_contains($url, '..')) return;
        foreach (glob(PUBLIC_ROOT . self::FOLDER . substr($url, 6, strrpos($url, '.') - 6) . '-????????-*.jpg') ?: [] as $file) @unlink($file);
    }

    /** Once a day: cuts whose picture is gone, and those nobody has needed for a month. Apps and search engines may still know a younger address. */
    private static function tidy(): void
    {
        $root = PUBLIC_ROOT . self::FOLDER; $used = [];
        foreach (self::KINDS as $name) {
            $def = Resources::get($name);
            foreach (DB::all('SELECT seo,cover,' . (isset($def['fields']['clipping']) ? 'clipping' : 'NULL clipping') . ' FROM ' . DB::ident($def['table'])) as $row) {
                $from = self::source(['seo' => $seo = json_decode((string) $row['seo'], true) ?: []] + $row); $plan = $from ? self::plan($from['url'], $seo['share_focus'] ?? null, self::whole($name, $from, self::size($from['url']))) : null;
                foreach ($plan['cuts'] ?? [] as $c) $used[str_replace('\\', '/', PUBLIC_ROOT . $c['url'])] = true;
            }
        }
        $all = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($root, \FilesystemIterator::SKIP_DOTS | \FilesystemIterator::UNIX_PATHS));
        foreach ($all as $f) {
            $path = str_replace('\\', '/', $f->getPathname()); $source = preg_replace('/-[0-9a-f]{8}-\d+x\d+\.jpg$/', '', substr($path, strlen($root)));
            $gone = !glob(PUBLIC_ROOT . "/media$source.*");
            if ($gone || (!isset($used[str_replace('\\', '/', $path)]) && $f->getMTime() < time() - 30 * 86400)) @unlink($path);
        }
    }
}
