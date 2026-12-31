<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\Auth;
use App\Core\DB;
use App\Core\HttpError;
use App\Core\Settings;
use App\Core\Slug;

/**
 * Stores uploads. Images are re-encoded to WebP (which drops EXIF and anything hidden in the file) with
 * 400/800/1200/1600 px variants. The size is part of the name, so the site can build srcset without a lookup:
 *   /media/2026/12/name-1a2b3c_1600x1067.webp  ->  …_1600x1067-800.webp
 */
final class MediaStore
{
    public const WIDTHS = [400, 800, 1200, 1600];
    private const FILES = [
        'application/pdf' => ['pdf', 'document'], 'application/epub+zip' => ['epub', 'document'],
        'audio/mpeg' => ['mp3', 'audio'], 'audio/mp4' => ['m4a', 'audio'], 'audio/x-m4a' => ['m4a', 'audio'],
        'video/mp4' => ['mp4', 'video'], 'font/woff2' => ['woff2', 'document'],
    ];

    public static function store(string $tmp, string $originalName, array $meta = []): array
    {
        $size = filesize($tmp) ?: 0;
        if ($size === 0) throw new HttpError(422, "$originalName is empty.");
        $mime = (new \finfo(FILEINFO_MIME_TYPE))->file($tmp) ?: '';
        if ($mime === 'application/octet-stream' && file_get_contents($tmp, false, null, 0, 4) === 'wOF2') $mime = 'font/woff2';
        // Files the website makes itself (imports, icons) pass "trusted"; uploads follow the limits set under Security, Uploads.
        if (empty($meta['trusted'])) self::allow($originalName, $size, self::FILES[$mime][1] ?? 'image');
        $base = substr(Slug::make($meta['name'] ?? pathinfo($originalName, PATHINFO_FILENAME)), 0, 70) . '-' . bin2hex(random_bytes(3));
        $private = !empty($meta['private']);
        $dir = date('Y/m');
        $root = $private ? API_ROOT . '/storage/private' : PUBLIC_ROOT . '/media';
        if (!is_dir("$root/$dir")) mkdir("$root/$dir", 0775, true);
        $record = ['folder' => mb_substr($meta['folder'] ?? 'general', 0, 120), 'filename' => mb_substr($originalName, 0, 255), 'alt' => $meta['alt'] ?? null, 'caption' => $meta['caption'] ?? null, 'is_private' => (int) $private, 'created_by' => Auth::user()['id'] ?? null];
        if (!$private && in_array($mime, ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'], true)) {
            $record += self::storeImage($tmp, $mime, "$root/$dir", "/media/$dir", $base, !empty($meta['lossless']));
        } elseif (isset(self::FILES[$mime])) {
            [$ext, $kind] = self::FILES[$mime];
            if (!copy($tmp, "$root/$dir/$base.$ext")) throw new HttpError(500, 'The file could not be saved.');
            $record += ['url' => $private ? "private:$dir/$base.$ext" : "/media/$dir/$base.$ext", 'mime' => $mime, 'kind' => $kind, 'size' => $size];
        } else {
            throw new HttpError(422, "$originalName: this file type is not allowed. Use JPG, PNG, WebP, AVIF, PDF, EPUB, MP3, M4A, MP4 or WOFF2.");
        }
        $record['id'] = DB::insert('media', $record);
        return DB::one('SELECT * FROM media WHERE id=?', [$record['id']]);
    }

    private static function allow(string $name, int $size, string $kind): void
    {
        $cfg = Settings::get('uploads'); $switch = ['document' => 'documents', 'audio' => 'audio', 'video' => 'video'][$kind] ?? null; $max = (int) $cfg["{$kind}_mb"];
        if ($switch && !$cfg[$switch]) throw new HttpError(422, "$name: this kind of file is switched off under Security, Uploads.");
        if ($size > $max * 1048576) throw new HttpError(422, "$name: larger than $max MB, the limit set under Security, Uploads.");
    }

    private static function storeImage(string $tmp, string $mime, string $dir, string $urlDir, string $base, bool $lossless): array
    {
        $info = getimagesize($tmp);
        if ($info && $info[0] * $info[1] > 60_000_000) throw new HttpError(422, 'This image is larger than 60 megapixels. Please resize it first.');
        ini_set('memory_limit', '1G');
        $image = @imagecreatefromstring((string) file_get_contents($tmp));
        if (!$image) throw new HttpError(422, 'This image could not be read.');
        if ($mime === 'image/jpeg' && function_exists('exif_read_data')) {
            $angle = [3 => 180, 6 => -90, 8 => 90][@exif_read_data($tmp)['Orientation'] ?? 0] ?? 0;
            if ($angle) $image = imagerotate($image, $angle, 0);
        }
        imagepalettetotruecolor($image);
        imagealphablending($image, false);
        imagesavealpha($image, true);
        [$w, $h] = [imagesx($image), imagesy($image)];
        $scale = min(1, max(800, (int) Settings::get('uploads')['max_side']) / max($w, $h));
        if ($scale < 1) { $image = self::scale($image, (int) round($w * $scale)); [$w, $h] = [imagesx($image), imagesy($image)]; }
        $name = "{$base}_{$w}x{$h}";
        $quality = $lossless ? 95 : max(50, min(95, (int) Settings::get('uploads')['quality']));
        imagewebp($image, "$dir/$name.webp", $quality);
        foreach (self::WIDTHS as $width) if ($width < $w) imagewebp(self::scale($image, $width), "$dir/$name-$width.webp", $quality - 2);
        return ['url' => "$urlDir/$name.webp", 'mime' => 'image/webp', 'kind' => 'image', 'size' => filesize("$dir/$name.webp"), 'width' => $w, 'height' => $h];
    }

    private static function scale(\GdImage $image, int $width): \GdImage
    {
        $height = max(1, (int) round($width * imagesy($image) / imagesx($image)));
        $out = imagecreatetruecolor($width, $height);
        imagealphablending($out, false);
        imagesavealpha($out, true);
        imagecopyresampled($out, $image, 0, 0, 0, 0, $width, $height, imagesx($image), imagesy($image));
        return $out;
    }

    public static function path(array $media): string
    {
        return $media['is_private'] ? API_ROOT . '/storage/private/' . substr($media['url'], 8) : PUBLIC_ROOT . $media['url'];
    }

    public static function delete(array $media): void
    {
        $path = self::path($media);
        foreach ([$path, ...array_map(static fn($w) => substr($path, 0, -5) . "-$w.webp", $media['kind'] === 'image' ? self::WIDTHS : [])] as $file) if (is_file($file)) unlink($file);
        if ($media['kind'] === 'image' && !$media['is_private']) ShareImage::forget($media['url']);
        DB::run('DELETE FROM media WHERE id=?', [$media['id']]);
    }

    /** Where a file is used, so the library can warn before deleting. */
    public static function usage(string $url, int $id): array
    {
        $found = [];
        foreach ((require API_ROOT . '/config/resources.php') as $name => $def) {
            $columns = array_keys(array_filter($def['fields'], static fn($f) => in_array($f['type'], ['image', 'gallery', 'richtext', 'audio', 'file', 'seo', 'media'], true)));
            foreach ($columns as $column) {
                $isId = $def['fields'][$column]['type'] === 'media';
                $title = $def['title'] ?? 'title';
                $rows = DB::all('SELECT id, ' . DB::ident($title) . ' t FROM ' . DB::ident($def['table']) . ' WHERE ' . DB::ident($column) . ($isId ? '=?' : ' LIKE ?') . ' LIMIT 5', [$isId ? $id : "%$url%"]);
                foreach ($rows as $row) $found["$name:{$row['id']}"] = ['resource' => $name, 'id' => (int) $row['id'], 'title' => $row['t']];
            }
        }
        foreach (DB::all('SELECT id,title FROM pages WHERE blocks LIKE ? OR draft_blocks LIKE ?', ["%$url%", "%$url%"]) as $row) $found["pages:{$row['id']}"] = ['resource' => 'pages', 'id' => (int) $row['id'], 'title' => $row['title']];
        foreach (DB::all('SELECT k FROM settings WHERE v LIKE ?', ["%$url%"]) as $row) $found["settings:{$row['k']}"] = ['resource' => 'settings', 'id' => $row['k'], 'title' => ucfirst($row['k']) . ' settings'];
        foreach (DB::all('SELECT id,name FROM users WHERE avatar=?', [$url]) as $row) $found["users:{$row['id']}"] = ['resource' => 'users', 'id' => (int) $row['id'], 'title' => "Profile picture of {$row['name']}"];
        foreach (DB::all('SELECT DISTINCT o.id,o.number FROM downloads d JOIN order_items i ON i.id=d.order_item_id JOIN orders o ON o.id=i.order_id WHERE d.media_id=? AND d.expires_at>NOW() AND d.uses<d.max_uses LIMIT 5', [$id]) as $row) $found["orders:{$row['id']}"] = ['resource' => 'orders', 'id' => (int) $row['id'], 'title' => "Order {$row['number']} (the buyer can still download it)"];
        return array_values($found);
    }
}
