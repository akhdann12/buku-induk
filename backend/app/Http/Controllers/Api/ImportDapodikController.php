<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Imports\DapodikImport;
use App\Models\ImportBatch;
use App\Models\Siswa;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Maatwebsite\Excel\Facades\Excel;

class ImportDapodikController extends Controller
{
    /**
     * Kemungkinan nama kolom di file Excel Dapodik untuk tiap field siswa.
     * maatwebsite/excel (WithHeadingRow) otomatis mengubah header jadi
     * snake_case huruf kecil, jadi alias di bawah juga ditulis begitu.
     * Kalau format ekspor Dapodik sekolah lain beda, tinggal tambah alias
     * baru di array masing-masing field.
     */
    private const ALIAS_KOLOM = [
        'nisn' => ['nisn'],
        'nomor_induk' => ['nis', 'nipd', 'nomor_induk', 'no_induk'],
        'nama_lengkap' => ['nama_peserta_didik', 'nama_siswa', 'nama_lengkap', 'nama'],
        'nama_panggilan' => ['nama_panggilan', 'panggilan'],
        'jenis_kelamin' => ['jenis_kelamin', 'jk', 'gender'],
        'tempat_lahir' => ['tempat_lahir'],
        'tanggal_lahir' => ['tanggal_lahir', 'tgl_lahir'],
        'agama' => ['agama'],
        'kewarganegaraan' => ['kewarganegaraan', 'wni'],
        'anak_ke' => ['anak_ke', 'anak_keberapa'],
        'bahasa_sehari_hari' => ['bahasa_sehari_hari', 'bahasa'],
        'alamat' => ['alamat', 'alamat_jalan', 'alamat_peserta_didik'],
        'no_telepon' => ['no_telepon', 'no_hp', 'nomor_hp', 'telepon', 'no_tlp'],
        'asal_smp' => ['asal_sekolah', 'sekolah_asal', 'nama_sekolah_asal', 'asal_smp'],
        'kelas' => ['rombel', 'kelas', 'nama_rombel'],
        'jurusan' => ['jurusan', 'kompetensi_keahlian', 'program_keahlian', 'prodi'],
    ];

    /**
     * Langkah 1-2 wizard: unggah file Dapodik, kembalikan hasil pemisahan
     * siswa baru vs siswa lama. Belum disimpan ke database di sini.
     */
    public function preview(Request $request)
    {
        $request->validate(['file' => 'required|file|mimes:xlsx,xls,csv']);

        $import = new DapodikImport();
        Excel::import($import, $request->file('file'));

        $siswaBaru = [];
        $siswaLama = [];

        foreach ($import->rows as $baris) {
            $atribut = $this->petakanBaris($baris);

            if (blank($atribut['nama_lengkap'] ?? null)) {
                continue; // lewati baris kosong/rusak
            }

            $existing = !empty($atribut['nisn'])
                ? Siswa::where('nisn', $atribut['nisn'])->first()
                : null;

            if ($existing) {
                $perubahan = [];
                foreach ($atribut as $key => $value) {
                    if ((string) ($existing->{$key} ?? '') !== (string) $value) {
                        $perubahan[] = $key;
                    }
                }
                $siswaLama[] = [
                    'existingId' => $existing->id,
                    'existing' => $existing->toArray(),
                    'incoming' => $atribut,
                    'perubahan' => $perubahan,
                ];
            } else {
                // Kelas & jurusan sudah pasti dari Dapodik, jadi siswa baru langsung aktif
                // tanpa perlu tahap verifikasi/pemilihan kelas manual oleh operator TU.
                $siswaBaru[] = array_merge($atribut, [
                    'id' => (string) Str::uuid(),
                    'status' => 'aktif',
                    'asalData' => 'dapodik_baru',
                ]);
            }
        }

        return response()->json([
            'jumlahBarisFile' => $import->rows->count(),
            'siswaBaru' => $siswaBaru,
            'siswaLama' => $siswaLama,
        ]);
    }

