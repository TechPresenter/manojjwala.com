<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\DB;
use App\Core\Env;
use App\Core\Html;
use App\Core\Settings;

/** Turns the blocks of an email into a message mail programs understand: tables and inline styles, nothing else. */
final class EmailRenderer
{
    public const BLOCKS = ['heading', 'text', 'button', 'image', 'imageText', 'box', 'divider', 'spacer', 'quote', 'coupon', 'items', 'details', 'links', 'downloads', 'latest', 'book', 'social', 'columns'];
    /** What the designer shows for a part without content. Readers never see this. */
    private const EMPTY = ['items' => 'The books of the order appear here', 'details' => 'The details appear here', 'links' => 'A button for each book appears here', 'downloads' => 'Buttons for the eBooks appear here, when the order has any', 'button' => 'Write something on this button'];
    private const FONTS = ['sans' => "Arial,'Nirmala UI','Noto Sans Devanagari',sans-serif", 'serif' => "Georgia,'Nirmala UI','Noto Serif Devanagari',serif", 'mukta' => "Mukta,Arial,'Nirmala UI',sans-serif", 'tahoma' => "Tahoma,Verdana,'Nirmala UI',sans-serif"];
    private array $d;

    /** @param array $data vars (strings for {placeholders}), items, totals, details, links, downloads, stop (address to stop these emails) */
    public function __construct(private array $data, array $design = [], private bool $edit = false)
    {
        $shared = is_array($design['_shared'] ?? null) ? $design['_shared'] : []; unset($design['_shared']); // the look of all emails as it stands on the designer's screen
        $this->d = array_replace(Settings::get('email_design'), $shared, array_filter($design, static fn($v) => $v !== null && $v !== ''));
        foreach (['back', 'card', 'text', 'heading', 'accent', 'accent_text', 'link', 'header_back', 'header_text'] as $k) if (!preg_match('/^#[0-9a-f]{6}$/i', (string) $this->d[$k])) $this->d[$k] = Settings::schema()['email_design']['defaults'][$k];
    }

    private static function e(mixed $v): string
    {
        return htmlspecialchars((string) $v, ENT_QUOTES);
    }

    /** Fills {placeholders} in plain text. An unknown one disappears, so a reader never sees braces. */
    public function fill(string $text): string
    {
        return trim((string) preg_replace_callback('/\{([a-z_]+)\}/', fn($m) => (string) ($this->data['vars'][$m[1]] ?? ''), $text));
    }

    /** White or navy, whichever can be read on this colour. */
    private static function ink(string $back): string
    {
        return self::light($back) > .32 ? '#001433' : '#FFFFFF';
    }

    private static function light(string $hex): float
    {
        [$r, $g, $b] = array_map(static fn($x) => ($c = hexdec($x) / 255) <= .04045 ? $c / 12.92 : (($c + .055) / 1.055) ** 2.4, str_split(substr($hex, 1), 2));
        return .2126 * $r + .7152 * $g + .0722 * $b;
    }

    /** Pictures of this website by their path alone, so the preview also works when the admin runs at another address. */
    public static function here(string $html): string
    {
        return str_replace('src="' . self::e(self::web('/')), 'src="/', $html);
    }

    private function text(mixed $v): string
    {
        return self::e($this->fill((string) $v));
    }

    public static function web(string $path = ''): string
    {
        $web = rtrim(Env::get('WEB_URL', ''), '/');
        return preg_match('#^(https?:|mailto:|tel:)#i', $path) ? $path : $web . ($path !== '' && $path[0] !== '/' ? '/' : '') . $path;
    }

    private function href(mixed $url): string
    {
        $url = $this->fill((string) $url);
        return self::e($url !== '' && Html::safeUrl($url) ? self::web($url) : self::web('/'));
    }

    /** Rich text from the editor: cleaned, filled, and every tag given its own style. */
    private function rich(string $html, ?string $color = null, int $room = 536): string
    {
        $html = (string) Html::clean($html);
        // An address such as {link} is filled and checked as an address.
        $html = (string) preg_replace_callback('/href="([^"]*(?:\{|%7B)[a-z_]+(?:\}|%7D)[^"]*)"/i', fn($m) => 'href="' . $this->href(preg_replace('/%7B([a-z_]+)%7D/i', '{$1}', html_entity_decode($m[1], ENT_QUOTES, 'UTF-8'))) . '"', $html);
        $html = (string) preg_replace_callback('/\{([a-z_]+)\}/', fn($m) => nl2br(self::e($this->data['vars'][$m[1]] ?? '')), $html);
        $html = (string) preg_replace('/ +(?=[,.!?])(?![^<]*>)/', '', $html); // "Namaste ," when there is no name
        $html = $this->letter($html, $color, $room);
        $html = (string) preg_replace('#(href|src)="/(?!/)#', '$1="' . self::e(self::web()) . '/', $html);
        $c = $color ?? $this->d['text'];
        return "<div style=\"color:$c\">$html</div>";
    }

