<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ImportDapodikController;
use App\Http\Controllers\Api\KelasController;
use App\Http\Controllers\Api\KodePengawasController;
use App\Http\Controllers\Api\NilaiImportController;
use App\Http\Controllers\Api\PengaturanController;
use App\Http\Controllers\Api\SiswaController;
use App\Http\Controllers\Api\TahunAjaranController;
use App\Http\Controllers\Api\TemplateMapelController;
use App\Http\Controllers\Api\UserController;
use Illuminate\Support\Facades\Route;

/**
 * Semua rute di sini otomatis berawalan /api.
 *
 * Peran:
 *  - super_admin : semua fitur + kelola user + buat kode pengawas
 *  - admin       : baca & ubah data (siswa, impor, pengaturan, tahun ajaran)
 *  - pengawas    : hanya baca (lihat & cetak), login lewat kode 24 jam
 */

// ---- Login (publik, dibatasi 10 percobaan per menit) ----
Route::post('auth/login', [AuthController::class, 'login'])->middleware('throttle:10,1');
Route::post('auth/login-pengawas', [AuthController::class, 'loginPengawas'])->middleware('throttle:10,1');

// ---- Semua peran login (hanya baca) ----
Route::middleware(['auth:sanctum', 'peran:super_admin,admin,pengawas'])->group(function () {
    Route::get('auth/me', [AuthController::class, 'me']);
    Route::post('auth/logout', [AuthController::class, 'logout']);

    Route::get('siswa', [SiswaController::class, 'index']);
    Route::get('siswa/{id}', [SiswaController::class, 'show']);
    Route::get('pengaturan', [PengaturanController::class, 'show']);
    Route::get('template-mapel', [TemplateMapelController::class, 'show']);
    Route::get('kelas', [KelasController::class, 'index']);
    Route::get('tahun-ajaran', [TahunAjaranController::class, 'index']);
});

// ---- Super Admin + Admin (ubah data) ----
Route::middleware(['auth:sanctum', 'peran:super_admin,admin'])->group(function () {
    Route::post('siswa/impor-massal', [SiswaController::class, 'imporMassal']);
    Route::post('nilai/simpan-massal', [SiswaController::class, 'simpanNilaiMassal']);
    Route::post('siswa', [SiswaController::class, 'store']);
    Route::put('siswa/{id}', [SiswaController::class, 'update']);
    Route::delete('siswa/{id}', [SiswaController::class, 'destroy']);

    Route::put('pengaturan', [PengaturanController::class, 'update']);
    Route::put('template-mapel', [TemplateMapelController::class, 'update']);
    Route::post('tahun-ajaran', [TahunAjaranController::class, 'store']);

    Route::prefix('import/dapodik')->group(function () {
        Route::post('/preview', [ImportDapodikController::class, 'preview']);
        Route::post('/konfirmasi', [ImportDapodikController::class, 'konfirmasi']);
    });

    Route::prefix('import/nilai')->group(function () {
        Route::post('/preview', [NilaiImportController::class, 'preview']);
        Route::post('/konfirmasi', [NilaiImportController::class, 'konfirmasi']);
    });
});

// ---- Khusus Super Admin ----
Route::middleware(['auth:sanctum', 'peran:super_admin'])->group(function () {
    Route::get('users', [UserController::class, 'index']);
    Route::post('users', [UserController::class, 'store']);
    Route::put('users/{id}', [UserController::class, 'update']);
    Route::delete('users/{id}', [UserController::class, 'destroy']);

    Route::get('kode-pengawas', [KodePengawasController::class, 'index']);
    Route::post('kode-pengawas', [KodePengawasController::class, 'store']);
    Route::post('kode-pengawas/{id}/cabut', [KodePengawasController::class, 'cabut']);
    Route::delete('kode-pengawas/{id}', [KodePengawasController::class, 'destroy']);
});
