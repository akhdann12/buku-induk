import type { NilaiMapel, Siswa } from "@/types/siswa";
import { infoSemester, semesterTerlewat } from "./nilaiStatus";
import { susunRekapNilai } from "./rekapNilai";
import type { Tingkat } from "./templateMapel";

export const TINGKAT_LIST: Tingkat[] = ["X", "XI", "XII"];
export const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Mapel non-akademik yang tidak ikut dihitung dalam rata-rata (Pramuka dsb.). */
export const POLA_BUKAN_AKADEMIK = /pramuka|kepramukaan|ekstra|ekskul/i;

export function semesterUntukTingkat(t: Tingkat): [number, number] {
  const i = TINGKAT_LIST.indexOf(t);
  return [i * 2 + 1, i * 2 + 2];
}

/** Tingkat yang sedang berjalan untuk sebuah angkatan (menurut kalender). */
export function tingkatSekarang(tahunMasuk: number): Tingkat {
  return TINGKAT_LIST[Math.min(2, Math.floor(semesterTerlewat(tahunMasuk) / 2))];
}

export function jurusanAngkatan(list: Siswa[], angkatan: number): string[] {
  const ikut = list.filter((s) => s.tahunMasuk === angkatan && (s.status === "aktif" || s.status === "lulus"));
  return Array.from(new Set(ikut.map((s) => s.jurusan).filter(Boolean))).sort();
}

/** Siswa satu kelas = angkatan + jurusan (tingkat ditentukan oleh semester yang dipilih). */
export function siswaDiKelas(list: Siswa[], angkatan: number, jurusan: string): Siswa[] {
  return list
    .filter((s) => s.tahunMasuk === angkatan && s.jurusan === jurusan && (s.status === "aktif" || s.status === "lulus"))
    .sort((a, b) => a.namaLengkap.localeCompare(b.namaLengkap, "id"));
}

export function nilaiSemesterSiswa(s: Siswa, nomor: number) {
  if (s.tahunMasuk === null) return null;
  const info = infoSemester(nomor, s.tahunMasuk);
  const cocok = (s.nilai ?? []).filter((x) => x.semester === info.semester && x.tahunAjaran === info.tahunAjaran && x.mapel.length > 0);
  return cocok[cocok.length - 1] ?? null;
}

/** Nama mapel yang sudah tersimpan untuk semester tertentu (urut kemunculan). */
export function mapelTersimpan(kelas: Siswa[], nomor: number): string[] {
  const hasil = new Map<string, string>();
  for (const s of kelas) for (const m of nilaiSemesterSiswa(s, nomor)?.mapel ?? []) if (m.mapel.trim() && !hasil.has(norm(m.mapel))) hasil.set(norm(m.mapel), m.mapel.trim());
  return Array.from(hasil.values());
}

/** Mapel dari semua semester lain milik siswa-siswa kelas ini: saran tambahan di popup template. */
export function mapelSemuaSemester(kelas: Siswa[]): string[] {
  const hasil = new Map<string, string>();
  for (const s of kelas) for (const n of s.nilai ?? []) for (const m of n.mapel) if (m.mapel.trim() && !hasil.has(norm(m.mapel))) hasil.set(norm(m.mapel), m.mapel.trim());
  return Array.from(hasil.values());
}

export function parseAngka(v: string | undefined | null): number | null {
  const t = String(v ?? "").trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const n = parseFloat(t);
  return n >= 0 && n <= 100 ? n : null;
}

/** Baris template: NISN, Nama, lalu kolom per mapel. Nilai yang sudah ada di sistem ikut terisi. */
export function buatBarisTemplate(kelas: Siswa[], nomor: number, mapel: string[]): Record<string, string | number>[] {
  return kelas.map((s) => {
    const ada = new Map((nilaiSemesterSiswa(s, nomor)?.mapel ?? []).map((m) => [norm(m.mapel), m.nilai]));
    const baris: Record<string, string | number> = { NISN: s.nisn || "", "Nama Peserta Didik": s.namaLengkap };
    for (const m of mapel) {
      const v = ada.get(norm(m)) ?? "";
      baris[m] = parseAngka(v) ?? v;
    }
    return baris;
  });
}