    /**
     * Email programs know no classes and no players. Everything the text editor can make gets its look written on the
     * element itself: columns become table cells, a film becomes its picture with a link, a part that opens stands open.
     * $room is the width in pixels the text has: Outlook knows widths of pictures only as a number on the picture.
     */
    private function letter(string $html, ?string $color, int $room): string
    {
        $doc = new \DOMDocument(); $before = libxml_use_internal_errors(true);
        $doc->loadHTML('<?xml encoding="utf-8"?><div id="__root">' . $html . '</div>', LIBXML_HTML_NODEFDTD | LIBXML_NONET);
        libxml_clear_errors(); libxml_use_internal_errors($before);
        $root = $doc->getElementById('__root');
        if (!$root) return $html;
        $d = $this->d; $line = 'rgba(120,130,150,.35)'; $serif = "Georgia,'Times New Roman',serif"; $sans = 'Arial,Helvetica,sans-serif';
        // Titles, links and lines take the colour that can be read on the box they stand in.
        $inks = ['' => [$color ?? $d['heading'], $color ?? $d['link']], 'light' => ['#14233b', '#14233b'], 'dark' => ['#ffffff', self::ink('#00204c') === self::ink($d['accent']) ? '#ffffff' : $d['accent']]];
        $base = ['p' => 'margin:0 0 1em', 'ul' => 'margin:0 0 1em;padding-left:1.4em', 'ol' => 'margin:0 0 1em;padding-left:1.4em', 'h2' => 'margin:0 0 0.5em;font-size:1.35em;line-height:1.35', 'h3' => 'margin:0 0 0.5em;font-size:1.15em;line-height:1.4', 'h4' => 'margin:0 0 0.5em;font-size:1em',
            'blockquote' => "margin:0 0 1em;padding-left:14px;border-left:3px solid {$d['accent']}", 'img' => 'max-width:100%;height:auto', 'figure' => 'margin:0 0 1.2em;text-align:center', 'figcaption' => 'margin-top:6px;font-size:.86em;line-height:1.5', 'hr' => "border:0;border-top:1px solid $line;margin:1.6em 0",
            'table' => 'width:100%;border-collapse:collapse;margin:0 0 1.2em', 'td' => "padding:8px 10px;border-bottom:1px solid $line;text-align:left;vertical-align:top", 'th' => "padding:8px 10px;border-bottom:2px solid $line;text-align:left;vertical-align:top;font-weight:bold"];
        $looks = ['rt-lead' => 'font-size:1.2em', 'rt-small' => 'font-size:.86em', 'rt-l-close' => 'line-height:1.4', 'rt-l-open' => 'line-height:2.3', 'rt-more' => "margin:0 0 1.2em;padding:12px 16px;border:1px solid $line"];
        foreach (['info' => ['#2f6fd0', '#eef4fc'], 'tip' => ['#1e8a52', '#ecf7f0'], 'warn' => ['#e07000', '#fff3e4'], 'plain' => [$d['accent'], 'transparent']] as $k => [$edge, $back]) $looks["rt-box-$k"] = "margin:0 0 1.2em;padding:14px 18px 2px;border:1px solid $edge;border-left:4px solid $edge;background:$back" . ($back === 'transparent' ? '' : ';color:#14233b');
        $looks['rt-box-dark'] = "margin:0 0 1.2em;padding:14px 18px 2px;border-left:4px solid {$d['accent']};background:#00204c;color:#fef7e8";
        $all = iterator_to_array($root->getElementsByTagName('*')); $root->setAttribute('data-room', (string) $room);
        foreach ($all as $el) {
            $up = $el->parentNode; $class = ' ' . $el->getAttribute('class') . ' '; $in = $up->getAttribute('data-in'); $has = (int) $up->getAttribute('data-room');
            if (preg_match('/ rt-box-(info|tip|warn|dark) /', $class, $m)) $in = $m[1] === 'dark' ? 'dark' : 'light';
            if (preg_match('/ rt-(box|more) /', $class)) $has -= 42;
            elseif (str_contains($class, ' rt-col ')) { $cols = ' ' . $up->getAttribute('class') . ' '; $first = !$el->previousSibling; $has = (int) ($has * (str_contains($cols, '-1-2 ') ? ($first ? .34 : .66) : (str_contains($cols, '-2-1 ') ? ($first ? .66 : .34) : 1 / max(1, $up->childNodes->length)))) - 16; }
            elseif (in_array($el->tagName, ['td', 'th'], true)) $has = (int) ($has / max(1, $up->childNodes->length)) - 20;
            $el->setAttribute('data-in', $in); $el->setAttribute('data-room', (string) max(24, $has));
        }
        foreach ($all as $el) {
            if (!$el->parentNode) continue;
            [$title, $link] = $inks[$el->getAttribute('data-in')]; $has = (int) $el->getAttribute('data-room');
            $tag = strtolower($el->tagName); $class = preg_split('/\s+/', $el->getAttribute('class'), -1, PREG_SPLIT_NO_EMPTY) ?: []; $css = [($base[$tag] ?? '') . (in_array($tag, ['h2', 'h3', 'h4', 'th'], true) ? ";color:$title" : ($tag === 'a' ? "color:$link" : ''))];
            foreach ($class as $c) {
                if (isset($looks[$c])) $css[] = $looks[$c];
                elseif (preg_match('/^rt-s-(\d+)$/', $c, $m)) $css[] = "font-size:{$m[1]}px;line-height:1.35";
                elseif (preg_match('/^rt-f-(.+)$/', $c, $m)) $css[] = 'font-family:' . ($m[1] === 'courier' ? "'Courier New',monospace" : (in_array($m[1], ['tiro', 'rozha', 'yatra', 'martel', 'noto-serif', 'heading', 'georgia', 'times'], true) ? $serif : $sans));
            }
            if ($tag === 'figure') {
                $width = preg_match('/width:\s*(\d+)/', $el->getAttribute('style'), $m) ? (int) $m[1] : 100; $el->removeAttribute('style'); $film = $el->getAttribute('data-video');
                foreach (['left', 'right'] as $side) if (in_array("rt-$side", $class, true)) $css[] = "text-align:$side";
                if ($film !== '') {
                    $go = $doc->createElement('a'); $go->setAttribute('href', $film); $picture = $el->getElementsByTagName('img')->item(0);
                    if ($picture) { $picture->setAttribute('alt', 'Video'); $go->appendChild($picture); $go->appendChild($doc->createElement('br')); }
                    $go->appendChild($doc->createTextNode(preg_match('/\.(mp3|m4a|ogg|wav)$/i', $film) ? '♪ सुनें' : '▶ वीडियो देखें')); $go->setAttribute('style', "color:$link;font-weight:bold;text-decoration:none");
                    foreach (iterator_to_array($el->childNodes) as $x) if ($x instanceof \DOMElement && in_array($x->tagName, ['a', 'video', 'audio'], true)) $el->removeChild($x);
                    $el->insertBefore($go, $el->firstChild);
                }
                foreach ($el->getElementsByTagName('img') as $img) { $img->setAttribute('src', self::picture($img->getAttribute('src'), 600)); $img->setAttribute('width', (string) max(24, (int) round($has * $width / 100))); $img->removeAttribute('height'); $img->setAttribute('style', "width:$width%"); }
                foreach (iterator_to_array($el->getElementsByTagName('figcaption')) as $x) if (trim($x->textContent) === '') $x->parentNode->removeChild($x);
            }
            // A picture outside a frame, as older texts have them.
            if ($tag === 'img' && !str_starts_with($el->getAttribute('style'), 'width:')) {
                $src = $el->getAttribute('src'); $own = (int) $el->getAttribute('width') ?: (preg_match('/_(\d+)x\d+\.\w+$/', $src, $m) ? (int) $m[1] : 0);
                if ($src !== '' && $src[0] === '/') $el->setAttribute('src', self::picture($src, $has));
                if ($own > $has) { $el->setAttribute('width', (string) $has); $el->removeAttribute('height'); }
            }
            if ($tag === 'a' && in_array('rt-btn', $class, true)) {
                $lined = in_array('rt-btn-line', $class, true);
                if (preg_match('/style="([^"]*)"/', $this->button('x', '#', $lined ? 'line' : 'main'), $m)) $css = [html_entity_decode($m[1]) . ($lined ? ";color:$title;border-color:$title" : '')];
            }
            if (in_array('rt-row', $class, true)) $css[] = 'margin:0 0 1.2em;text-align:' . (in_array('rt-center', $class, true) ? 'center' : (in_array('rt-right', $class, true) ? 'right' : 'left'));
            if ($tag === 'li' && $el->getAttribute('data-type') === 'taskItem') { $first = $el->getElementsByTagName('p')->item(0) ?? $el; $first->insertBefore($doc->createTextNode($el->getAttribute('data-checked') === 'true' ? '☑ ' : '☐ '), $first->firstChild); $css[] = 'list-style:none'; }
            if ($tag === 'summary') $css[] = "margin:0 0 0.6em;font-weight:bold;color:$title";
            // Widths pulled in the editor are pixels of the website. In an email the columns keep their proportions only.
            if ($tag === 'table') {
                $el->removeAttribute('style'); $cols = array_filter(iterator_to_array($el->getElementsByTagName('col')), static fn($x) => $x->parentNode?->parentNode === $el);
                $px = array_map(static fn($x) => preg_match('/(?:^|;)width:([\d.]+)px/', $x->getAttribute('style'), $m) ? (float) $m[1] : 0.0, $cols); $set = array_filter($px); $sum = array_sum($px) + (count($px) - count($set)) * 120;
                foreach ($cols as $n => $x) { $x->removeAttribute('style'); if ($set && $sum > 0) $x->setAttribute('width', round(($px[$n] ?: 120) * 100 / $sum) . '%'); }
            }
            if ($tag === 'table' && in_array('rt-t-plain', $class, true)) foreach (['td', 'th'] as $t) foreach ($el->getElementsByTagName($t) as $x) $x->setAttribute('style', 'border:0;' . $x->getAttribute('style'));
            if ($tag === 'table' && in_array('rt-t-grid', $class, true)) foreach (['td', 'th'] as $t) foreach ($el->getElementsByTagName($t) as $x) $x->setAttribute('style', "border:1px solid $line;" . $x->getAttribute('style'));
            if (in_array('rt-cols', $class, true)) {
                $table = $doc->createElement('table'); $row = $doc->createElement('tr'); $table->appendChild($row); $cols = array_values(array_filter(iterator_to_array($el->childNodes), static fn($x) => $x instanceof \DOMElement));
                $wide = in_array('rt-cols-1-2', $class, true) ? [34, 66] : (in_array('rt-cols-2-1', $class, true) ? [66, 34] : array_fill(0, max(1, count($cols)), (int) (100 / max(1, count($cols)))));
                foreach ($cols as $n => $col) { $cell = $doc->createElement('td'); $cell->setAttribute('class', 'col'); $cell->setAttribute('width', ($wide[$n] ?? 50) . '%'); $cell->setAttribute('style', 'vertical-align:top;' . ($n < count($cols) - 1 ? 'padding-right:16px' : '')); while ($col->firstChild) $cell->appendChild($col->firstChild); $row->appendChild($cell); }
                foreach (['role' => 'presentation', 'width' => '100%', 'cellpadding' => '0', 'cellspacing' => '0'] as $k => $v) $table->setAttribute($k, $v);
                $el->parentNode->replaceChild($table, $el); continue;
            }
            $css[] = $el->getAttribute('style'); $css = implode(';', array_filter($css));
            if ($css !== '') $el->setAttribute('style', $css);
            foreach (['class', 'data-type', 'data-checked', 'data-video', 'data-in', 'data-room', 'colwidth', 'loading'] as $x) $el->removeAttribute($x);
        }
        foreach (['details' => 'div', 'summary' => 'p', 'figure' => 'div', 'figcaption' => 'div'] as $from => $to) foreach (iterator_to_array($root->getElementsByTagName($from)) as $el) { $new = $doc->createElement($to); if ($el->hasAttribute('style')) $new->setAttribute('style', $el->getAttribute('style')); while ($el->firstChild) $new->appendChild($el->firstChild); $el->parentNode->replaceChild($new, $el); }
        $out = ''; foreach ($root->childNodes as $x) $out .= $doc->saveHTML($x);
        return $out;
    }

