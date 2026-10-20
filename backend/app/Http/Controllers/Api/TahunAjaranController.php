<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Siswa;
use App\Models\TahunAjaran;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class TahunAjaranController extends Controller
{
    /**
     * Daftar tahun masuk / tahun ajaran dari database (terbaru di atas).
     * Tahun yang dipakai siswa tapi belum tercatat di tabel tahun_ajarans tetap ikut tampil.
     */
    public function index()
    {
        return response()->json(['data' => self::daftar()]);
    }

    public function store(Request $request)
    {
        $data = $request->validate(
            ['tahunMulai' => ['required', 'integer', 'min:1990', 'max:2100', Rule::unique('tahun_ajarans', 'tahun_mulai')]],
            [
                'tahunMulai.unique' => 'Tahun ajaran tersebut sudah ada.',
                'tahunMulai.min' => 'Tahun tidak valid.',
                'tahunMulai.max' => 'Tahun tidak valid.',
            ]
        );

        TahunAjaran::create(['tahun_mulai' => $data['tahunMulai']]);

        $baru = collect(self::daftar())->firstWhere('tahunMulai', (int) $data['tahunMulai']);
        return response()->json(['data' => $baru], 201);
    }

    private static function daftar(): array
    {
        $jumlahPerTahun = Siswa::query()->whereNotNull('tahun_masuk')
            ->selectRaw('tahun_masuk, count(*) as total')->groupBy('tahun_masuk')->pluck('total', 'tahun_masuk');

        return TahunAjaran::pluck('tahun_mulai')
            ->merge($jumlahPerTahun->keys())
            ->map(fn ($t) => (int) $t)
            ->unique()->sortDesc()->values()
            ->map(fn (int $t) => [
                'tahunMulai' => $t,
                'label' => TahunAjaran::label($t),
                'angkatan' => substr((string) $t, -2),
                'jumlahSiswa' => (int) ($jumlahPerTahun[$t] ?? 0),
            ])->all();
    }
}
