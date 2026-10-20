<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('siswas', function (Blueprint $table) {
            $table->uuid('id')->primary(); // dibuat uuid supaya cocok dengan id yang digenerate frontend (crypto.randomUUID())
            $table->string('no_urut')->nullable();
            $table->string('nomor_induk')->nullable()->unique(); // NIS: tidak boleh kembar (null boleh banyak)
            $table->unsignedBigInteger('urutan_masuk')->default(0)->index(); // urutan data masuk ke sistem, dasar penomoran NIS
            $table->string('nisn')->nullable()->unique();
            $table->string('foto_url')->nullable();

            // A. Keterangan Pribadi Siswa
            $table->string('nama_lengkap');
            $table->string('nama_panggilan')->nullable();
            $table->string('jenis_kelamin')->nullable(); // "Laki-laki" | "Perempuan"
            $table->string('tempat_lahir')->nullable();
            $table->date('tanggal_lahir')->nullable();
            $table->string('agama')->nullable();
            $table->string('kewarganegaraan')->nullable();
            $table->string('anak_ke')->nullable();
            $table->string('jumlah_saudara_kandung')->nullable();
            $table->string('jumlah_saudara_tiri')->nullable();
            $table->string('jumlah_saudara_angkat')->nullable();
            $table->string('status_yatim_piatu')->nullable();
            $table->string('bahasa_sehari_hari')->nullable();

            // B. Keterangan Tempat Tinggal Siswa
            $table->text('alamat')->nullable();
            $table->string('no_telepon')->nullable();
            $table->string('tinggal_dengan')->nullable();
            $table->string('jarak_ke_sekolah')->nullable();
            $table->string('transportasi')->nullable();

            // C. Keterangan Jasmani dan Kesehatan Siswa
            $table->string('berat_badan_masuk')->nullable();
            $table->string('berat_badan_keluar')->nullable();
            $table->string('tinggi_badan_masuk')->nullable();
            $table->string('tinggi_badan_keluar')->nullable();
            $table->string('golongan_darah')->nullable();
            $table->json('riwayat_penyakit')->nullable(); // [{jenisPenyakit, kelas, tahun, lamaSakit, keterangan}]
            $table->text('kelainan_jasmani')->nullable();

            // D. Keterangan Pendidikan Sebelumnya
            $table->date('tanggal_diterima_baru')->nullable();
            $table->string('asal_smp')->nullable();
            $table->string('tanggal_no_ijazah_smp')->nullable();
            $table->string('tahun_no_skhun')->nullable();
            $table->boolean('diterima_sebagai_pindahan')->default(false);
            $table->date('tanggal_diterima_pindahan')->nullable();
            $table->string('di_kelas_pindahan')->nullable();
            $table->string('dari_sekolah_pindahan')->nullable();
            $table->string('asal_smp_pindahan')->nullable();
            $table->string('tanggal_no_ijazah_smp_pindahan')->nullable();
            $table->string('tahun_no_skhun_pindahan')->nullable();
            $table->text('alasan_pindah_masuk')->nullable();

            // E, F. Orang tua kandung & wali (disimpan sebagai JSON agar strukturnya fleksibel)
            $table->json('ayah')->nullable();
            $table->json('ibu')->nullable();
            $table->json('wali')->nullable();

            // G. Intelegensi, kepribadian, prestasi
            $table->string('iq')->nullable();
            $table->date('tanggal_tes_iq')->nullable();
            $table->json('kepribadian')->nullable(); // [{aspek, nilai}]
            $table->string('prestasi_kesenian')->nullable();
            $table->string('prestasi_olahraga')->nullable();
            $table->string('prestasi_kemasyarakatan')->nullable();
            $table->string('prestasi_pramuka')->nullable();
            $table->string('prestasi_karya_tulis')->nullable();
            $table->string('prestasi_lainnya')->nullable();
            $table->json('beasiswa')->nullable(); // [{tahun, dari}]

            // H. Kehadiran
            $table->json('kehadiran')->nullable(); // [{kelas, semester, hadirJumlah, ...}]

            // I. Meninggalkan sekolah
            $table->date('tamat_tanggal')->nullable();
            $table->string('tamat_no_ijazah')->nullable();
            $table->string('melanjutkan_ke')->nullable();
            $table->string('alamat_lanjut')->nullable();
            $table->string('pindah_sekolah_ke')->nullable();
            $table->date('tanggal_pindah_keluar')->nullable();
            $table->string('dari_kelas_keluar')->nullable();
            $table->string('alamat_sekolah_pindah')->nullable();
            $table->text('alasan_pindah_keluar')->nullable();
            $table->date('putus_sekolah_tanggal')->nullable();
            $table->string('putus_sekolah_alasan')->nullable();

            // J. Lain-lain
            $table->text('catatan_penting')->nullable();

            // Meta
            $table->string('kelas')->nullable()->index();
            $table->string('jurusan')->nullable()->index(); // mis. "TKJ", "RPL" — langsung dari Dapodik
            $table->unsignedSmallInteger('tahun_masuk')->nullable()->index(); // 2026 -> angkatan "26", dipilih operator saat impor
            $table->enum('status', ['aktif', 'lulus', 'pindah', 'putus_sekolah'])
                ->default('aktif')->index();
            $table->enum('asal_data', ['dapodik_baru', 'dapodik_lama', 'manual'])->default('manual');

            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('siswas');
    }
};