    /** Outlook does not show WebP. Local pictures are handed out as PNG or JPEG copies, made once. */
    public static function picture(string $url, int $width): string
    {
        if (!str_starts_with($url, '/media/') || !str_ends_with($url, '.webp')) return self::web($url);
        $root = PUBLIC_ROOT; $source = $root . parse_url($url, PHP_URL_PATH);
        if (str_contains($url, '..') || !is_file($source)) return self::web($url);
        $wide = min(1400, $width * 2); $name = '/media/email/' . substr(sha1("$url:$wide"), 0, 20);
        foreach (['jpg', 'png'] as $ext) if (is_file("$root$name.$ext")) return self::web("$name.$ext");
        $image = @imagecreatefromwebp($source);
        if (!$image) return self::web($url);
        if (!is_dir("$root/media/email")) mkdir("$root/media/email", 0775, true);
        if (imagesx($image) > $wide) $image = imagescale($image, $wide);
        imagesavealpha($image, true);
        $clear = false;
        for ($i = 0, $w = imagesx($image), $h = imagesy($image); $i < 400 && !$clear; $i++) $clear = ((imagecolorat($image, ($i * 37) % $w, ($i * 91) % $h) >> 24) & 127) > 8;
        $ext = $clear ? 'png' : 'jpg';
        $clear ? imagepng($image, "$root$name.png", 8) : imagejpeg($image, "$root$name.jpg", 82);
        return self::web("$name.$ext");
    }

