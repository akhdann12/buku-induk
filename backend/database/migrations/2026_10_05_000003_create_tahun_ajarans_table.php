<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tahun_ajarans', function (Blueprint $table) {
            $table->id();
            $table->unsignedSmallInteger('tahun_mulai')->unique(); // 2026 => TA 2026/2027, angkatan "26"
            $table->timestamps();
        });

        // Isi awal dari data siswa yang sudah ada, supaya dropdown langsung sama dengan isi database.
        $sudahAda = DB::table('siswas')->whereNotNull('tahun_masuk')->distinct()->pluck('tahun_masuk');
        $sekarang = (int) now()->format('n') >= 7 ? (int) now()->format('Y') : (int) now()->format('Y') - 1;
        $semua = $sudahAda->push($sekarang)->unique()->sort()->values();

        foreach ($semua as $tahun) {
            DB::table('tahun_ajarans')->insert(['tahun_mulai' => $tahun, 'created_at' => now(), 'updated_at' => now()]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('tahun_ajarans');
    }
};
