<?php
declare(strict_types=1);

namespace App\Services;

final class Csv
{
    /** Streams rows as CSV. Cells that a spreadsheet would run as a formula are neutralised. */
    public static function send(string $name, array $rows): never
    {
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="' . $name . '-' . date('Y-m-d') . '.csv"');
        header('Cache-Control: no-store');
        $out = fopen('php://output', 'w');
        fwrite($out, "\xEF\xBB\xBF");
        if ($rows) fputcsv($out, array_keys($rows[0]), escape: '');
        foreach ($rows as $row) fputcsv($out, array_map(static fn($v) => is_string($v) && preg_match('/^[=+\-@\t\r]/', $v) && !is_numeric($v) ? "'" . $v : $v, $row), escape: '');
        exit;
    }
}
