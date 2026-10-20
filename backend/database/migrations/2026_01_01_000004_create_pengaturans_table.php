<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Tabel key-value sederhana: satu baris 'sekolah' berisi seluruh template pengaturan (JSON).
        Schema::create('pengaturans', function (Blueprint $table) {
            $table->string('kunci')->primary();
            $table->json('nilai');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pengaturans');
    }
};
