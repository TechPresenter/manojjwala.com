<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Audit;
use App\Core\Auth;
use App\Core\DB;
use App\Core\Html;
use App\Core\HttpError;
use App\Core\Request;
use App\Core\Settings;
use App\Services\Fetch;
use App\Services\Resources;
use App\Services\SearchConsole;
use App\Services\SeoAudit;
use App\Services\SeoPages;
use App\Services\ShareImage;

/** ALT texts of all pictures, and what Google Discover asks of a page. */
final class SeoPicturesController
{
    /* ---------- Picture texts ---------- */

    private const PER = 24;

    public static function alt(Request $r): array
    {
        $all = "kind='image' AND is_private=0"; $empty = "(alt IS NULL OR alt='')"; $where = $all; $args = [];
        $page = $r->int('page', 1, 1, 1000); $q = trim((string) $r->query('q', ''));
        $where .= ['missing' => " AND $empty", 'described' => " AND NOT $empty"][$r->query('show', '')] ?? '';
        if ($q !== '') { $where .= ' AND (filename LIKE ? OR alt LIKE ? OR caption LIKE ? OR folder LIKE ?)'; $args = array_fill(0, 4, DB::like($q)); }
        $rows = DB::all("SELECT id,url,filename,folder,width,height,alt,caption FROM media WHERE $where ORDER BY id DESC LIMIT " . self::PER . ' OFFSET ' . ($page - 1) * self::PER, $args);
        $used = $rows ? self::places() : [];
        return ['items' => array_map(static fn($x) => ['id' => (int) $x['id'], 'width' => (int) $x['width'], 'height' => (int) $x['height'], 'alt' => (string) $x['alt'], 'caption' => (string) $x['caption'], 'used' => array_values($used[self::plain($x['url'])] ?? [])] + $x, $rows),
            'total' => (int) DB::val("SELECT COUNT(*) FROM media WHERE $where", $args), 'all' => (int) DB::val("SELECT COUNT(*) FROM media WHERE $all"), 'missing' => (int) DB::val("SELECT COUNT(*) FROM media WHERE $all AND $empty"), 'page' => $page, 'per_page' => self::PER, 'can_edit' => Auth::has('seo.edit') && Auth::has('media.edit')];
    }

    /** One picture or many. They belong to the media library, so its right is needed as well. */
    public static function altSave(Request $r): array
    {
        Auth::can('media.edit'); $done = 0;
        foreach (array_slice((array) $r->input('items', []), 0, 200) as $x) {
            $row = is_array($x) ? DB::one("SELECT id,filename,alt,caption FROM media WHERE id=? AND kind='image' AND is_private=0", [(int) ($x['id'] ?? 0)]) : null;
            if (!$row) continue;
            $data = [];
            foreach (['alt' => 255, 'caption' => 500] as $key => $max) if (is_scalar($x[$key] ?? null)) $data[$key] = mb_substr(trim((string) preg_replace('/\s+/u', ' ', strip_tags((string) $x[$key]))), 0, $max) ?: null;
            $changes = Audit::diff($row, $data);
            if (!$changes) continue;
            DB::update('media', $data, $row['id']);
            Audit::log('media.update', 'media', $row['id'], "Edited {$row['filename']}", $changes); $done++;
        }
        return ['saved' => $done];
    }

    /** The original of a smaller copy: name_1600x1067-400.webp stands for name_1600x1067.webp. */
    private static function plain(string $url): string { return (string) preg_replace('/-(400|800|1200|1600)\.webp$/', '.webp', $url); }

