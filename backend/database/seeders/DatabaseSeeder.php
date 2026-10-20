<?php

namespace Database\Seeders;

use App\Models\TahunAjaran;
use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // Akun awal. GANTI password-nya setelah login pertama (menu User Aplikasi).
        User::updateOrCreate(['username' => 'superadmin'], [
            'name' => 'Super Admin',
            'email' => 'superadmin@smk-kosgoro.sch.id',
            'password' => 'superadmin123',
            'role' => User::ROLE_SUPER_ADMIN,
            'jabatan' => 'Super Admin',
            'is_active' => true,
        ]);

        User::updateOrCreate(['username' => 'admin'], [
            'name' => 'Operator TU',
            'email' => 'admin@smk-kosgoro.sch.id',
            'password' => 'admin12345',
            'role' => User::ROLE_ADMIN,
            'jabatan' => 'Tata Usaha',
            'is_active' => true,
        ]);

        // Tahun ajaran awal: angkatan 24, 25, 26
        foreach ([2024, 2025, 2026] as $tahun) {
            TahunAjaran::firstOrCreate(['tahun_mulai' => $tahun]);
        }
    }
}
