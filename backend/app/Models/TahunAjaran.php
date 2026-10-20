<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TahunAjaran extends Model
{
    protected $table = 'tahun_ajarans';

    protected $guarded = ['id'];

    public static function label(int $tahunMulai): string
    {
        return $tahunMulai . '/' . ($tahunMulai + 1);
    }
}