    /** Every picture that stands somewhere, with the places. Each table is read once, whatever the number of pictures. @return array<string,array<string,array{title:string,kind:string,edit:?string}>> */
    private static function places(): array
    {
        $out = [];
        $note = static function (string $text, string $key, array $place) use (&$out): void {
            if (preg_match_all('#/media/[^\s"\'<>()\\\\,?\#]+\.(?:webp|jpe?g|png|gif|avif)#i', $text, $m)) foreach (array_unique($m[0]) as $url) $out[self::plain($url)][$key] = $place;
        };
        foreach (array_keys(Resources::all()) as $name) {
            $def = Resources::get($name); $columns = array_keys(array_filter($def['fields'], static fn($f) => in_array($f['type'], ['image', 'gallery', 'richtext', 'seo'], true)));
            if (!$columns) continue;
            $text = 'CONCAT_WS(CHAR(10),' . implode(',', array_map(DB::ident(...), $columns)) . ')'; $where = "$text LIKE '%/media/%'" . ($def['softDelete'] ? ' AND deleted_at IS NULL' : ''); $args = [];
            foreach ($def['fixed'] as $c => $v) { $where .= ' AND ' . DB::ident($c) . '=?'; $args[] = $v; }
            foreach (DB::all('SELECT id,' . DB::ident($def['title']) . " t,$text h FROM " . DB::ident($def['table']) . " WHERE $where", $args) as $x) $note($x['h'], "$name:{$x['id']}", ['title' => (string) $x['t'], 'kind' => $def['singular'], 'edit' => Auth::has("$name.view") ? "/admin/content/$name/{$x['id']}" : null]);
        }
        foreach (DB::all("SELECT id,title,kind,CONCAT_WS(CHAR(10),blocks,draft_blocks,seo) h FROM pages WHERE deleted_at IS NULL AND CONCAT_WS(CHAR(10),blocks,draft_blocks,seo) LIKE '%/media/%'") as $x) $note($x['h'], "pages:{$x['id']}", ['title' => $x['title'], 'kind' => $x['kind'] === 'page' ? 'Page' : 'Section', 'edit' => Auth::has('pages.view') ? "/admin/builder/{$x['id']}" : null]);
        foreach (DB::all("SELECT k,v FROM settings WHERE v LIKE '%/media/%'") as $x) $note(str_replace('\\/', '/', $x['v']), "settings:{$x['k']}", ['title' => Settings::schema()[$x['k']]['label'] ?? ucfirst($x['k']), 'kind' => 'Settings', 'edit' => null]);
        foreach (DB::all("SELECT id,name,avatar FROM users WHERE avatar LIKE '/media/%'") as $x) $note($x['avatar'], "users:{$x['id']}", ['title' => $x['name'], 'kind' => 'Profile picture', 'edit' => null]);
        return $out;
    }

    /* ---------- Google Discover ---------- */

    /** Pages that tell something of their own; lists and shop pages never appear in the feed. */
    private const KINDS = ['articles', 'news', 'events', 'books'];

    public static function discover(): array
    {
        $seo = Settings::get('seo'); $site = Settings::get('site'); $design = Settings::get('article_page'); $last = SeoAudit::latest(); $property = Settings::get('search_console')['property'];
        $read = []; // what the last site audit found on the pages themselves
        if ($last) foreach (DB::all('SELECT path,details FROM seo_audit_pages WHERE audit_id=? AND details IS NOT NULL', [$last['id']]) as $x) { $d = json_decode($x['details'], true); if (isset($d['preview'])) $read[$x['path']] = $d['preview']; }
        $library = array_column(DB::all("SELECT url,folder FROM media WHERE kind='image'"), 'folder', 'url');
        $scans = array_column(DB::all("SELECT DISTINCT clipping FROM articles WHERE clipping IS NOT NULL AND clipping<>''"), 'clipping', 'clipping');
        $until = microtime(true) + 3.5; $items = []; $kinds = []; $waiting = 0;
        foreach (self::KINDS as $name) {
            $def = Resources::get($name); $kinds[$name] = $def['label']; [$where, $params] = Resources::liveWhere($def); $may = Auth::has('seo.edit') && ResourceController::mayChange($name, ['status' => 'published']);
            foreach (DB::all('SELECT t.* FROM ' . DB::ident($def['table']) . ' t WHERE ' . implode(' AND ', $where), $params) as $row) {
                $own = json_decode((string) $row['seo'], true) ?: []; $row['seo'] = $own; $url = str_replace('{slug}', $row['slug'], $def['path']);
                $from = ShareImage::source($row); $size = $from ? ShareImage::size($from['url']) : null; $whole = $size && ShareImage::whole($name, $from, $size); $fits = $size && ShareImage::fits($size[0], $size[1], $whole); $cuts = null;
                // Making the cuts takes a moment each. What does not fit into this answer comes with the next one.
                $later = $fits && microtime(true) > $until && !ShareImage::made($from['url'], $own['share_focus'] ?? null, $whole);
                if ($later) $waiting++; elseif ($fits) $cuts = ShareImage::cuts($row, $name);
                $title = ($own['og_title'] ?? '') ?: (($own['title'] ?? '') ?: $row['title']);
                $text = ($own['og_description'] ?? '') ?: (($own['description'] ?? '') ?: Html::text($row['excerpt'] ?: $row['content'], 158));
                $author = match ($name) { 'articles' => ($row['authored_by'] ?? '') === 'others' ? $row['author'] : (($design['author_name'] ?? '') ?: ($row['author'] ?: $site['name_hi'])), 'news' => ($row['author'] ?? '') ?: $row['outlet'], 'books' => $row['author'], default => null };
                $date = $name === 'events' ? $row['starts_at'] : $row['published_at'];
                $checks = [...self::pictureChecks($from, $size, $fits, isset($scans[$from['url'] ?? '']) || ($from['from'] ?? '') === 'clipping', ($library[$from['url'] ?? ''] ?? '') === 'brand', $cuts['wide'] ?? null, $later, $whole), ...self::textChecks($title, $text, $name, trim((string) $author), $date, $design)];
                $hidden = !$seo['indexing'] || !empty($own['noindex']) || (!empty($own['canonical']) && Fetch::own((string) $own['canonical']) !== $url); $large = $read[$url] ?? null;
                $checks[] = self::check('open', !$hidden, 'Open for Google', !$seo['indexing'] ? 'The whole website is hidden from search engines.' : ($hidden ? 'This page is hidden from search engines, or names another address as the real one.' : 'Search engines may show it.'));
                $checks[] = self::check('large', !$hidden && ($large === null || $large === 'large'), 'Large picture allowed', $hidden ? 'Hidden pages do not allow it.' : ($large === null ? 'The website allows it on every page that is open for Google. The site audit reads it on the page itself.' : ($large === 'large' ? 'Read on the page in the last site audit.' : 'max-image-preview:large was missing in the last site audit.')));
                $same = mb_strtolower(trim(SeoPages::shownTitle(['type' => $name, 'title' => $row['title'], 'url' => $url, 'seo' => $own]))) === mb_strtolower($site['name']);
                $checks[] = self::check('name', !$same, 'Title of its own', $same ? 'The page carries only the name of the website as its title.' : 'The page has a title of its own.');
                $items[] = ['type' => $name, 'id' => (int) $row['id'], 'title' => $title, 'name' => $row['title'], 'url' => $url, 'edit' => "/admin/content/$name/{$row['id']}", 'description' => $text, 'author' => trim((string) $author), 'date' => $date, 'may' => $may, 'waiting' => $later,
                    'image' => $from ? $from + ['width' => $size[0] ?? 0, 'height' => $size[1] ?? 0] : null, 'cuts' => $cuts, 'whole' => $whole, 'focus' => $from ? ShareImage::focus($own['share_focus'] ?? null, $from['url']) : null, 'checks' => $checks, 'ready' => !array_filter($checks, static fn($c) => $c['state'] === 'fix')];
            }
        }
        usort($items, static fn($a, $b) => [$a['ready'], (string) $b['date']] <=> [$b['ready'], (string) $a['date']]);
        return ['items' => $items, 'ready' => count(array_filter($items, static fn($x) => $x['ready'])), 'total' => count($items), 'waiting' => $waiting, 'kinds' => $kinds, 'site' => $site['name'], 'indexing' => (bool) $seo['indexing'], 'online' => Fetch::online(), 'connected' => SearchConsole::configured(),
            'report' => 'https://search.google.com/search-console/performance/discover' . ($property !== '' ? '?resource_id=' . rawurlencode($property) : '')];
    }

