<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('siswas', function (Blueprint $table) {
            // [{id, tahunAjaran: "2026/2027", kelas: "X TKJ 1", keterangan}] -> kelas siswa per tahun ajaran
            $table->json('riwayat_kelas')->nullable();
        });

        Schema::table('nilais', function (Blueprint $table) {
            // ketidakhadiran, catatan akhir semester, PKL, keputusan akhir tahun
            $table->json('ekstra')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('siswas', fn (Blueprint $t) => $t->dropColumn('riwayat_kelas'));
        Schema::table('nilais', fn (Blueprint $t) => $t->dropColumn('ekstra'));
    }
};
