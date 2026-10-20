<?php

namespace App\Http\Middleware;

use App\Models\KodePengawas;
use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Pemakaian di rute: ->middleware(['auth:sanctum', 'peran:super_admin,admin'])
 * Sekaligus memastikan akun masih aktif / kode pengawas belum kedaluwarsa.
 */
class PeranMiddleware
{
    public function handle(Request $request, Closure $next, string ...$peranDiizinkan): Response
    {
        $user = $request->user();

        if (!$user) {
            return response()->json(['message' => 'Silakan login dulu.'], 401);
        }

        if ($user instanceof KodePengawas && !$user->masihBerlaku()) {
            $user->tokens()->delete();
            return response()->json(['message' => 'Kode pengawas sudah kedaluwarsa atau dicabut. Minta kode baru ke Super Admin.'], 401);
        }

        if ($user instanceof User && !$user->is_active) {
            $user->tokens()->delete();
            return response()->json(['message' => 'Akun ini sudah dinonaktifkan.'], 401);
        }

        if (!in_array($user->peran(), $peranDiizinkan, true)) {
            return response()->json(['message' => 'Peran Anda tidak punya izin untuk tindakan ini.'], 403);
        }

        return $next($request);
    }
}
