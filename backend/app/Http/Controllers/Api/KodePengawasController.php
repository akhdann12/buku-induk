<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\KodePengawas;
use Illuminate\Http\Request;

/** Super Admin membuat / mencabut kode login pengawas luar. */
class KodePengawasController extends Controller
{
    public function index()
    {
        $daftar = KodePengawas::with('pembuat:id,name')->orderByDesc('created_at')->limit(200)->get();
        return response()->json(['data' => $daftar->map(fn (KodePengawas $k) => self::bentuk($k))->values()]);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'nama' => 'required|string|max:150',
            'keterangan' => 'nullable|string|max:255',
        ]);

        $kode = KodePengawas::create([
            'kode' => KodePengawas::buatKodeBaru(),
            'nama' => $data['nama'],
            'keterangan' => $data['keterangan'] ?? null,
            'dibuat_oleh' => $request->user()->id,
            'expires_at' => now()->addHours(KodePengawas::MASA_BERLAKU_JAM),
        ]);

        return response()->json(['data' => self::bentuk($kode->load('pembuat:id,name'))], 201);
    }

    /** Matikan kode sebelum 24 jam habis; sesi pengawas yang sedang terbuka ikut diputus. */
    public function cabut(string $id)
    {
        $kode = KodePengawas::findOrFail($id);
        if ($kode->dicabut_at === null) {
            $kode->forceFill(['dicabut_at' => now()])->save();
        }
        $kode->tokens()->delete();
        return response()->json(['data' => self::bentuk($kode->fresh('pembuat:id,name'))]);
    }

    public function destroy(string $id)
    {
        $kode = KodePengawas::findOrFail($id);
        $kode->tokens()->delete();
        $kode->delete();
        return response()->noContent();
    }

    private static function bentuk(KodePengawas $k): array
    {
        return [
            'id' => (string) $k->id,
            'kode' => $k->kode,
            'nama' => $k->nama,
            'keterangan' => $k->keterangan,
            'status' => $k->statusKode(),
            'dibuatOleh' => $k->pembuat?->name,
            'dibuatPada' => optional($k->created_at)->toIso8601String(),
            'kedaluwarsa' => $k->expires_at->toIso8601String(),
            'terakhirLogin' => optional($k->terakhir_login_at)->toIso8601String(),
            'jumlahLogin' => (int) $k->jumlah_login,
        ];
    }
}
