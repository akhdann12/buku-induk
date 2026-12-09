<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Pengaturan;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Menyimpan susunan mata pelajaran template nilai per angkatan + tingkat + jurusan + semester,
 * supaya kelas lain di tingkat yang sama bisa memakainya sebagai rekomendasi.
 * Disimpan di tabel key-value `pengaturans` (kunci 'template_mapel'), jadi tidak perlu migrasi baru.
 */
class TemplateMapelController extends Controller
{
    private const KUNCI = 'template_mapel';

    public function show()
    {
        $baris = Pengaturan::find(self::KUNCI);
        return response()->json(['data' => $baris?->nilai ?? (object) []]);
    }

    public function update(Request $request)
    {
        $data = $request->validate([
            'kunci' => 'required|string|max:100',
            'angkatan' => 'required|integer',
            'tingkat' => 'required|in:X,XI,XII',
            'jurusan' => 'required|string|max:50',
            'semester' => 'required|integer|min:1|max:6',
            'mapel' => 'required|array|min:1|max:60',
            'mapel.*' => 'required|string|max:150',
        ]);

        $hasil = DB::transaction(function () use ($data) {
            $baris = Pengaturan::lockForUpdate()->find(self::KUNCI);
            $semua = $baris?->nilai ?? [];
            $semua[$data['kunci']] = [
                'angkatan' => $data['angkatan'],
                'tingkat' => $data['tingkat'],
                'jurusan' => $data['jurusan'],
                'semester' => $data['semester'],
                'mapel' => array_values($data['mapel']),
                'diperbarui' => now()->toIso8601String(),
            ];
            Pengaturan::updateOrCreate(['kunci' => self::KUNCI], ['nilai' => $semua]);
            return $semua;
        });

        return response()->json(['data' => $hasil]);
    }
}
