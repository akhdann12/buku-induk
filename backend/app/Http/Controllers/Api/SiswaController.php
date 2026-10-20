<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\SiswaResource;
use App\Models\Nilai;
use App\Models\Siswa;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class SiswaController extends Controller
{
    /**
     * Peta nama field JSON (camelCase, dipakai frontend Next.js) ke nama kolom
     * database (snake_case). Kalau nanti mau nambah kolom baru di form buku
     * induk, cukup: (1) tambah kolom lewat migration baru, (2) tambah satu
     * baris di sini, (3) tambah satu baris juga di SiswaResource.php.
     */
    private const PETA_KOLOM = [
        'noUrut' => 'no_urut', 'nomorInduk' => 'nomor_induk', 'nisn' => 'nisn', 'fotoUrl' => 'foto_url',
        'namaLengkap' => 'nama_lengkap', 'namaPanggilan' => 'nama_panggilan', 'jenisKelamin' => 'jenis_kelamin',
        'tempatLahir' => 'tempat_lahir', 'tanggalLahir' => 'tanggal_lahir', 'agama' => 'agama',
        'kewarganegaraan' => 'kewarganegaraan', 'anakKe' => 'anak_ke',
        'jumlahSaudaraKandung' => 'jumlah_saudara_kandung', 'jumlahSaudaraTiri' => 'jumlah_saudara_tiri',
        'jumlahSaudaraAngkat' => 'jumlah_saudara_angkat', 'statusYatimPiatu' => 'status_yatim_piatu',
        'bahasaSehariHari' => 'bahasa_sehari_hari',
        'alamat' => 'alamat', 'noTelepon' => 'no_telepon', 'tinggalDengan' => 'tinggal_dengan',
        'jarakKeSekolah' => 'jarak_ke_sekolah', 'transportasi' => 'transportasi',
        'beratBadanMasuk' => 'berat_badan_masuk', 'beratBadanKeluar' => 'berat_badan_keluar',
        'tinggiBadanMasuk' => 'tinggi_badan_masuk', 'tinggiBadanKeluar' => 'tinggi_badan_keluar',
        'golonganDarah' => 'golongan_darah', 'riwayatPenyakit' => 'riwayat_penyakit',
        'kelainanJasmani' => 'kelainan_jasmani',
        'tanggalDiterimaBaru' => 'tanggal_diterima_baru', 'asalSmp' => 'asal_smp',
        'tanggalNoIjazahSmp' => 'tanggal_no_ijazah_smp', 'tahunNoSkhun' => 'tahun_no_skhun',
        'diterimaSebagaiPindahan' => 'diterima_sebagai_pindahan', 'tanggalDiterimaPindahan' => 'tanggal_diterima_pindahan',
        'diKelasPindahan' => 'di_kelas_pindahan', 'dariSekolahPindahan' => 'dari_sekolah_pindahan',
        'asalSmpPindahan' => 'asal_smp_pindahan', 'tanggalNoIjazahSmpPindahan' => 'tanggal_no_ijazah_smp_pindahan',
        'tahunNoSkhunPindahan' => 'tahun_no_skhun_pindahan', 'alasanPindahMasuk' => 'alasan_pindah_masuk',
        'ayah' => 'ayah', 'ibu' => 'ibu', 'wali' => 'wali',
        'iq' => 'iq', 'tanggalTesIq' => 'tanggal_tes_iq', 'kepribadian' => 'kepribadian',
        'prestasiKesenian' => 'prestasi_kesenian', 'prestasiOlahraga' => 'prestasi_olahraga',
        'prestasiKemasyarakatan' => 'prestasi_kemasyarakatan', 'prestasiPramuka' => 'prestasi_pramuka',
        'prestasiKaryaTulis' => 'prestasi_karya_tulis', 'prestasiLainnya' => 'prestasi_lainnya',
        'beasiswa' => 'beasiswa', 'kehadiran' => 'kehadiran',
        'tamatTanggal' => 'tamat_tanggal', 'tamatNoIjazah' => 'tamat_no_ijazah', 'melanjutkanKe' => 'melanjutkan_ke',
        'alamatLanjut' => 'alamat_lanjut', 'pindahSekolahKe' => 'pindah_sekolah_ke',
        'tanggalPindahKeluar' => 'tanggal_pindah_keluar', 'dariKelasKeluar' => 'dari_kelas_keluar',
        'alamatSekolahPindah' => 'alamat_sekolah_pindah', 'alasanPindahKeluar' => 'alasan_pindah_keluar',
        'putusSekolahTanggal' => 'putus_sekolah_tanggal', 'putusSekolahAlasan' => 'putus_sekolah_alasan',
        'catatanPenting' => 'catatan_penting',
        'kelas' => 'kelas', 'jurusan' => 'jurusan', 'tahunMasuk' => 'tahun_masuk', 'status' => 'status', 'asalData' => 'asal_data',
    ];

    /** Daftar semua siswa. Bisa difilter lewat query ?status=&kelas=&q= */
    public function index(Request $request)
    {
        $query = Siswa::query()->with('nilai');

        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }
        if ($request->filled('tahun_masuk')) {
            $query->where('tahun_masuk', $request->integer('tahun_masuk'));
        }
        if ($request->filled('kelas')) {
            $query->where('kelas', $request->string('kelas'));
        }
        if ($request->filled('q')) {
            $q = $request->string('q');
            $query->where(fn ($sub) => $sub->where('nama_lengkap', 'like', "%{$q}%")->orWhere('nisn', 'like', "%{$q}%"));
        }

        return SiswaResource::collection($query->orderBy('nama_lengkap')->paginate($request->integer('per_page', 50)));
    }

    /**
     * Beri NIS ke siswa satu tahun masuk. NIS selalu unik.
     * Body: { tahunMasuk: 2026, pola: "{YY}.K.{URUT3}", mode: "baru" | "ulang" }
     *  - baru  : hanya siswa yang belum punya NIS, nomor lanjut dari yang terbesar yang sudah ada.
     *  - ulang : semua siswa tahun itu dinomori ulang dari 1 sesuai urutan data masuk (urutan_masuk).
     */
    public function terapkanNis(Request $request)
    {
        $data = $request->validate([
            'tahunMasuk' => 'required|integer|min:1990|max:2100',
            'pola' => ['required', 'string', 'max:60', 'regex:/\{URUT[1-9]\}/'],
            'mode' => 'required|in:baru,ulang',
        ]);
        $tahun = (int) $data['tahunMasuk'];
        $pola = $data['pola'];

        $jumlah = DB::transaction(function () use ($tahun, $pola, $data) {
            $urutan = fn () => Siswa::where('tahun_masuk', $tahun)->orderBy('urutan_masuk')->orderBy('created_at')->orderBy('id');

            if ($data['mode'] === 'ulang') {
                $daftar = $urutan()->get();
                // Kosongkan dulu supaya penomoran ulang tidak bentrok dengan aturan unik di database.
                Siswa::where('tahun_masuk', $tahun)->update(['nomor_induk' => null]);
                $dipakai = array_flip(Siswa::whereNotNull('nomor_induk')->pluck('nomor_induk')->all());
                $urut = 0;
            } else {
                $daftar = $urutan()->where(fn ($q) => $q->whereNull('nomor_induk')->orWhere('nomor_induk', ''))->get();
                $dipakai = array_flip(Siswa::whereNotNull('nomor_induk')->where('nomor_induk', '!=', '')->pluck('nomor_induk')->all());
                $urut = self::urutTerbesar($pola, $tahun, array_keys($dipakai));
            }

            foreach ($daftar as $siswa) {
                do {
                    $urut++;
                    $nis = self::formatNis($pola, $tahun, $urut);
                } while (isset($dipakai[$nis]));
                $dipakai[$nis] = true;
                $siswa->update(['nomor_induk' => $nis]);
            }
            return $daftar->count();
        });

        return response()->json(['jumlah' => $jumlah]);
    }

    public static function formatNis(string $pola, int $tahun, int $urut): string
    {
        $nis = str_replace(['{TAHUN}', '{YY}'], [(string) $tahun, substr((string) $tahun, -2)], $pola);
        return preg_replace_callback('/\{URUT(\d)\}/', fn ($m) => str_pad((string) $urut, (int) $m[1], '0', STR_PAD_LEFT), $nis);
    }

    /** Nomor urut terbesar yang sudah terpakai oleh NIS yang cocok dengan pola dan tahun ini. */
    private static function urutTerbesar(string $pola, int $tahun, array $daftarNis): int
    {
        $bagian = preg_split('/(\{TAHUN\}|\{YY\}|\{URUT\d\})/', $pola, -1, PREG_SPLIT_DELIM_CAPTURE | PREG_SPLIT_NO_EMPTY);
        $re = '';
        foreach ($bagian as $b) {
            if ($b === '{TAHUN}') $re .= $tahun;
            elseif ($b === '{YY}') $re .= substr((string) $tahun, -2);
            elseif (preg_match('/^\{URUT\d\}$/', $b)) $re .= '(\d+)';
            else $re .= preg_quote($b, '/');
        }
        $maks = 0;
        foreach ($daftarNis as $nis) {
            if (preg_match('/^' . $re . '$/', trim((string) $nis), $m) && isset($m[1])) {
                $maks = max($maks, (int) $m[1]);
            }
        }
        return $maks;
    }

    /** Detail satu siswa beserta riwayat nilainya. */
    public function show(string $id)
    {
        $siswa = Siswa::with('nilai')->findOrFail($id);
        return new SiswaResource($siswa);
    }

    /** Buat siswa baru (dipakai form tambah manual di frontend). */
    public function store(Request $request)
    {
        $this->validasi($request);

        $atribut = $this->keAtributDatabase($request->all());
        $atribut['id'] = $atribut['id'] ?? (string) Str::uuid();
        $atribut['urutan_masuk'] = (int) Siswa::max('urutan_masuk') + 1; // urutan data masuk ke sistem

        $siswa = DB::transaction(function () use ($atribut, $request) {
            $baru = Siswa::create($atribut);
            $this->sinkronNilai($baru, $request->input('nilai', []));
            return $baru;
        });
        return new SiswaResource($siswa->load('nilai'));
    }

    /**
     * IMPOR MASSAL dari Dapodik. Menerima ratusan siswa sekaligus dan hanya memasukkan yang BELUM ada.
     *
     * Yang dulu 2 query per siswa (cek + simpan, ratusan kali) sekarang cukup beberapa query per kiriman:
     *  1. cek semua NISN yang sudah ada (satu whereIn)
     *  2. cek semua NIS yang sudah terpakai (satu whereIn)
     *  3. satu INSERT berisi semua siswa baru
     * Siswa yang NISN-nya sudah ada dilewati, bukan diubah.
     */
    public function imporMassal(Request $request)
    {
        $request->validate([
            'siswa' => 'required|array|min:1|max:500',
            'siswa.*.namaLengkap' => 'required|string|max:255',
            'siswa.*.nisn' => 'nullable|string|max:20',
            'siswa.*.nomorInduk' => 'nullable|string|max:30',
            'siswa.*.tahunMasuk' => 'nullable|integer|min:1990|max:2100',
        ]);

        $baris = collect($request->input('siswa'))->map(fn ($r) => $this->keAtributDatabase($r))->values();

        $nisnAda = array_flip(Siswa::whereIn('nisn', $baris->pluck('nisn')->filter()->unique()->all())->pluck('nisn')->all());
        $nisAda = array_flip(Siswa::whereIn('nomor_induk', $baris->pluck('nomor_induk')->filter()->unique()->all())->pluck('nomor_induk')->all());

        $dilewati = 0;
        $siap = [];
        $nisnBatch = [];
        $urutan = (int) Siswa::max('urutan_masuk');
        $sekarang = now();

        foreach ($baris as $atribut) {
            $nisn = $atribut['nisn'] ?? null;
            if ($nisn !== null && (isset($nisnAda[$nisn]) || isset($nisnBatch[$nisn]))) {
                $dilewati++; // sudah ada (di database atau dobel di kiriman yang sama)
                continue;
            }
            if ($nisn !== null) $nisnBatch[$nisn] = true;

            $nis = $atribut['nomor_induk'] ?? null;
            if ($nis !== null && isset($nisAda[$nis])) {
                $atribut['nomor_induk'] = null; // NIS bentrok: kosongkan, bisa diberi ulang lewat Pengaturan
            } elseif ($nis !== null) {
                $nisAda[$nis] = true;
            }

            $atribut['id'] = $atribut['id'] ?? (string) Str::uuid();
            $atribut['urutan_masuk'] = ++$urutan;
            $atribut['created_at'] = $sekarang;
            $atribut['updated_at'] = $sekarang;

            // insert() massal tidak menjalankan casting model, jadi kolom JSON dikodekan manual
            foreach ($atribut as $kolom => $nilai) {
                if (is_array($nilai)) $atribut[$kolom] = json_encode($nilai, JSON_UNESCAPED_UNICODE);
            }
            $siap[] = $atribut;
        }

        // Satu INSERT per kelompok baris yang kolomnya sama (praktisnya satu kelompok)
        DB::transaction(function () use ($siap) {
            $kelompok = [];
            foreach ($siap as $a) {
                $kunci = implode(',', array_keys($a));
                $kelompok[$kunci][] = $a;
            }
            foreach ($kelompok as $isi) {
                foreach (array_chunk($isi, 200) as $potongan) Siswa::insert($potongan);
            }
        });

        return response()->json(['ditambah' => count($siap), 'dilewati' => $dilewati]);
    }

    /**
     * SIMPAN NILAI MASSAL (hasil Impor Nilai). Satu kiriman bisa berisi ratusan siswa.
     * Nilai semester yang sama (siswa + semester + tahun ajaran) diganti, yang lain dibiarkan.
     */
    public function simpanNilaiMassal(Request $request)
    {
        $request->validate([
            'items' => 'required|array|min:1|max:500',
            'items.*.siswaId' => 'required|string',
            'items.*.kelas' => 'required|string|max:50',
            'items.*.semester' => 'required|string|max:20',
            'items.*.tahunAjaran' => 'required|string|max:20',
            'items.*.mapel' => 'required|array',
        ]);

        $items = collect($request->input('items'));
        $idAda = array_flip(Siswa::whereIn('id', $items->pluck('siswaId')->unique()->all())->pluck('id')->all());
        $sekarang = now();
        $baris = [];
        $dilewati = 0;

        foreach ($items as $n) {
            if (!isset($idAda[$n['siswaId']])) { $dilewati++; continue; }
            $baris[$n['siswaId'] . '|' . $n['semester'] . '|' . $n['tahunAjaran']] = [
                'id' => (string) Str::uuid(),
                'siswa_id' => $n['siswaId'],
                'kelas' => $n['kelas'],
                'semester' => $n['semester'],
                'tahun_ajaran' => $n['tahunAjaran'],
                'mapel' => json_encode($n['mapel'], JSON_UNESCAPED_UNICODE),
                'sumber_file' => $n['sumberFile'] ?? null,
                'cocok_otomatis' => (bool) ($n['cocokOtomatis'] ?? false),
                'created_at' => $sekarang,
                'updated_at' => $sekarang,
            ];
        }

        DB::transaction(function () use ($baris) {
            // hapus nilai lama untuk semester yang sama (satu DELETE per semester/tahun ajaran)
            $perSemester = [];
            foreach ($baris as $b) $perSemester[$b['semester'] . '|' . $b['tahun_ajaran']][] = $b['siswa_id'];
            foreach ($perSemester as $kunci => $ids) {
                [$semester, $tahun] = explode('|', $kunci);
                foreach (array_chunk($ids, 500) as $potongan) {
                    Nilai::whereIn('siswa_id', $potongan)->where('semester', $semester)->where('tahun_ajaran', $tahun)->delete();
                }
            }
            foreach (array_chunk(array_values($baris), 200) as $potongan) Nilai::insert($potongan);
        });

        return response()->json(['tersimpan' => count($baris), 'dilewati' => $dilewati]);
    }

    /** Perbarui data siswa (dipakai saat isi/edit form buku induk). */
    public function update(Request $request, string $id)
    {
        $siswa = Siswa::findOrFail($id);
        $this->validasi($request, $id);

        DB::transaction(function () use ($siswa, $request) {
            $siswa->update($this->keAtributDatabase($request->all()));
            if ($request->has('nilai')) {
                $this->sinkronNilai($siswa, $request->input('nilai', []));
            }
        });
        return new SiswaResource($siswa->fresh('nilai'));
    }

    public function destroy(string $id)
    {
        Siswa::findOrFail($id)->delete();
        return response()->noContent();
    }

    /**
     * Validasi field yang paling krusial saja. Field form A-J lainnya jumlahnya
     * sangat banyak (lihat PETA_KOLOM di atas) — tambahkan aturan validasi di
     * sini kalau butuh yang lebih ketat untuk field tertentu.
     */
    private function validasi(Request $request, ?string $abaikanId = null): void
    {
        $request->validate([
            'namaLengkap' => 'required|string|max:255',
            'nisn' => ['nullable', 'string', 'max:20', Rule::unique('siswas', 'nisn')->ignore($abaikanId)],
            'nomorInduk' => ['nullable', 'string', 'max:30', Rule::unique('siswas', 'nomor_induk')->ignore($abaikanId)],
            'jenisKelamin' => 'nullable|in:Laki-laki,Perempuan',
            'tahunMasuk' => 'nullable|integer|min:1990|max:2100',
            'status' => 'nullable|in:aktif,lulus,pindah,putus_sekolah,dikeluarkan',
            'asalData' => 'nullable|in:dapodik_baru,dapodik_lama,manual',
            'nilai' => 'nullable|array',
        ]);
    }

    /**
     * Simpan nilai per semester yang dikirim bersama data siswa (hasil Impor Nilai).
     * Satu baris per (siswa, semester, tahun ajaran): yang sama diperbarui (termasuk namanya kelas), yang baru ditambahkan.
     */
    private function sinkronNilai(Siswa $siswa, array $daftar): void
    {
        foreach ($daftar as $n) {
            if (empty($n['kelas']) || empty($n['semester']) || empty($n['tahunAjaran'])) continue;

            $ekstra = array_intersect_key($n, array_flip(['ketidakhadiran', 'catatanAkhirSemester', 'pkl', 'keputusanAkhirTahun']));

            Nilai::updateOrCreate(
                [
                    'siswa_id' => $siswa->id,
                    'semester' => $n['semester'],
                    'tahun_ajaran' => $n['tahunAjaran'],
                ],
                array_filter([
                    'kelas' => $n['kelas'],
                    'mapel' => $n['mapel'] ?? [],
                    'sumber_file' => $n['sumberFile'] ?? null,
                    'cocok_otomatis' => (bool) ($n['cocokOtomatis'] ?? false),
                    'ekstra' => $ekstra ?: null,
                ], fn ($v, $k) => $k !== 'ekstra' || $v !== null, ARRAY_FILTER_USE_BOTH)
            );
        }
    }

    /** Ubah payload JSON camelCase dari frontend menjadi array kolom database snake_case. */
    private function keAtributDatabase(array $payload): array
    {
        $atribut = [];
        foreach (self::PETA_KOLOM as $jsonKey => $kolom) {
            if (!array_key_exists($jsonKey, $payload)) continue;

            $nilai = $payload[$jsonKey];
            // Kolom tanggal: string kosong disimpan sebagai null (bukan "") supaya tidak error saat di-cast Carbon
            if (str_starts_with($kolom, 'tanggal_') || in_array($kolom, ['tamat_tanggal', 'putus_sekolah_tanggal'])) {
                $nilai = $nilai === '' ? null : $nilai;
            }
            if (in_array($kolom, ['nomor_induk', 'nisn'], true) && is_string($nilai) && trim($nilai) === '') {
                $nilai = null; // string kosong disimpan sebagai null supaya aturan unik tidak bentrok
            }
            $atribut[$kolom] = $nilai;
        }
        return $atribut;
    }
}
