<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class SiswaResource extends JsonResource
{
    /**
     * Field-field JSON (ayah, ibu, wali, riwayatPenyakit, dst) sengaja DISIMPAN
     * di database dengan key camelCase supaya bisa diteruskan apa adanya ke
     * frontend tanpa transformasi tambahan. Hanya kolom top-level yang perlu
     * dikonversi snake_case -> camelCase di sini.
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'noUrut' => $this->no_urut,
            'nomorInduk' => $this->nomor_induk ?? '',
            'nisn' => $this->nisn,
            'fotoUrl' => $this->foto_url,

            'namaLengkap' => $this->nama_lengkap,
            'namaPanggilan' => $this->nama_panggilan,
            'jenisKelamin' => $this->jenis_kelamin,
            'tempatLahir' => $this->tempat_lahir,
            'tanggalLahir' => optional($this->tanggal_lahir)->format('Y-m-d'),
            'agama' => $this->agama,
            'kewarganegaraan' => $this->kewarganegaraan,
            'anakKe' => $this->anak_ke,
            'jumlahSaudaraKandung' => $this->jumlah_saudara_kandung,
            'jumlahSaudaraTiri' => $this->jumlah_saudara_tiri,
            'jumlahSaudaraAngkat' => $this->jumlah_saudara_angkat,
            'statusYatimPiatu' => $this->status_yatim_piatu,
            'bahasaSehariHari' => $this->bahasa_sehari_hari,

            'alamat' => $this->alamat,
            'noTelepon' => $this->no_telepon,
            'tinggalDengan' => $this->tinggal_dengan,
            'jarakKeSekolah' => $this->jarak_ke_sekolah,
            'transportasi' => $this->transportasi,

            'beratBadanMasuk' => $this->berat_badan_masuk,
            'beratBadanKeluar' => $this->berat_badan_keluar,
            'tinggiBadanMasuk' => $this->tinggi_badan_masuk,
            'tinggiBadanKeluar' => $this->tinggi_badan_keluar,
            'golonganDarah' => $this->golongan_darah,
            'riwayatPenyakit' => $this->riwayat_penyakit ?? [],
            'kelainanJasmani' => $this->kelainan_jasmani,

            'tanggalDiterimaBaru' => optional($this->tanggal_diterima_baru)->format('Y-m-d'),
            'asalSmp' => $this->asal_smp,
            'tanggalNoIjazahSmp' => $this->tanggal_no_ijazah_smp,
            'tahunNoSkhun' => $this->tahun_no_skhun,
            'diterimaSebagaiPindahan' => (bool) $this->diterima_sebagai_pindahan,
            'tanggalDiterimaPindahan' => optional($this->tanggal_diterima_pindahan)->format('Y-m-d'),
            'diKelasPindahan' => $this->di_kelas_pindahan,
            'dariSekolahPindahan' => $this->dari_sekolah_pindahan,
            'asalSmpPindahan' => $this->asal_smp_pindahan,
            'tanggalNoIjazahSmpPindahan' => $this->tanggal_no_ijazah_smp_pindahan,
            'tahunNoSkhunPindahan' => $this->tahun_no_skhun_pindahan,
            'alasanPindahMasuk' => $this->alasan_pindah_masuk,

            'ayah' => $this->ayah ?? self::orangTuaKosong(),
            'ibu' => $this->ibu ?? self::orangTuaKosong(),
            'wali' => array_merge(self::orangTuaKosong(), ['hubungan' => ''], $this->wali ?? []),

            'iq' => $this->iq,
            'tanggalTesIq' => optional($this->tanggal_tes_iq)->format('Y-m-d'),
            'kepribadian' => $this->kepribadian ?? [],
            'prestasiKesenian' => $this->prestasi_kesenian,
            'prestasiOlahraga' => $this->prestasi_olahraga,
            'prestasiKemasyarakatan' => $this->prestasi_kemasyarakatan,
            'prestasiPramuka' => $this->prestasi_pramuka,
            'prestasiKaryaTulis' => $this->prestasi_karya_tulis,
            'prestasiLainnya' => $this->prestasi_lainnya,
            'beasiswa' => $this->beasiswa ?? [],

            'kehadiran' => $this->kehadiran ?? [],

            'tamatTanggal' => optional($this->tamat_tanggal)->format('Y-m-d'),
            'tamatNoIjazah' => $this->tamat_no_ijazah,
            'melanjutkanKe' => $this->melanjutkan_ke,
            'alamatLanjut' => $this->alamat_lanjut,
            'pindahSekolahKe' => $this->pindah_sekolah_ke,
            'tanggalPindahKeluar' => optional($this->tanggal_pindah_keluar)->format('Y-m-d'),
            'dariKelasKeluar' => $this->dari_kelas_keluar,
            'alamatSekolahPindah' => $this->alamat_sekolah_pindah,
            'alasanPindahKeluar' => $this->alasan_pindah_keluar,
            'putusSekolahTanggal' => optional($this->putus_sekolah_tanggal)->format('Y-m-d'),
            'putusSekolahAlasan' => $this->putus_sekolah_alasan,

            'catatanPenting' => $this->catatan_penting,

            'kelas' => $this->kelas,
            'jurusan' => $this->jurusan,
            'tahunMasuk' => $this->tahun_masuk,
            'status' => $this->status,
            'asalData' => $this->asal_data,

            'riwayatKelas' => $this->riwayat_kelas ?? [],

            'nilai' => $this->whenLoaded('nilai', fn () => $this->nilai->map(fn ($n) => array_merge([
                'id' => $n->id,
                'kelas' => $n->kelas,
                'semester' => $n->semester,
                'tahunAjaran' => $n->tahun_ajaran,
                'mapel' => $n->mapel,
                'sumberFile' => $n->sumber_file,
                'cocokOtomatis' => (bool) $n->cocok_otomatis,
            ], $n->getAttribute('ekstra') ?? []))->values(), []),

            'kelengkapan' => [
                'persen' => $this->persen_kelengkapan,
                'kosong' => $this->kolom_kosong,
            ],

            'updatedAt' => optional($this->updated_at)->toIso8601String(),
        ];
    }

    private static function orangTuaKosong(): array
    {
        return [
            'nama' => '', 'tempatLahir' => '', 'tanggalLahir' => '', 'kewarganegaraan' => '',
            'pendidikanTertinggi' => '', 'pekerjaan' => '', 'penghasilan' => '', 'alamat' => '',
        ];
    }
}
