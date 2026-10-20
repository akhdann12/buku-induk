<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Pengaturan;
use Illuminate\Http\Request;

class PengaturanController extends Controller
{
    private const KUNCI = 'sekolah';

    public function show()
    {
        $baris = Pengaturan::find(self::KUNCI);
        return response()->json(['data' => $baris?->nilai ?? (object) []]);
    }

    public function update(Request $request)
    {
        $data = $request->validate([
            'namaSekolah' => 'nullable|string|max:255',
            'npsn' => 'nullable|string|max:20',
            'alamat' => 'nullable|string|max:500',
            'kotaKabupaten' => 'nullable|string|max:100',
            'kodePos' => 'nullable|string|max:10',
            'telepon' => 'nullable|string|max:30',
            'email' => 'nullable|string|max:150',
            'website' => 'nullable|string|max:150',
            'kepalaSekolah' => 'nullable|string|max:150',
            'nipKepsek' => 'nullable|string|max:30',
            'kodeSekolah' => ['nullable', 'string', 'max:10', 'regex:/^[A-Za-z0-9-]+$/'],
            'digitUrut' => 'nullable|integer|min:2|max:6',
        ]);

        $baris = Pengaturan::updateOrCreate(['kunci' => self::KUNCI], ['nilai' => $data]);
        return response()->json(['data' => $baris->nilai]);
    }
}
