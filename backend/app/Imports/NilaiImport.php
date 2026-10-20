<?php

namespace App\Imports;

use Maatwebsite\Excel\Concerns\ToCollection;
use Maatwebsite\Excel\Concerns\WithHeadingRow;
use Maatwebsite\Excel\Concerns\WithCalculatedFormulas;
use Illuminate\Support\Collection;

class NilaiImport implements ToCollection, WithHeadingRow, WithCalculatedFormulas
{
    public Collection $rows;
    public array $headers = [];

    public function collection(Collection $rows): void
    {
        $this->rows = $rows->map(fn ($row) => $row->toArray());
        if ($this->rows->isNotEmpty()) {
            $this->headers = array_keys($this->rows->first());
        }
    }
}
