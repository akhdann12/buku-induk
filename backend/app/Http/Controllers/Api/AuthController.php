<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\KodePengawas;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    /** Login staf (Super Admin / Admin) dengan username atau email + password. */
    public function login(Request $request)
    {
        $data = $request->validate([
            'username' => 'required|string|max:150',
            'password' => 'required|string|max:200',
        ]);

        $user = User::where('username', $data['username'])->orWhere('email', $data['username'])->first();

        if (!$user || !Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages(['username' => ['Username atau password salah.']]);
        }
        if (!$user->is_active) {
            throw ValidationException::withMessages(['username' => ['Akun ini dinonaktifkan. Hubungi Super Admin.']]);
        }

        $user->forceFill(['last_login_at' => now()])->save();
        $token = $user->createToken('web', ['*'], now()->addDays(7))->plainTextToken;

        return response()->json(['token' => $token, 'user' => self::payload($user)]);
    }

    /** Login pengawas luar sekolah: cukup memasukkan kode, berlaku 24 jam sejak kode dibuat. */
    public function loginPengawas(Request $request)
    {
        $data = $request->validate(['kode' => 'required|string|max:40']);

        $kode = KodePengawas::where('kode', KodePengawas::normalisasi($data['kode']))->first();

        if (!$kode) {
            throw ValidationException::withMessages(['kode' => ['Kode tidak dikenali. Periksa lagi penulisannya.']]);
        }
        if ($kode->dicabut_at !== null) {
            throw ValidationException::withMessages(['kode' => ['Kode ini sudah dicabut oleh Super Admin.']]);
        }
        if (!$kode->expires_at->isFuture()) {
            throw ValidationException::withMessages(['kode' => ['Kode sudah kedaluwarsa (masa berlaku 24 jam). Minta kode baru ke Super Admin.']]);
        }

        $kode->forceFill(['terakhir_login_at' => now(), 'jumlah_login' => $kode->jumlah_login + 1])->save();
        // Token ikut mati tepat saat kode kedaluwarsa.
        $token = $kode->createToken('pengawas', ['read'], $kode->expires_at)->plainTextToken;

        return response()->json(['token' => $token, 'user' => self::payload($kode)]);
    }

    public function me(Request $request)
    {
        return response()->json(['user' => self::payload($request->user())]);
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()?->delete();
        return response()->noContent();
    }

    /** Bentuk data user yang dikirim ke frontend (sama untuk staf dan pengawas). */
    public static function payload(User|KodePengawas $akun): array
    {
        if ($akun instanceof KodePengawas) {
            return [
                'id' => 'kode-' . $akun->id,
                'nama' => $akun->nama,
                'username' => null,
                'email' => null,
                'peran' => 'pengawas',
                'jabatan' => $akun->keterangan ?: 'Pengawas',
                'kedaluwarsa' => $akun->expires_at->toIso8601String(),
            ];
        }

        return [
            'id' => (string) $akun->id,
            'nama' => $akun->name,
            'username' => $akun->username,
            'email' => $akun->email,
            'peran' => $akun->role,
            'jabatan' => $akun->jabatan,
            'kedaluwarsa' => null,
        ];
    }
}
