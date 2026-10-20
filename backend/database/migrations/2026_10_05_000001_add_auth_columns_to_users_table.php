<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('email')->nullable()->change(); // akun staf boleh login hanya pakai username
            $table->string('username', 60)->nullable()->unique()->after('name');
            $table->string('role', 20)->default('admin')->after('password'); // super_admin | admin
            $table->string('jabatan', 100)->nullable()->after('role');
            $table->boolean('is_active')->default(true)->after('jabatan');
            $table->timestamp('last_login_at')->nullable()->after('is_active');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropUnique(['username']);
            $table->dropColumn(['username', 'role', 'jabatan', 'is_active', 'last_login_at']);
        });
    }
};
