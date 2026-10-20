<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Nilai extends Model
{
    use HasUuids;

    protected $table = 'nilais';

    protected $guarded = ['id'];

    protected $casts = [
        'mapel' => 'array',
        'ekstra' => 'array',
        'cocok_otomatis' => 'boolean',
    ];

    public function siswa(): BelongsTo
    {
        return $this->belongsTo(Siswa::class);
    }
}