    /** @return array{code:string,state:string,label:string,text:string} "fix" stands in the way, "hint" could be better */
    private static function check(string $code, bool $ok, string $label, string $text, string $else = 'fix'): array
    {
        return ['code' => $code, 'state' => $ok ? 'ok' : $else, 'label' => $label, 'text' => $text];
    }

    private static function pictureChecks(?array $from, ?array $size, bool $fits, bool $scan, bool $logo, ?array $cut, bool $later, bool $whole): array
    {
        if (!$from) return [self::check('picture', false, 'Picture', 'It has no picture of its own.')];
        if (!$size) return [self::check('picture', false, 'Picture', 'The picture file was not found in the media library.')];
        [$w, $h] = $size;
        if ($whole) return [
            self::check('picture', $fits, 'Cover', "$w × $h pixels." . ($fits ? '' : ' It is too low for a wide picture. Upload a scan of at least 600 pixels in height.')),
            self::check('cut', $fits && ($cut || $later), 'Wide picture', !$fits ? 'It is made from the cover.' : ($cut ? "The whole cover stands on a wide background, {$cut['width']} × {$cut['height']} pixels." : ($later ? 'Being made.' : 'The picture could not be read.'))),
        ];
        $big = $w >= ShareImage::WIDTH && $w * $h > ShareImage::PIXELS; $wide = min(intdiv($w, 16), intdiv($h, 9)) * 16;
        $out = [self::check('picture', $big, 'Size of the picture', "$w × $h pixels." . ($big ? '' : ' Google asks for at least 1,200 pixels in width.'))];
        $out[] = self::check('cut', $fits && ($cut || $later), 'Cut to 16:9', !$fits ? "In the wide shape only $wide pixels in width are left; 1,200 are needed." : ($cut ? "{$cut['width']} × {$cut['height']} pixels, together with 4:3 and 1:1." : ($later ? 'Being made.' : 'The picture could not be read.')));
        $out[] = self::check('scan', !$scan && !$logo, 'Kind of picture', $logo ? 'This is a logo. Google asks for a picture of the subject.' : ($scan ? 'This is a newspaper cutting. Google advises against pictures full of text. Choose a photo for sharing; the cutting stays on the page.' : 'No cutting and no logo.'));
        if ($h > $w && $fits) $out[] = self::check('upright', false, 'Upright picture', 'Only a part of it fits into the wide shape. Check the cut, or choose a picture in landscape format.', 'hint');
        return $out;
    }