export function rataDariMapel(mapel: NilaiMapel[]): { rata: number | null; jumlah: number } {
  const angka = mapel.filter((m) => !POLA_BUKAN_AKADEMIK.test(m.mapel)).map((m) => parseAngka(m.nilai)).filter((n): n is number => n !== null);
  return { rata: angka.length ? angka.reduce((a, b) => a + b, 0) / angka.length : null, jumlah: angka.length };
}

export interface RataSemester {
  nomor: number;
  rata: number | null;
  jumlahMapel: number;
}
export interface HasilRata {
  perSemester: RataSemester[];
  semesterDipakai: number[];
  keseluruhan: number | null;
}

/**
 * Rata-rata per semester = jumlah nilai mapel / banyak mapel (hanya angka, tanpa Pramuka dsb.).
 * Rata-rata keseluruhan = jumlah rata-rata semester yang dipilih / banyak semester yang berisi nilai.
 */
export function hitungRata(s: Siswa, semesterDipilih: number[] = [1, 2, 3, 4, 5, 6]): HasilRata {
  const { baris } = susunRekapNilai(s);
  const perSemester: RataSemester[] = [1, 2, 3, 4, 5, 6].map((nomor) => {
    const angka = baris
      .filter((b) => !POLA_BUKAN_AKADEMIK.test(b.mapel))
      .map((b) => parseAngka(b.nilai[nomor]))
      .filter((n): n is number => n !== null);
    return { nomor, rata: angka.length ? angka.reduce((a, b) => a + b, 0) / angka.length : null, jumlahMapel: angka.length };
  });
  const dipakai = perSemester.filter((p) => p.rata !== null && semesterDipilih.includes(p.nomor));
  return {
    perSemester,
    semesterDipakai: dipakai.map((p) => p.nomor),
    keseluruhan: dipakai.length ? dipakai.reduce((a, p) => a + (p.rata as number), 0) / dipakai.length : null,
  };
}

export const fmtRata = (n: number | null) => (n === null ? "-" : n.toFixed(2).replace(".", ","));

export interface BarisEligibel {
  siswa: Siswa;
  hasil: HasilRata;
  peringkat: number | null;
  eligibel: boolean;
}

/** Peringkat dalam satu kelas; eligibel = peringkat <= kuota (siswa dengan nilai sama di batas ikut eligibel). */
export function susunEligibel(kelas: Siswa[], semesterDipilih: number[], kuotaPersen: number): { baris: BarisEligibel[]; kuota: number } {
  const kuota = Math.floor((kelas.length * kuotaPersen) / 100);
  const hitung = kelas.map((siswa) => ({ siswa, hasil: hitungRata(siswa, semesterDipilih) }));
  const urut = hitung.filter((h) => h.hasil.keseluruhan !== null).sort((a, b) => (b.hasil.keseluruhan as number) - (a.hasil.keseluruhan as number));
  const peringkat = new Map<string, number>();
  urut.forEach((h, i) => {
    const sebelumnya = urut[i - 1];
    const sama = sebelumnya && Math.abs((sebelumnya.hasil.keseluruhan as number) - (h.hasil.keseluruhan as number)) < 1e-9;
    peringkat.set(h.siswa.id, sama ? (peringkat.get(sebelumnya.siswa.id) as number) : i + 1);
  });
  const baris = hitung
    .map((h) => {
      const p = peringkat.get(h.siswa.id) ?? null;
      return { ...h, peringkat: p, eligibel: p !== null && p <= kuota };
    })
    .sort((a, b) => (a.peringkat ?? 9999) - (b.peringkat ?? 9999) || a.siswa.namaLengkap.localeCompare(b.siswa.namaLengkap, "id"));
  return { baris, kuota };
}