    /**
     * Langkah 3 wizard: simpan hasil yang sudah ditinjau & diberi kelas oleh
     * operator TU. Body JSON:
     * {
     *   "namaFile": "dapodik_export_2026.xlsx",
     *   "siswaBaru": [ {"id": "...", "namaLengkap": "...", "kelas": "X TKJ 1", ...}, ... ],
     *   "siswaLamaDiterima": [ {"id": "...", ...atribut yang diperbarui...}, ... ]
     * }
     */
    public function konfirmasi(Request $request)
    {
        $request->validate([
            'siswaBaru' => 'array',
            'siswaLamaDiterima' => 'array',
        ]);

        $jumlahBaru = 0;
        $jumlahLama = 0;

        DB::transaction(function () use ($request, &$jumlahBaru, &$jumlahLama) {
            foreach ($request->input('siswaBaru', []) as $data) {
                $siswa = Siswa::updateOrCreate(
                    ['id' => $data['id'] ?? (string) Str::uuid()],
                    [
                        'nama_lengkap' => $data['namaLengkap'] ?? '',
                        'nisn' => $data['nisn'] ?? null,
                        'nomor_induk' => $data['nomorInduk'] ?? null,
                        'nama_panggilan' => $data['namaPanggilan'] ?? null,
                        'jenis_kelamin' => $data['jenisKelamin'] ?? null,
                        'tempat_lahir' => $data['tempatLahir'] ?? null,
                        'tanggal_lahir' => $data['tanggalLahir'] ?: null,
                        'agama' => $data['agama'] ?? null,
                        'kewarganegaraan' => $data['kewarganegaraan'] ?? null,
                        'asal_smp' => $data['asalSmp'] ?? null,
                        'alamat' => $data['alamat'] ?? null,
                        'no_telepon' => $data['noTelepon'] ?? null,
                        'kelas' => $data['kelas'] ?? null,
                        'jurusan' => $data['jurusan'] ?? null,
                        'tahun_masuk' => $data['tahunMasuk'] ?? null,
                        'status' => 'aktif',
                        'asal_data' => 'dapodik_baru',
                    ]
                );
                $jumlahBaru++;
            }

            foreach ($request->input('siswaLamaDiterima', []) as $data) {
                if (empty($data['existingId']) && empty($data['id'])) continue;
                $siswa = Siswa::find($data['existingId'] ?? $data['id']);
                if (!$siswa) continue;

                $incoming = $data['incoming'] ?? $data;
                $siswa->update(array_filter([
                    'nomor_induk' => $incoming['nomor_induk'] ?? null,
                    'nama_lengkap' => $incoming['nama_lengkap'] ?? null,
                    'alamat' => $incoming['alamat'] ?? null,
                    'no_telepon' => $incoming['no_telepon'] ?? null,
                    'kelas' => $incoming['kelas'] ?? null,
                ], fn ($v) => $v !== null));
                $jumlahLama++;
            }

            ImportBatch::create([
                'id' => (string) Str::uuid(),
                'nama_file' => $request->input('namaFile', '-'),
                'jenis' => 'dapodik',
                'jumlah_baru' => $jumlahBaru,
                'jumlah_lama' => $jumlahLama,
            ]);
        });

        return response()->json(['jumlahBaru' => $jumlahBaru, 'jumlahLama' => $jumlahLama]);
    }

    /** Cocokkan satu baris Excel ke nama-nama kolom yang dikenal di ALIAS_KOLOM. */
    private function petakanBaris(array $baris): array
    {
        $hasil = [];
        foreach (self::ALIAS_KOLOM as $field => $alias) {
            foreach ($alias as $namaKolomFile) {
                if (array_key_exists($namaKolomFile, $baris) && trim((string) $baris[$namaKolomFile]) !== '') {
                    $nilai = trim((string) $baris[$namaKolomFile]);
                    $hasil[$field] = $field === 'jenis_kelamin' ? $this->normalisasiJenisKelamin($nilai) : $nilai;
                    break;
                }
            }
        }
        return $hasil;
    }

    private function normalisasiJenisKelamin(string $raw): string
    {
        $v = strtoupper(trim($raw));
        if (in_array($v, ['L', 'LAKI-LAKI', 'LAKI LAKI', 'M', 'PRIA'], true)) return 'Laki-laki';
        if (in_array($v, ['P', 'PEREMPUAN', 'F', 'WANITA'], true)) return 'Perempuan';
        return '';
    }
}