    private static function textChecks(string $title, string $text, string $kind, string $author, ?string $date, array $design): array
    {
        $n = mb_strlen($title); $say = []; $capitals = preg_match_all('/[A-Z]/', $title); $small = preg_match_all('/[a-z]/', $title);
        if ($n < 15) $say[] = 'It is very short. Say what the text is about.'; elseif ($n > 110) $say[] = "With $n characters the end is cut off on a phone.";
        if (preg_match('/!.*!|[!?]{3,}/u', $title)) $say[] = 'Several exclamation marks look like clickbait.';
        if ($capitals >= 12 && $small * 4 < $capitals) $say[] = 'It is written in capital letters.';
        if (preg_match('/(\.{3}|…)\s*$/u', $title)) $say[] = 'It ends with dots. Say what happened.';
        $out = [self::check('title', !$say, 'Clear title', $say ? implode(' ', $say) : "$n characters, says what it is about.", 'hint')];
        $m = mb_strlen($text); $out[] = self::check('text', $m >= 50, 'Description', $m === 0 ? 'There is no description and no text to take one from.' : ($m < 50 ? "Only $m characters." : "$m characters."), $m === 0 ? 'fix' : 'hint');
        if ($kind === 'events') $out[] = self::check('date', (bool) $date, 'Date', $date ? 'The day of the event is on the page.' : 'Enter when it takes place.');
        else {
            $shown = $kind === 'books' || !empty($design['author']);
            $out[] = self::check('author', $author !== '' && $shown, $kind === 'news' ? 'Source' : 'Author', $author === '' ? ($kind === 'news' ? 'Nobody is named. Enter the media outlet.' : 'Enter who wrote it.') : ($shown ? "$author." : 'The name is switched off in the design of the article page.'), $kind === 'news' ? 'hint' : 'fix');
            if ($kind !== 'books') $out[] = self::check('date', $date && !empty($design['date']), 'Visible date', !$date ? 'Enter the date of publication.' : (empty($design['date']) ? 'The date is switched off in the design of the article page.' : 'It stands under the title.'));
        }
        return $out;
    }

    /** Another picture for sharing, or another place for cutting it. An empty value brings back the usual one. */
    public static function discoverSave(Request $r): array
    {
        $type = $r->str('type', 30);
        if (!in_array($type, ShareImage::KINDS, true)) throw new HttpError(422, 'This kind of page has no picture for sharing.');
        Auth::can("$type.edit"); $table = DB::ident(Resources::get($type)['table']);
        $row = DB::one("SELECT * FROM $table WHERE id=? AND deleted_at IS NULL", [(int) $r->input('id', 0)]) ?? throw new HttpError(404, 'This entry no longer exists.');
        if (!ResourceController::mayChange($type, $row)) throw new HttpError(403, 'This is on the website, and your role can only change drafts. Ask somebody who can publish.');
        $seo = json_decode((string) $row['seo'], true) ?: []; $was = array_intersect_key($seo, ['og_image' => 1, 'share_focus' => 1]);
        if (array_key_exists('og_image', $r->body())) {
            $url = $r->str('og_image', 255);
            if ($url !== '' && !DB::val("SELECT 1 FROM media WHERE url=? AND kind='image' AND is_private=0", [$url])) throw new HttpError(422, 'Choose a picture from the media library.', ['og_image' => 'Choose a picture from the media library.']);
            if ($url !== ($seo['og_image'] ?? '')) unset($seo['share_focus']); // the old place belonged to the old picture
            if ($url === '') unset($seo['og_image']); else $seo['og_image'] = $url;
        }
        if (array_key_exists('share_focus', $r->body())) {
            $from = ShareImage::source(['seo' => $seo] + $row)['url'] ?? ''; $focus = ShareImage::focus($r->input('share_focus'), $from);
            if ($focus && $from !== '') $seo['share_focus'] = $focus + ['of' => $from]; else unset($seo['share_focus']);
        }
        $now = array_intersect_key($seo, ['og_image' => 1, 'share_focus' => 1]);
        if ($now != $was) {
            DB::run("UPDATE $table SET seo=?, updated_at=updated_at WHERE id=?", [json_encode((object) $seo, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), $row['id']]);
            Audit::log('seo.update', $type, $row['id'], "Changed the picture for sharing: {$row['title']}", ['og_image' => [$was['og_image'] ?? null, $now['og_image'] ?? null], 'share_focus' => [$was['share_focus'] ?? null, $now['share_focus'] ?? null]]);
        }
        return self::discover();
    }
}
