<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Laravel\Sanctum\HasApiTokens;

/**
 * Kode akses sekali-buat untuk pengawas dari luar sekolah.
 * Berlaku 24 jam sejak dibuat, setelah itu tidak bisa dipakai login lagi
 * (token sesi yang sudah terbit juga ikut mati di waktu yang sama).
 */
class KodePengawas extends Model
{
    use HasApiTokens;

    public const MASA_BERLAKU_JAM = 24;
    private const HURUF = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // tanpa 0/O/1/I supaya tidak salah baca

    protected $table = 'kode_pengawas';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'expires_at' => 'datetime',
            'dicabut_at' => 'datetime',
            'terakhir_login_at' => 'datetime',
        ];
    }

    public function pembuat(): BelongsTo
    {
        return $this->belongsTo(User::class, 'dibuat_oleh');
    }

    public function peran(): string
    {
        return 'pengawas';
    }

    public function masihBerlaku(): bool
    {
        return $this->dicabut_at === null && $this->expires_at->isFuture();
    }

    /** aktif | kedaluwarsa | dicabut */
    public function statusKode(): string
    {
        if ($this->dicabut_at !== null) return 'dicabut';
        return $this->expires_at->isFuture() ? 'aktif' : 'kedaluwarsa';
    }

    public static function buatKodeBaru(): string
    {
        do {
            $kode = 'PGW-' . self::acak(4) . '-' . self::acak(4);
        } while (self::where('kode', $kode)->exists());
        return $kode;
    }

    /** Rapikan ketikan pengawas: huruf besar, boleh tanpa strip / ada spasi. */
    public static function normalisasi(string $input): string
    {
        $bersih = preg_replace('/[^A-Z0-9]/', '', strtoupper($input)) ?? '';
        if (str_starts_with($bersih, 'PGW') && strlen($bersih) === 11) {
            return 'PGW-' . substr($bersih, 3, 4) . '-' . substr($bersih, 7, 4);
        }
        return strtoupper(trim($input));
    }

    private static function acak(int $panjang): string
    {
        $hasil = '';
        $maks = strlen(self::HURUF) - 1;
        for ($i = 0; $i < $panjang; $i++) {
            $hasil .= self::HURUF[random_int(0, $maks)];
        }
        return $hasil;
    }
}
