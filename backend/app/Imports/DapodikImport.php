<?php

namespace App\Imports;

use Maatwebsite\Excel\Concerns\ToCollection;
use Maatwebsite\Excel\Concerns\WithHeadingRow;
use Illuminate\Support\Collection;

/**
 * Membaca sheet pertama file Dapodik. WithHeadingRow otomatis menormalkan baris
 * header (huruf kecil semua, spasi -> underscore) sehingga cocok dengan alias
 * di config/dapodik.php.
 *
 * Butuh package: composer require maatwebsite/excel
 */
class DapodikImport implements ToCollection, WithHeadingRow
{
    public Collection $rows;

    public function collection(Collection $rows): void
    {
        $this->rows = $rows->map(fn ($row) => $row->toArray());
    }
}