    private function img(array $b, int $room): string
    {
        $url = (string) ($b['image'] ?? '');
        if ($url === '' || !Html::safeUrl($url)) return $this->edit ? "<div style=\"padding:36px 12px;text-align:center;background:#eef1f5;color:#55617a\">Choose a picture</div>" : '';
        $w = (int) max(40, min($room, $room * max(10, min(100, (int) ($b['width'] ?? 100))) / 100)); $r = max(0, min(200, (int) ($b['radius'] ?? 0)));
        $tag = '<img src="' . self::e(self::picture($url, $w)) . '" alt="' . $this->text($b['alt'] ?? '') . "\" width=\"$w\" style=\"display:inline-block;width:100%;max-width:{$w}px;height:auto;border:0;border-radius:{$r}px\">";
        return empty($b['url']) ? $tag : '<a href="' . $this->href($b['url']) . "\">$tag</a>";
    }

    private function button(string $label, string $href, string $style = 'main', bool $wide = false): string
    {
        [$back, $ink, $line] = match ($style) { 'dark' => [$this->d['heading'], self::ink($this->d['heading']), $this->d['heading']], 'line' => ['transparent', $this->d['heading'], $this->d['heading']], default => [$this->d['accent'], $this->d['accent_text'], $this->d['accent']] };
        $r = max(0, min(40, (int) $this->d['button_radius']));
        return "<a href=\"$href\" style=\"display:" . ($wide ? 'block' : 'inline-block') . ";background:$back;color:$ink;border:2px solid $line;border-radius:{$r}px;padding:11px 22px;text-align:center;text-decoration:none;font-weight:bold;line-height:1.3\">$label</a>";
    }

