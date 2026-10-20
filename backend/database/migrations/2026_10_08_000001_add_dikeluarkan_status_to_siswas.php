<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Status baru "dikeluarkan" untuk siswa yang dikeluarkan dari sekolah (selain "pindah").
        Schema::table('siswas', function (Blueprint $table) {
            $table->enum('status', ['aktif', 'lulus', 'pindah', 'putus_sekolah', 'dikeluarkan'])->default('aktif')->change();
        });
    }

    public function down(): void
    {
        DB::table('siswas')->where('status', 'dikeluarkan')->update(['status' => 'putus_sekolah']);
        Schema::table('siswas', function (Blueprint $table) {
            $table->enum('status', ['aktif', 'lulus', 'pindah', 'putus_sekolah'])->default('aktif')->change();
        });
    }
};
