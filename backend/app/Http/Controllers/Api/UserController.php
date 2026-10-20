<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/** Kelola akun staf. Hanya Super Admin (diatur di routes/api.php). */
class UserController extends Controller
{
    public function index()
    {
        $daftar = User::orderByRaw("CASE role WHEN 'super_admin' THEN 0 ELSE 1 END")->orderBy('name')->get();
        return response()->json(['data' => $daftar->map(fn (User $u) => self::bentuk($u))->values()]);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'nama' => 'required|string|max:150',
            'username' => ['required', 'string', 'min:3', 'max:60', 'regex:/^[A-Za-z0-9._-]+$/', Rule::unique('users', 'username')],
            'email' => ['nullable', 'email', 'max:150', Rule::unique('users', 'email')],
            'password' => 'required|string|min:8|max:100',
            'peran' => ['required', Rule::in([User::ROLE_SUPER_ADMIN, User::ROLE_ADMIN])],
            'jabatan' => 'nullable|string|max:100',
            'aktif' => 'sometimes|boolean',
        ], $this->pesan());

        $user = User::create([
            'name' => $data['nama'],
            'username' => $data['username'],
            'email' => $data['email'] ?? null,
            'password' => $data['password'],
            'role' => $data['peran'],
            'jabatan' => $data['jabatan'] ?? null,
            'is_active' => $data['aktif'] ?? true,
        ]);

        return response()->json(['data' => self::bentuk($user)], 201);
    }

    public function update(Request $request, string $id)
    {
        $user = User::findOrFail($id);

        $data = $request->validate([
            'nama' => 'required|string|max:150',
            'username' => ['required', 'string', 'min:3', 'max:60', 'regex:/^[A-Za-z0-9._-]+$/', Rule::unique('users', 'username')->ignore($user->id)],
            'email' => ['nullable', 'email', 'max:150', Rule::unique('users', 'email')->ignore($user->id)],
            'password' => 'nullable|string|min:8|max:100', // kosong = password tidak diubah
            'peran' => ['required', Rule::in([User::ROLE_SUPER_ADMIN, User::ROLE_ADMIN])],
            'jabatan' => 'nullable|string|max:100',
            'aktif' => 'required|boolean',
        ], $this->pesan());

        $kehilanganSuperAdmin = $user->role === User::ROLE_SUPER_ADMIN
            && ($data['peran'] !== User::ROLE_SUPER_ADMIN || !$data['aktif']);
        if ($kehilanganSuperAdmin) {
            $this->pastikanMasihAdaSuperAdminLain($user);
        }
        if ($user->id === $request->user()->id && !$data['aktif']) {
            throw ValidationException::withMessages(['aktif' => ['Anda tidak bisa menonaktifkan akun Anda sendiri.']]);
        }

        $user->fill([
            'name' => $data['nama'],
            'username' => $data['username'],
            'email' => $data['email'] ?? null,
            'role' => $data['peran'],
            'jabatan' => $data['jabatan'] ?? null,
            'is_active' => $data['aktif'],
        ]);
        if (!empty($data['password'])) {
            $user->password = $data['password'];
        }
        $user->save();

        // Akun dinonaktifkan / password diganti -> semua sesi lama dilepas.
        if (!$data['aktif'] || !empty($data['password'])) {
            if ($user->id !== $request->user()->id) {
                $user->tokens()->delete();
            }
        }

        return response()->json(['data' => self::bentuk($user->fresh())]);
    }

    public function destroy(Request $request, string $id)
    {
        $user = User::findOrFail($id);

        if ($user->id === $request->user()->id) {
            throw ValidationException::withMessages(['id' => ['Anda tidak bisa menghapus akun Anda sendiri.']]);
        }
        if ($user->role === User::ROLE_SUPER_ADMIN) {
            $this->pastikanMasihAdaSuperAdminLain($user);
        }

        $user->tokens()->delete();
        $user->delete();
        return response()->noContent();
    }

    private function pastikanMasihAdaSuperAdminLain(User $user): void
    {
        $lain = User::where('role', User::ROLE_SUPER_ADMIN)->where('is_active', true)->where('id', '!=', $user->id)->exists();
        if (!$lain) {
            throw ValidationException::withMessages(['peran' => ['Harus tersisa minimal satu Super Admin aktif.']]);
        }
    }

    private function pesan(): array
    {
        return [
            'username.unique' => 'Username sudah dipakai akun lain.',
            'username.regex' => 'Username hanya boleh huruf, angka, titik, strip, dan garis bawah.',
            'email.unique' => 'Email sudah dipakai akun lain.',
            'password.min' => 'Password minimal 8 karakter.',
        ];
    }

    private static function bentuk(User $u): array
    {
        return [
            'id' => (string) $u->id,
            'nama' => $u->name,
            'username' => $u->username,
            'email' => $u->email,
            'peran' => $u->role,
            'jabatan' => $u->jabatan,
            'aktif' => (bool) $u->is_active,
            'terakhirLogin' => optional($u->last_login_at)->toIso8601String(),
        ];
    }
}