    private static function table(string $rows, string $style = ''): string
    {
        return "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"$style\">$rows</table>";
    }

    private function book(array $x): string
    {
        $cover = $x['cover'] ? '<td width="96" valign="top" style="padding-right:16px"><a href="' . self::e(self::web($x['path'])) . '"><img src="' . self::e(self::picture($x['cover'], 96)) . '" width="96" alt="" style="display:block;width:96px;height:auto;border:0"></a></td>' : '';
        $note = $x['note'] ? '<div style="font-size:.93em;opacity:.8;margin-top:4px">' . self::e($x['note']) . '</div>' : '';
        return "<tr>$cover<td valign=\"top\" style=\"padding-bottom:18px\"><a href=\"" . self::e(self::web($x['path'])) . "\" style=\"color:{$this->d['heading']};font-weight:bold;font-size:1.1em;text-decoration:none\">" . self::e($x['title']) . "</a>$note</td></tr>";
    }

    private static function entries(string $resource, int $count, ?int $id = null): array
    {
        if (!in_array($resource, ['articles', 'books', 'news', 'events', 'videos', 'podcasts', 'interviews'], true)) return [];
        $def = Resources::get($resource);
        $items = $id ? array_filter([DB::one('SELECT * FROM ' . DB::ident($def['table']) . ' WHERE id=? AND deleted_at IS NULL AND ' . Resources::LIVE, [$id])]) : Resources::paginate($def, ['live' => true, 'per_page' => max(1, min(8, $count))])['items'];
        return array_map(static function ($x) use ($resource, $def) {
            $note = $resource === 'books' ? trim((string) ($x['subtitle'] ?? '')) . (isset($x['price']) && $x['price'] > 0 ? (($x['subtitle'] ?? '') ? ' · ' : '') . '₹' . number_format((float) $x['price']) : '') : ($resource === 'events' && !empty($x['starts_at']) ? date('j M Y', strtotime($x['starts_at'])) . (empty($x['city']) ? '' : ', ' . $x['city']) : Html::text($x['excerpt'] ?? '', 130));
            return ['title' => $x['title'], 'cover' => (string) ($x['cover'] ?? ''), 'note' => $note, 'path' => str_replace('{slug}', rawurlencode($x['slug']), $def['path'])];
        }, array_values($items));
    }

