<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('kode_pengawas', function (Blueprint $table) {
            $table->id(); // bigint supaya cocok dengan personal_access_tokens.tokenable_id
            $table->string('kode', 20)->unique(); // contoh: PGW-7K3M-9QX2
            $table->string('nama'); // nama pengawas / label kode
            $table->string('keterangan')->nullable(); // instansi / keperluan
            $table->foreignId('dibuat_oleh')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('expires_at'); // dibuat + 24 jam
            $table->timestamp('dicabut_at')->nullable(); // dicabut manual oleh super admin
            $table->timestamp('terakhir_login_at')->nullable();
            $table->unsignedInteger('jumlah_login')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('kode_pengawas');
    }
};
