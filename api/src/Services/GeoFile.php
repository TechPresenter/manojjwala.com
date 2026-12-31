<?php
declare(strict_types=1);

namespace App\Services;

/** Finds country, state and city of an address in a MaxMind DB file (.mmdb), such as the free "IP to City Lite" of DB-IP. */
final class GeoFile
{
    private const MARK = "\xAB\xCD\xEFMaxMind.com";
    /** @var resource */
    private $file;
    private int $nodes; private int $bits; private int $data; private int $size; private array $meta; private ?int $v4 = null;

    public static function path(): string
    {
        return API_ROOT . '/storage/geo/city.mmdb';
    }

    /** @return array{country:?string,region:?string,city:?string}|null null when no file is installed or nothing is known */
    public static function find(string $ip): ?array
    {
        static $db = false;
        if ($db === false) { try { $db = is_file(self::path()) ? new self(self::path()) : null; } catch (\Throwable $e) { error_log("geo: {$e->getMessage()}"); $db = null; } }
        if (!$db) return null;
        try { $x = $db->get($ip); } catch (\Throwable) { return null; }
        if (!is_array($x)) return null;
        $name = static fn(mixed $v) => is_array($v) ? (mb_substr((string) ($v['names']['en'] ?? ''), 0, 80) ?: null) : null;
        // DB-IP writes districts into the city name: "Ranchi (Doranda)".
        $city = $name($x['city'] ?? null);
        return ['country' => preg_match('/^[A-Z]{2}$/', (string) ($x['country']['iso_code'] ?? '')) ? $x['country']['iso_code'] : null, 'region' => $name($x['subdivisions'][0] ?? null), 'city' => $city === null ? null : (trim((string) preg_replace('/\s*\(.*$/', '', $city)) ?: null)];
    }

    public function __construct(string $path)
    {
        $this->file = fopen($path, 'rb') ?: throw new \RuntimeException('The file cannot be opened.');
        $this->size = (int) filesize($path);
        $tail = min($this->size, 131072);
        fseek($this->file, -$tail, SEEK_END); $end = (string) fread($this->file, $tail);
        $at = strrpos($end, self::MARK);
        if ($at === false) throw new \RuntimeException('This is not an MMDB file.');
        $this->data = $this->size - $tail + $at + strlen(self::MARK);
        [$this->meta] = $this->decode($this->data);
        $this->nodes = (int) ($this->meta['node_count'] ?? 0); $this->bits = (int) ($this->meta['record_size'] ?? 0);
        if (!$this->nodes || !in_array($this->bits, [24, 28, 32], true)) throw new \RuntimeException('This MMDB file cannot be read.');
        $this->data = $this->nodes * intdiv($this->bits, 4) + 16;
    }

    public function about(): array
    {
        return ['type' => (string) ($this->meta['database_type'] ?? ''), 'made' => date('Y-m-d', (int) ($this->meta['build_epoch'] ?? 0)), 'bytes' => $this->size];
    }

    private function read(int $at, int $n): string
    {
        if ($n === 0) return '';
        fseek($this->file, $at); $s = (string) fread($this->file, $n);
        while (strlen($s) < $n && !feof($this->file)) $s .= (string) fread($this->file, $n - strlen($s));
        return strlen($s) === $n ? $s : throw new \RuntimeException('The file is damaged.');
    }

    private function child(int $node, int $bit): int
    {
        $b = array_values(unpack('C*', $this->read($node * intdiv($this->bits, 4), intdiv($this->bits, 4))));
        return match ($this->bits) {
            24 => $bit ? $b[3] << 16 | $b[4] << 8 | $b[5] : $b[0] << 16 | $b[1] << 8 | $b[2],
            28 => $bit ? ($b[3] & 15) << 24 | $b[4] << 16 | $b[5] << 8 | $b[6] : ($b[3] >> 4) << 24 | $b[0] << 16 | $b[1] << 8 | $b[2],
            default => $bit ? $b[4] << 24 | $b[5] << 16 | $b[6] << 8 | $b[7] : $b[0] << 24 | $b[1] << 16 | $b[2] << 8 | $b[3],
        };
    }

    public function get(string $ip): mixed
    {
        $raw = @inet_pton($ip);
        if ($raw === false) return null;
        $node = 0;
        if (strlen($raw) === 4 && ($this->meta['ip_version'] ?? 4) == 6) {
            if ($this->v4 === null) { for ($i = 0; $i < 96 && $node < $this->nodes; $i++) $node = $this->child($node, 0); $this->v4 = $node; }
            $node = $this->v4;
        }
        for ($i = 0, $n = strlen($raw) * 8; $i < $n && $node < $this->nodes; $i++) $node = $this->child($node, (ord($raw[$i >> 3]) >> (7 - ($i & 7))) & 1);
        return $node <= $this->nodes ? null : $this->decode($this->data + $node - $this->nodes - 16)[0];
    }

    /** @return array{0:mixed,1:int} the value, and where the next one starts */
    private function decode(int $at, int $depth = 0): array
    {
        if ($depth > 24) throw new \RuntimeException('The file is damaged.');
        $c = ord($this->read($at++, 1)); $type = $c >> 5;
        if ($type === 1) { // a pointer
            $s = ($c >> 3) & 3; $b = array_values(unpack('C*', $this->read($at, $s + 1))); $at += $s + 1;
            $to = match ($s) { 0 => ($c & 7) << 8 | $b[0], 1 => (($c & 7) << 16 | $b[0] << 8 | $b[1]) + 2048, 2 => (($c & 7) << 24 | $b[0] << 16 | $b[1] << 8 | $b[2]) + 526336, default => $b[0] << 24 | $b[1] << 16 | $b[2] << 8 | $b[3] };
            return [$this->decode($this->data + $to, $depth + 1)[0], $at];
        }
        if ($type === 0) $type = 7 + ord($this->read($at++, 1));
        $n = $c & 31;
        if ($n >= 29) { $more = $n - 28; $v = 0; foreach (unpack('C*', $this->read($at, $more)) as $x) $v = $v << 8 | $x; $at += $more; $n = [29 => 29, 30 => 285, 31 => 65821][$n] + $v; }
        if ($type === 7) { $map = []; for ($i = 0; $i < $n; $i++) { [$k, $at] = $this->decode($at, $depth + 1); [$map[(string) $k], $at] = $this->decode($at, $depth + 1); } return [$map, $at]; }
        if ($type === 11) { $list = []; for ($i = 0; $i < $n; $i++) [$list[], $at] = $this->decode($at, $depth + 1); return [$list, $at]; }
        if ($type === 14) return [$n > 0, $at];
        $s = $this->read($at, $n); $at += $n;
        return [match ($type) {
            2, 4 => $s, 3 => unpack('E', $s)[1], 15 => unpack('G', $s)[1],
            5, 6, 9 => array_reduce($n ? array_values(unpack('C*', $s)) : [], static fn($v, $x) => $v << 8 | $x, 0),
            8 => $n === 4 ? unpack('l', strrev($s))[1] : array_reduce($n ? array_values(unpack('C*', $s)) : [], static fn($v, $x) => $v << 8 | $x, 0),
            default => bin2hex($s),
        }, $at];
    }
}
