/**
 * LOGIKA TAHUN AJARAN (real-time, mengikuti kalender pendidikan Indonesia)
 * ------------------------------------------------------------
 * Juli - Desember  -> Semester Ganjil, tahun ajaran dimulai tahun ini   (mis. Agustus 2026 = 2026/2027 Ganjil)
 * Januari - Juni   -> Semester Genap,  tahun ajaran dimulai tahun lalu  (mis. Januari 2027 = 2026/2027 Genap)
 */

export type Semester = "Ganjil" | "Genap";

export interface TahunAjaranAktif {
  tahunMulai: number; // 2026 untuk TA 2026/2027
  label: string; // "2026/2027"
  semester: Semester;
  labelLengkap: string; // "T.A. 2026/2027 - Ganjil"
}

export function tahunAjaranSekarang(now: Date = new Date()): TahunAjaranAktif {
  const bulan = now.getMonth() + 1; // 1-12
  const tahun = now.getFullYear();
  const ganjil = bulan >= 7;
  const tahunMulai = ganjil ? tahun : tahun - 1;
  const label = `${tahunMulai}/${tahunMulai + 1}`;
  const semester: Semester = ganjil ? "Ganjil" : "Genap";
  return { tahunMulai, label, semester, labelLengkap: `T.A. ${label} - ${semester}` };
}

/** 2026 -> "26" */
export function duaDigit(tahun: number): string {
  return String(tahun).slice(-2).padStart(2, "0");
}

/** Label angkatan: (2026, "TKJ") -> "26-TKJ". Tahun kosong -> "?-TKJ". */
export function labelAngkatan(tahunMasuk: number | null | undefined, jurusan: string): string {
  const depan = tahunMasuk ? duaDigit(tahunMasuk) : "?";
  return `${depan}-${(jurusan || "?").toUpperCase()}`;
}

/**
 * Tahun masuk yang ditampilkan sebagai tab di halaman Data Siswa:
 * tahun ajaran sekarang + 2 tahun ke belakang, urut dari yang terlama ke terbaru.
 * Mis. TA 2026/2027 -> [2024, 2025, 2026].
 */
export function tahunMasukUntukTab(now: Date = new Date()): number[] {
  const { tahunMulai } = tahunAjaranSekarang(now);
  return [tahunMulai - 2, tahunMulai - 1, tahunMulai];
}

/** Pilihan tahun masuk saat impor: tahun ajaran sekarang mundur 6 tahun (mis. siswa lama yang baru dimasukkan ke sistem). */
export function pilihanTahunMasukImpor(now: Date = new Date()): number[] {
  const { tahunMulai } = tahunAjaranSekarang(now);
  return Array.from({ length: 7 }, (_, i) => tahunMulai - i);
}
