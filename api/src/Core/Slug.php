<?php
declare(strict_types=1);

namespace App\Core;

/** URL slugs, with Devanagari transliterated so Hindi titles get readable Latin URLs. */
final class Slug
{
    private const VOWELS = ['अ'=>'a','आ'=>'aa','इ'=>'i','ई'=>'ee','उ'=>'u','ऊ'=>'oo','ऋ'=>'ri','ए'=>'e','ऐ'=>'ai','ओ'=>'o','औ'=>'au','ऑ'=>'o','ॲ'=>'a'];
    private const MATRAS = ['ा'=>'a','ि'=>'i','ी'=>'i','ु'=>'u','ू'=>'u','ृ'=>'ri','े'=>'e','ै'=>'ai','ो'=>'o','ौ'=>'au','ॉ'=>'o','ॅ'=>'e'];
    private const CONSONANTS = ['क'=>'k','ख'=>'kh','ग'=>'g','घ'=>'gh','ङ'=>'n','च'=>'ch','छ'=>'chh','ज'=>'j','झ'=>'jh','ञ'=>'n','ट'=>'t','ठ'=>'th','ड'=>'d','ढ'=>'dh','ण'=>'n','त'=>'t','थ'=>'th','द'=>'d','ध'=>'dh','न'=>'n','प'=>'p','फ'=>'ph','ब'=>'b','भ'=>'bh','म'=>'m','य'=>'y','र'=>'r','ल'=>'l','व'=>'v','श'=>'sh','ष'=>'sh','स'=>'s','ह'=>'h','ळ'=>'l'];

    public static function make(string $text): string
    {
        $chars = preg_split('//u', $text, -1, PREG_SPLIT_NO_EMPTY) ?: [];
        $out = '';
        $count = count($chars);
        for ($i = 0; $i < $count; $i++) {
            $char = $chars[$i];
            if (isset(self::CONSONANTS[$char])) {
                $next = $chars[$i + 1] ?? '';
                if ($next === '़') $next = $chars[++$i + 1] ?? '';
                $out .= self::CONSONANTS[$char];
                if (isset(self::MATRAS[$next])) { $out .= self::MATRAS[$next]; $i++; }
                elseif ($next === '्') $i++;
                elseif ($next !== '' && preg_match('/\p{Devanagari}/u', $next)) $out .= 'a'; // inherent vowel, dropped at word end
            } elseif (isset(self::VOWELS[$char])) $out .= self::VOWELS[$char];
            elseif ($char === 'ं' || $char === 'ँ') $out .= 'n';
            elseif ($char === 'ः') $out .= 'h';
            elseif ($char >= '०' && $char <= '९') $out .= (string) (mb_ord($char) - 0x0966);
            else $out .= $char;
        }
        $out = strtolower(iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $out) ?: $out);
        $out = trim((string) preg_replace('/[^a-z0-9]+/', '-', str_replace(["'", '`'], '', $out)), '-');
        return substr($out, 0, 120) ?: 'item-' . substr(bin2hex(random_bytes(4)), 0, 6);
    }

    /** Append -2, -3 … until the slug is free in the table. */
    public static function unique(string $table, string $slug, ?int $ignoreId = null, array $scope = []): string
    {
        $base = $slug;
        for ($n = 2; ; $n++) {
            $where = ''; $params = [$slug, $ignoreId ?? 0];
            foreach ($scope as $column => $value) { $where .= ' AND ' . DB::ident($column) . '=?'; $params[] = $value; }
            if (!DB::val('SELECT id FROM ' . DB::ident($table) . " WHERE slug=? AND id<>?$where", $params)) return $slug;
            $slug = "$base-$n";
        }
    }
}