    public function block(array $b, int $room): string
    {
        if (!empty($b['show_if']) && ($this->data['vars'][$b['show_if']] ?? '') === '') return '';
        $align = in_array($b['align'] ?? '', ['center', 'right'], true) ? $b['align'] : 'left'; $html = (string) ($b['html'] ?? ''); $d = $this->d;
        $line = "border-top:1px solid #dfe4ea;";
        switch ($b['type'] ?? '') {
            case 'heading': $size = max(14, min(48, (int) ($b['size'] ?? 24)));
                return "<h1 style=\"margin:0;font-size:{$size}px;line-height:1.3;font-weight:" . (!empty($b['light']) ? 'normal' : 'bold') . ';color:' . $this->color($b['color'] ?? '', $d['heading']) . ";text-align:$align\">" . $this->text($b['text'] ?? '') . '</h1>';
            case 'text': return "<div style=\"text-align:$align;margin-bottom:-1em\">" . $this->rich($html, empty($b['color']) ? null : $this->color($b['color'], $d['text']), $room) . '</div>';
            case 'button': return $this->text($b['label'] ?? '') === '' ? '' : "<div style=\"text-align:$align\">" . $this->button($this->text($b['label']), $this->href($b['url'] ?? ''), (string) ($b['style'] ?? 'main'), !empty($b['wide'])) . '</div>';
            case 'image': $img = $this->img($b, $room); return $img === '' ? '' : "<div style=\"text-align:$align\">$img</div>";
            case 'imageText': $side = "<td class=\"col\" width=\"40%\" valign=\"top\" style=\"padding-" . (($b['side'] ?? 'left') === 'right' ? 'left' : 'right') . ':20px">' . $this->img(['width' => 100] + $b, (int) ($room * .4)) . '</td>';
                $body = '<td class="col" valign="top">' . (empty($b['title']) ? '' : "<div style=\"font-size:1.2em;font-weight:bold;color:{$d['heading']};margin-bottom:6px\">" . $this->text($b['title']) . '</div>') . $this->rich($html, null, (int) ($room * .6)) . (empty($b['label']) ? '' : $this->button($this->text($b['label']), $this->href($b['url'] ?? ''), 'line')) . '</td>';
                return self::table('<tr>' . (($b['side'] ?? 'left') === 'right' ? $body . $side : $side . $body) . '</tr>');
            case 'columns': $w = (int) ($room / 2) - 10;
                return self::table("<tr><td class=\"col\" width=\"50%\" valign=\"top\" style=\"padding-right:10px\">" . $this->rich((string) ($b['left_html'] ?? ''), null, $w) . "</td><td class=\"col\" width=\"50%\" valign=\"top\" style=\"padding-left:10px\">" . $this->rich((string) ($b['right_html'] ?? ''), null, $w) . '</td></tr>');
            case 'box': [$back, $ink, $edge] = match ($b['tone'] ?? 'soft') { 'dark' => [$d['heading'], self::ink($d['heading']), $d['heading']], 'accent' => [$d['accent'], $d['accent_text'], $d['accent']], 'line' => ['transparent', $d['text'], '#cfd6df'], default => ['#F3F5F8', '#1B2A41', '#F3F5F8'] };
                return "<div style=\"background:$back;color:$ink;border:1px solid $edge;border-radius:" . max(0, min(24, (int) $d['radius'])) . "px;padding:18px 20px;text-align:$align\">" . ($this->text($b['title'] ?? '') === '' ? '' : '<div style="font-weight:bold;font-size:1.08em;margin-bottom:4px">' . $this->text($b['title']) . '</div>') . '<div style="margin-bottom:-1em">' . $this->rich($html, $ink, $room - 42) . '</div></div>';
            case 'divider': $h = max(1, min(8, (int) ($b['height'] ?? 1))); return "<div style=\"border-top:{$h}px solid " . $this->color($b['color'] ?? '', '#dfe4ea') . ';font-size:0;line-height:0">&nbsp;</div>';
            case 'spacer': $h = max(4, min(120, (int) ($b['height'] ?? 24))); return "<div style=\"height:{$h}px;font-size:0;line-height:0\">&nbsp;</div>";
            case 'quote': return "<div style=\"border-left:4px solid {$d['accent']};padding-left:16px;font-size:1.15em;line-height:1.6;color:{$d['heading']}\">" . nl2br($this->text($b['text'] ?? '')) . ($this->text($b['name'] ?? '') === '' ? '' : '<div style="font-size:.82em;margin-top:6px;opacity:.8">' . $this->text($b['name']) . '</div>') . '</div>';
            case 'coupon': return $this->text($b['code'] ?? '') === '' ? ($this->edit ? '<div style="color:#8a94a8">Write a coupon code</div>' : '') : "<div style=\"border:2px dashed {$d['accent']};padding:18px;text-align:center\"><div style=\"margin-bottom:6px\">" . $this->text($b['text'] ?? '') . "</div><div style=\"font-size:22px;letter-spacing:2px;font-weight:bold;color:{$d['heading']}\">" . $this->text($b['code']) . '</div></div>';
            case 'items': $rows = '';
                foreach ($this->data['items'] ?? [] as [$name, $value]) $rows .= "<tr><td style=\"padding:8px 0;$line\">" . self::e($name) . "</td><td align=\"right\" style=\"padding:8px 0 8px 12px;white-space:nowrap;$line\">" . self::e($value) . '</td></tr>';
                foreach ($this->data['totals'] ?? [] as $i => [$name, $value]) { $w = $i === count($this->data['totals']) - 1 ? 'bold' : 'normal'; $rows .= "<tr><td style=\"padding:8px 0;font-weight:$w;$line\">" . self::e($name) . "</td><td align=\"right\" style=\"padding:8px 0 8px 12px;white-space:nowrap;font-weight:$w;$line\">" . self::e($value) . '</td></tr>'; }
                return $rows === '' ? '' : self::table($rows);
            case 'details': $rows = '';
                foreach ($this->data['details'] ?? [] as [$name, $value]) if ((string) $value !== '') $rows .= "<tr><td valign=\"top\" width=\"34%\" style=\"padding:8px 12px 8px 0;font-weight:bold;$line\">" . self::e($name) . "</td><td valign=\"top\" style=\"padding:8px 0;$line\">" . nl2br(self::e($value)) . '</td></tr>';
                return $rows === '' ? '' : self::table($rows);
            case 'links': return implode('', array_map(fn($l) => '<div style="margin:0 0 10px">' . $this->button(self::e(str_replace('{title}', $l[0], (string) ($b['label'] ?? '{title}'))), self::e(self::web($l[1])), (string) ($b['style'] ?? 'line')) . '</div>', $this->data['links'] ?? []));
            case 'downloads': $list = $this->data['downloads'] ?? [];
                return $list ? '<div style="font-weight:bold;margin-bottom:8px">Your eBooks</div>' . implode('', array_map(fn($l) => '<div style="margin:0 0 10px">' . $this->button(self::e("Download “{$l[0]}”"), self::e(self::web($l[1])), 'main') . '</div>', $list)) : '';
            case 'latest': case 'book': $list = $b['type'] === 'book' ? (empty($b['book_id']) ? [] : self::entries('books', 1, (int) $b['book_id'])) : self::entries((string) ($b['resource'] ?? 'articles'), (int) ($b['count'] ?? 3));
                if (!$list) return $this->edit ? '<div style="padding:16px;background:#eef1f5;color:#55617a">' . ($b['type'] === 'book' ? 'Choose a book' : 'Nothing is published here yet. This part stays out of the email.') . '</div>' : '';
                return ($this->text($b['title'] ?? '') === '' ? '' : "<div style=\"font-size:1.2em;font-weight:bold;color:{$d['heading']};margin-bottom:14px\">" . $this->text($b['title']) . '</div>') . '<div style="margin-bottom:-18px">' . self::table(implode('', array_map($this->book(...), $list))) . '</div>';
            case 'social': $s = $this->social(); return $s === '' ? ($this->edit ? '<div style="color:#8a94a8">Add social links under Settings</div>' : '') : "<div style=\"text-align:$align\">$s</div>";
        }
        return '';
    }

