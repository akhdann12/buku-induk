<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Siswa extends Model
{
    use HasFactory, HasUuids;

    protected $guarded = ['id'];

    protected $casts = [
        'tanggal_lahir' => 'date:Y-m-d',
        'tanggal_diterima_baru' => 'date:Y-m-d',
        'tanggal_diterima_pindahan' => 'date:Y-m-d',
        'tanggal_tes_iq' => 'date:Y-m-d',
        'tamat_tanggal' => 'date:Y-m-d',
        'tanggal_pindah_keluar' => 'date:Y-m-d',
        'putus_sekolah_tanggal' => 'date:Y-m-d',
        'diterima_sebagai_pindahan' => 'boolean',
        'riwayat_penyakit' => 'array',
        'ayah' => 'array',
        'ibu' => 'array',
        'wali' => 'array',
        'kepribadian' => 'array',
        'beasiswa' => 'array',
        'kehadiran' => 'array',
        'riwayat_kelas' => 'array',
    ];

    /**
     * Kolom yang dianggap wajib lengkap untuk perhitungan persentase kelengkapan
     * buku induk. Dipakai oleh accessor `kelengkapan` di bawah, sejalan dengan
     * REQUIRED_FIELD_PATHS di frontend (src/types/siswa.ts).
     */
    public const KOLOM_WAJIB = [
        'nama_lengkap', 'jenis_kelamin', 'tempat_lahir', 'tanggal_lahir', 'agama',
        'kewarganegaraan', 'anak_ke', 'nisn', 'alamat', 'tinggal_dengan',
        'golongan_darah', 'asal_smp', 'tanggal_no_ijazah_smp', 'kelas', 'jurusan',
    ];

    public function nilai(): HasMany
    {
        return $this->hasMany(Nilai::class);
    }

    /** Daftar kolom wajib yang masih kosong, dipakai untuk indikator "kolom mana yang perlu dilengkapi". */
    public function getKolomKosongAttribute(): array
    {
        $kosong = [];
        foreach (self::KOLOM_WAJIB as $kolom) {
            if (blank($this->{$kolom})) {
                $kosong[] = $kolom;
            }
        }

        // Nama & pekerjaan ayah/ibu disimpan sebagai JSON, dicek terpisah
        $ayah = $this->ayah ?? [];
        $ibu = $this->ibu ?? [];
        if (blank($ayah['nama'] ?? null)) $kosong[] = 'ayah.nama';
        if (blank($ayah['pekerjaan'] ?? null)) $kosong[] = 'ayah.pekerjaan';
        if (blank($ibu['nama'] ?? null)) $kosong[] = 'ibu.nama';
        if (blank($ibu['pekerjaan'] ?? null)) $kosong[] = 'ibu.pekerjaan';

        return $kosong;
    }

    public function getPersenKelengkapanAttribute(): int
    {
        $total = count(self::KOLOM_WAJIB) + 4; // +4 untuk ayah/ibu nama+pekerjaan
        $kosong = count($this->kolom_kosong);
        return (int) round((($total - $kosong) / $total) * 100);
    }
}
