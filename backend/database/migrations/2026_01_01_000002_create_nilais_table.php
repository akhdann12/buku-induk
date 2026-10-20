<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('nilais', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('siswa_id')->constrained('siswas')->cascadeOnDelete();
            // Dibatasi panjangnya (bukan default 255) supaya gabungan unique index di
            // bawah tidak melebihi batas 3072 byte MySQL saat pakai charset utf8mb4.
            $table->string('kelas', 50);
            $table->string('semester', 20); // "Ganjil" | "Genap"
            $table->string('tahun_ajaran', 20);
            $table->json('mapel'); // [{mapel, nilai}]
            $table->string('sumber_file')->nullable(); // nama file excel asal import, untuk audit trail
            $table->boolean('cocok_otomatis')->default(false);
            $table->timestamps();

            $table->unique(['siswa_id', 'kelas', 'semester', 'tahun_ajaran']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('nilais');
    }
};
