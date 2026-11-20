import type { Siswa, NilaiSemester } from "@/types/siswa";
import { tingkatDariKelas } from "@/lib/templateMapel";

/**
 * REKAPITULASI NILAI SISWA: satu tabel, baris = mata pelajaran, kolom = Semester 1-6.
 * Semua isinya mengikuti data nilai siswa di database: mapel yang tampil adalah mapel yang pernah diinput,
 * dan sel dibiarkan kosong kalau mapel itu tidak ada di semester tersebut
 * (mis. Bahasa Sunda hanya ada di semester 1-2, semester 3-4 kosong).
 */

export const NAMA_SEMESTER = [1, 2, 3, 4, 5, 6] as const;

const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Nomor semester (1-6) sebuah catatan nilai, dari tahun masuk dan tahun pelajarannya. */
export function nomorSemester(s: Siswa, n: NilaiSemester): number | null {
  const sem = n.semester === "Semester 2" ? 2 : 1;
  const tahun = parseInt(n.tahunAjaran.split("/")[0], 10);
  if (s.tahunMasuk && !isNaN(tahun)) {
    const nomor = (tahun - s.tahunMasuk) * 2 + sem;
    if (nomor >= 1 && nomor <= 6) return nomor;
  }
  const t = tingkatDariKelas(n.kelas);
  return t ? ["X", "XI", "XII"].indexOf(t) * 2 + sem : null;
}

export interface BarisRekap {
  no: number;
  mapel: string;
  /** nilai per nomor semester (1-6); semester tanpa nilai tidak ada di sini */
  nilai: Record<number, string>;
}

export function susunRekapNilai(s: Siswa): { baris: BarisRekap[]; tidakTertempatkan: number } {
  const peta = new Map<string, BarisRekap>();
  let tidakTertempatkan = 0;

  // Urut dari tahun ajaran paling lama, jadi urutan mapel mengikuti urutan input di rapor.
  // Kalau ada dua catatan untuk semester yang sama, yang terbaru dipakai.
  const urut = [...s.nilai].sort((a, b) => a.tahunAjaran.localeCompare(b.tahunAjaran) || a.semester.localeCompare(b.semester));

  for (const n of urut) {
    const nomor = nomorSemester(s, n);
    for (const m of n.mapel ?? []) {
      const nama = (m.mapel ?? "").trim();
      if (!nama) continue;
      const nilai = (m.nilai ?? "").trim();
      const kunci = norm(nama);
      let baris = peta.get(kunci);
      if (!baris) {
        baris = { no: peta.size + 1, mapel: nama, nilai: {} };
        peta.set(kunci, baris);
      }
      if (!nilai) continue;
      if (!nomor) {
        tidakTertempatkan++;
        continue;
      }
      baris.nilai[nomor] = nilai;
    }
  }

  return { baris: Array.from(peta.values()), tidakTertempatkan };
}