    private function color(mixed $v, string $else): string
    {
        return preg_match('/^#[0-9a-f]{6}$/i', (string) $v) ? (string) $v : $else;
    }

    private function social(): string
    {
        $out = [];
        foreach (Settings::get('social') as $name => $url) if (is_string($url) && preg_match('#^https?://#', $url)) $out[] = '<a href="' . self::e($url) . "\" style=\"color:{$this->d['link']}\">" . ucfirst(str_replace('_', ' ', (string) $name)) . '</a>';
        return implode(' &nbsp;·&nbsp; ', $out);
    }

    private function header(): string
    {
        $d = $this->d; $name = self::e(Settings::get('site')['name']); $align = $d['header_align'] === 'center' ? 'center' : 'left'; $logo = (string) ($d['logo'] ?: Settings::get('theme')['logo_light']);
        if ($d['header'] === 'none') return '';
        $w = max(60, min(400, (int) $d['logo_width']));
        $in = $d['header'] === 'logo' && $logo !== '' ? '<img src="' . self::e(self::picture($logo, $w)) . "\" alt=\"$name\" width=\"$w\" style=\"display:inline-block;width:{$w}px;max-width:100%;height:auto;border:0\">" : $name;
        return "<tr><td align=\"$align\" style=\"background:{$d['header_back']};padding:20px " . (int) $d['padding'] . "px;color:{$d['header_text']};font-size:20px;font-weight:bold\">$in</td></tr>";
    }

