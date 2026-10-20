import type { Siswa } from "@/types/siswa";
import type { Tingkat } from "./templateMapel";
import { tahunAjaranSekarang } from "./tahunAjaran";
import { labelTA } from "./angkatan";

const TINGKAT: Tingkat[] = ["X", "XI", "XII"];

/**
 * Semester ke-1..6 dalam masa belajar satu angkatan:
 * 1-2 = kelas X, 3-4 = XI, 5-6 = XII. Tahun pelajaran = tahun masuk + (tingkat - 1).
 */
export function infoSemester(nomor: number, tahunMasuk: number) {
  const idx = Math.floor((nomor - 1) / 2);
  return {
    nomor,
    tingkat: TINGKAT[idx],
    semester: nomor % 2 === 1 ? "Semester 1" : "Semester 2", // ganjil / genap di tahun pelajarannya
    tahunAjaran: labelTA(tahunMasuk + idx),
  };
}

/**
 * Banyaknya semester yang sudah TERLEWAT untuk suatu angkatan, menurut kalender (tahun ajaran di pojok kiri bawah).
 * Semester yang sedang berjalan belum dihitung: nilainya baru ada setelah semester itu selesai.
 *
 * Contoh pada T.A. 2026/2027 Ganjil: angkatan 24 sudah melewati semester 1-4, angkatan 25 melewati 1-2,
 * angkatan 26 belum melewati satu pun.
 */
export function semesterTerlewat(tahunMasuk: number, sekarang: Date = new Date()): number {
  const ta = tahunAjaranSekarang(sekarang);
  const berjalan = (ta.tahunMulai - tahunMasuk) * 2 + (ta.semester === "Ganjil" ? 1 : 2);
  return Math.max(0, Math.min(6, berjalan - 1));
}

/** Nomor semester (1-6) yang seharusnya sudah punya nilai tapi masih kosong. Hanya untuk siswa aktif. */
export function semesterNilaiKosong(s: Siswa, sekarang: Date = new Date()): number[] {
  if (s.status !== "aktif" || s.tahunMasuk === null) return [];
  const kosong: number[] = [];
  for (let n = 1; n <= semesterTerlewat(s.tahunMasuk, sekarang); n++) {
    const info = infoSemester(n, s.tahunMasuk);
    const ada = s.nilai?.some((x) => x.semester === info.semester && x.tahunAjaran === info.tahunAjaran && x.mapel.length > 0);
    if (!ada) kosong.push(n);
  }
  return kosong;
}

/** "Semester 1, 2" / "Semester 1-4" untuk ditampilkan ringkas. */
export function ringkasSemester(daftar: number[]): string {
  if (daftar.length === 0) return "";
  const rentang: string[] = [];
  let awal = daftar[0];
  let akhir = daftar[0];
  for (const n of daftar.slice(1)) {
    if (n === akhir + 1) akhir = n;
    else {
      rentang.push(awal === akhir ? `${awal}` : `${awal}-${akhir}`);
      awal = akhir = n;
    }
  }
  rentang.push(awal === akhir ? `${awal}` : `${awal}-${akhir}`);
  return `Semester ${rentang.join(", ")}`;
}
