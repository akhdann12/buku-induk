<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Siswa;

class KelasController extends Controller
{
    public function index()
    {
        $dariData = Siswa::query()->whereNotNull('kelas')->where('kelas', '!=', '')->distinct()->pluck('kelas');

        // Hanya kelas yang benar-benar ada di data siswa.
        return response()->json($dariData->unique()->sort()->values());
    }
}
