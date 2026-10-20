import type { Siswa } from "@/types/siswa";

/**
 * ATURAN ANGKATAN (SMK 3 tahun)
 * ------------------------------------------------------------
 * Hanya 3 angkatan terbaru yang dianggap aktif. Begitu tahun ajaran baru dibuat
 * (mis. 2027), angkatan paling lama (2024) otomatis masuk ke Lulusan.
 * "Terbaru" = tahun terbesar yang terdaftar di database (tabel tahun ajaran).
 */
export const JUMLAH_ANGKATAN_AKTIF = 3;

/** 3 tahun masuk terbaru dari daftar tahun di database, urut dari terlama ke terbaru. */
export function angkatanAktif(daftarTahun: number[]): number[] {
  const unik = Array.from(new Set(daftarTahun)).sort((a, b) => b - a);
  return unik.slice(0, JUMLAH_ANGKATAN_AKTIF).sort((a, b) => a - b);
}

/** Tahun masuk di bawah angka ini sudah lulus. null = belum ada batas (data tahun masih kosong). */
export function batasLulus(daftarTahun: number[]): number | null {
  const aktif = angkatanAktif(daftarTahun);
  return aktif.length === 0 ? null : aktif[0];
}

/**
 * Siswa berstatus "aktif" yang angkatannya sudah lewat jendela 3 tahun dianggap "lulus".
 * Status lain (pindah / putus sekolah / lulus manual) dibiarkan apa adanya.
 */
export function terapkanLulusOtomatis(list: Siswa[], daftarTahun: number[]): Siswa[] {
  const batas = batasLulus(daftarTahun);
  if (batas === null) return list;
  return list.map((s) => (s.status === "aktif" && s.tahunMasuk !== null && s.tahunMasuk < batas ? { ...s, status: "lulus" as const } : s));
}

// ------------------------------------------------------------
// LABEL
// ------------------------------------------------------------

/** 2026 -> "2026/2027" */
export function labelTA(tahunMulai: number): string {
  return `${tahunMulai}/${tahunMulai + 1}`;
}