    /** @return array{subject:string,html:string,text:string} */
    public function message(string $subject, ?string $preheader, array $blocks): array
    {
        $d = $this->d; $pad = max(12, min(56, (int) $d['padding'])); $width = max(480, min(760, (int) $d['width'])); $room = $width - 2 * $pad; $body = '';
        foreach ($blocks as $i => $b) {
            $wide = !empty($b['full']) && $this->color($b['back'] ?? '', '') === '';
            $html = is_array($b) ? $this->block($b, $wide ? $width : $room) : '';
            if ($html === '' && !$this->edit) continue;
            if ($html === '') $html = '<div style="padding:12px 14px;background:#eef1f5;color:#55617a;font-size:13px;line-height:1.5">' . (self::EMPTY[$b['type'] ?? ''] ?? 'Nothing to show yet') . '</div>';
            $gap = isset($b['gap']) ? max(0, min(80, (int) $b['gap'])) : 22; $back = $this->color($b['back'] ?? '', '');
            $side = $back !== '' || !empty($b['full']) ? ($back !== '' ? $pad : 0) : $pad;
            $body .= '<tr' . ($this->edit ? " data-i=\"$i\"" : '') . '><td style="' . ($back !== '' ? "background:$back;padding:{$gap}px {$side}px" : "padding:0 {$side}px {$gap}px") . "\">$html</td></tr>";
        }
        $subject = $this->fill($subject); $pre = self::e($this->fill((string) $preheader));
        $c = Settings::get('contact'); $foot = [];
        if ($d['footer'] !== '') $foot[] = nl2br($this->text($d['footer']));
        if ($d['footer_social'] && $this->social() !== '') $foot[] = $this->social();
        if ($d['footer_address'] && $c['address'] !== '') $foot[] = nl2br(self::e($c['address']));
        if ($d['footer_site']) $foot[] = '<a href="' . self::e(self::web()) . "\" style=\"color:{$d['link']}\">" . self::e(preg_replace('#^https?://#', '', self::web())) . '</a>';
        if (!empty($this->data['stop'])) $foot[] = self::e($this->data['stop_text'] ?? 'You receive this because you subscribed.') . ' <a href="' . self::e($this->data['stop']) . "\" style=\"color:{$d['link']}\">Unsubscribe</a>";
        $font = self::FONTS[$d['font']] ?? self::FONTS['sans']; $size = max(12, min(20, (int) $d['size'])); $line = max(0, min(12, (int) $d['line'])); $radius = max(0, min(30, (int) $d['radius'])); $shadow = $d['shadow'] ? 'box-shadow:0 10px 30px -18px rgba(0,20,51,.5);' : '';
        $html = '<!doctype html><html lang="hi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>' . self::e($subject) . "</title><style>@media(max-width:560px){.col{display:block!important;width:100%!important;padding-left:0!important;padding-right:0!important;padding-bottom:14px!important}.pad{padding:0!important}}</style></head><body style=\"margin:0;background:{$d['back']};font-family:$font;color:{$d['text']}\">"
            . ($pre === '' ? '' : "<div style=\"display:none;max-height:0;overflow:hidden;opacity:0\">$pre" . str_repeat('&#8203;&nbsp;', 60) . '</div>')
            . "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"background:{$d['back']}\"><tr><td class=\"pad\" align=\"center\" style=\"padding:28px 12px\"><table role=\"presentation\" width=\"$width\" cellpadding=\"0\" cellspacing=\"0\" style=\"width:100%;max-width:{$width}px;background:{$d['card']};" . ($line ? "border-top:{$line}px solid {$d['accent']};" : '') . "border-radius:{$radius}px;overflow:hidden;$shadow\">" . $this->header()
            . "<tr><td style=\"padding-top:{$pad}px;padding-bottom:" . max(0, $pad - 22) . "px;font-size:{$size}px;line-height:1.65\"><table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"font-size:{$size}px;line-height:1.65\">$body</table></td></tr>"
            . ($foot ? "<tr><td style=\"padding:16px {$pad}px 22px;border-top:1px solid #e8ebef;font-size:12px;line-height:1.7;color:" . (self::light($d['card']) > .32 ? '#5b6577' : '#c3cbd8') . "\">" . implode('<br>', $foot) . '</td></tr>' : '') . '</table></td></tr></table></body></html>';
        return ['subject' => $subject, 'html' => $html, 'text' => self::plain($body . '<p>' . implode('<br>', $foot) . '</p>')];
    }

    /** The same message for mail programs that show text only. */
    public static function plain(string $html): string
    {
        $text = preg_replace(['/<a\b[^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/is', '/<li\b[^>]*>/i', '/<br\s*\/?>|<\/(p|div|h[1-6]|li|tr|blockquote)>/i', '/<\/t[dh]>/i'], ['$2 ($1)', '- ', "\n", ' '], $html);
        return trim(preg_replace(["/[ \t]+/", "/ ?\n ?/", "/\n{3,}/"], [' ', "\n", "\n\n"], html_entity_decode(strip_tags($text), ENT_QUOTES | ENT_HTML5, 'UTF-8')));
    }
}
