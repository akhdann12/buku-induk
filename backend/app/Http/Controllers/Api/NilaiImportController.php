<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Imports\NilaiImport;
use App\Models\ImportBatch;
use App\Models\Nilai;
use App\Models\Siswa;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Maatwebsite\Excel\Facades\Excel;

class NilaiImportController extends Controller
{
    private const AMBANG_KEMIRIPAN_NAMA = 0.82;
    private const KOLOM_BUKAN_MAPEL = ['nama', 'nama_siswa', 'nama_peserta_didik', 'nisn', 'nis', 'no', 'kelas', 'rombel'];

    /** Unggah file nilai, kembalikan hasil pencocokan tiap baris ke siswa (belum disimpan). */
    public function preview(Request $request)
    {
        $request->validate(['file' => 'required|file|mimes:xlsx,xls,csv']);

        $import = new NilaiImport();
        Excel::import($import, $request->file('file'));

        $daftarSiswa = Siswa::all();
        $kolomNama = collect($import->headers)->first(fn ($h) => in_array($h, ['nama', 'nama_siswa', 'nama_peserta_didik']));
        $kolomNisn = collect($import->headers)->first(fn ($h) => $h === 'nisn');
        $kolomMapel = collect($import->headers)->reject(fn ($h) => in_array($h, self::KOLOM_BUKAN_MAPEL))->values();

        $hasil = $import->rows->map(function ($row, $i) use ($kolomNama, $kolomNisn, $kolomMapel, $daftarSiswa) {
            $nama = $kolomNama ? trim((string) ($row[$kolomNama] ?? '')) : '';
            $nisn = $kolomNisn ? trim((string) ($row[$kolomNisn] ?? '')) : null;

            $mapel = $kolomMapel
                ->filter(fn ($kolom) => trim((string) ($row[$kolom] ?? '')) !== '')
                ->map(fn ($kolom) => ['mapel' => $kolom, 'nilai' => trim((string) $row[$kolom])])
                ->values();

            $cocok = $this->cariSiswaPalingCocok($nama, $nisn, $daftarSiswa);

            return [
                'rowIndex' => $i,
                'namaDiFile' => $nama,
                'nisnDiFile' => $nisn,
                'mapel' => $mapel,
                'siswaId' => optional($cocok['match'])->id,
                'siswaNama' => optional($cocok['match'])->nama_lengkap,
                'score' => round($cocok['score'], 2),
                'method' => $cocok['method'],
            ];
        });

        return response()->json(['baris' => $hasil->values()]);
    }

    /**
     * Simpan nilai untuk setiap baris yang sudah dicocokkan (atau dikoreksi
     * manual oleh operator di frontend). Body JSON:
     * {
     *   "namaFile": "nilai_x_tkj1_ganjil.xlsx",
     *   "kelas": "X TKJ 1", "semester": "Ganjil", "tahunAjaran": "2026/2027",
     *   "baris": [ {"siswaId": "...", "mapel": [{"mapel": "Matematika", "nilai": "88"}], "cocokOtomatis": true}, ... ]
     * }
     */
    public function konfirmasi(Request $request)
    {
        $request->validate([
            'kelas' => 'required|string',
            'semester' => 'required|string',
            'tahunAjaran' => 'required|string',
            'baris' => 'required|array',
        ]);

        $disimpan = 0;

        DB::transaction(function () use ($request, &$disimpan) {
            foreach ($request->input('baris') as $baris) {
                if (empty($baris['siswaId'])) continue;

                Nilai::updateOrCreate(
                    [
                        'siswa_id' => $baris['siswaId'],
                        'kelas' => $request->input('kelas'),
                        'semester' => $request->input('semester'),
                        'tahun_ajaran' => $request->input('tahunAjaran'),
                    ],
                    [
                        'id' => (string) Str::uuid(),
                        'mapel' => $baris['mapel'] ?? [],
                        'sumber_file' => $request->input('namaFile'),
                        'cocok_otomatis' => $baris['cocokOtomatis'] ?? false,
                    ]
                );
                $disimpan++;
            }

            ImportBatch::create([
                'id' => (string) Str::uuid(),
                'nama_file' => $request->input('namaFile', '-'),
                'jenis' => 'nilai',
                'jumlah_baru' => $disimpan,
            ]);
        });

        return response()->json(['disimpan' => $disimpan]);
    }

    /**
     * Cari siswa yang paling cocok untuk satu baris nilai.
     * Prioritas: NISN persis -> nama persis -> nama paling mirip (pakai
     * fungsi bawaan PHP levenshtein()) di atas ambang batas kemiripan.
     *
     * @param Collection<int, Siswa> $daftarSiswa
     */
    private function cariSiswaPalingCocok(string $namaDiFile, ?string $nisnDiFile, Collection $daftarSiswa): array
    {
        if ($nisnDiFile) {
            $cocokNisn = $daftarSiswa->firstWhere('nisn', trim($nisnDiFile));
            if ($cocokNisn) {
                return ['match' => $cocokNisn, 'score' => 1.0, 'method' => 'nisn'];
            }
        }

        $namaFileBersih = $this->bersihkanNama($namaDiFile);
        $terbaik = null;
        $skorTerbaik = 0.0;

        foreach ($daftarSiswa as $siswa) {
            $namaSiswaBersih = $this->bersihkanNama($siswa->nama_lengkap);
            if ($namaFileBersih === '' || $namaSiswaBersih === '') continue;

            if ($namaFileBersih === $namaSiswaBersih) {
                return ['match' => $siswa, 'score' => 1.0, 'method' => 'nama_exact'];
            }

            $jarak = levenshtein($namaFileBersih, $namaSiswaBersih);
            $panjangMax = max(strlen($namaFileBersih), strlen($namaSiswaBersih));
            $skor = 1 - ($jarak / $panjangMax);

            if ($skor > $skorTerbaik) {
                $skorTerbaik = $skor;
                $terbaik = $siswa;
            }
        }

        if ($terbaik && $skorTerbaik >= self::AMBANG_KEMIRIPAN_NAMA) {
            return ['match' => $terbaik, 'score' => $skorTerbaik, 'method' => 'nama_mirip'];
        }
        return ['match' => null, 'score' => $skorTerbaik, 'method' => 'tidak_ditemukan'];
    }

    /** Samakan format nama supaya "Ahmad  Fauzi" vs "ahmad fauzi" dianggap sama. */
    private function bersihkanNama(string $raw): string
    {
        $v = mb_strtolower(trim($raw));
        $v = preg_replace('/[^a-z0-9\s]/', '', $v) ?? $v;
        $v = preg_replace('/\s+/', ' ', $v) ?? $v;
        return trim($v);
    }
}
