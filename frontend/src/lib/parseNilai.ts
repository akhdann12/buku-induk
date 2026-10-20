import { Siswa, NilaiSemester, NilaiMapel } from "@/types/siswa";
import { cariKandidatTerbaik, MatchCandidate, MatchResult } from "./nameMatch";

export interface BarisNilaiImport {
  rowIndex: number;
  namaDiFile: string;
  nisnDiFile?: string;
  mapel: NilaiMapel[];
  hasilMatch: MatchResult;
}

const KOLOM_BUKAN_MAPEL = new Set([
  "nama",
  "nama siswa",
  "nama peserta didik",
  "nisn",
  "nis",
  "no",
  "no.",
  "kelas",
  "rombel",
]);

function normalizeHeader(h: string): string {
  return h.toLowerCase().trim();
}

/**
 * Terima baris mentah hasil parsing Excel nilai (kolom: Nama, NISN, lalu satu kolom
 * per mata pelajaran) dan cocokkan tiap baris ke siswa yang sudah ada di database
 * berdasarkan NISN (prioritas) lalu kemiripan nama (fallback, memakai Levenshtein).
 */
export function cocokkanNilaiKeSiswa(
  rows: Record<string, unknown>[],
  headers: string[],
  daftarSiswa: Siswa[]
): BarisNilaiImport[] {
  const kolomNama = headers.find((h) => ["nama", "nama siswa", "nama peserta didik"].includes(normalizeHeader(h)));
  const kolomNisn = headers.find((h) => normalizeHeader(h) === "nisn");
  const kolomMapel = headers.filter((h) => !KOLOM_BUKAN_MAPEL.has(normalizeHeader(h)) && h !== kolomNama && h !== kolomNisn);

  const kandidat: MatchCandidate[] = daftarSiswa.map((s) => ({ id: s.id, nama: s.namaLengkap, nisn: s.nisn }));

  return rows.map((row, i) => {
    const namaDiFile = kolomNama ? String(row[kolomNama] ?? "").trim() : "";
    const nisnDiFile = kolomNisn ? String(row[kolomNisn] ?? "").trim() : undefined;

    const mapel: NilaiMapel[] = kolomMapel
      .filter((h) => row[h] !== undefined && row[h] !== null && String(row[h]).trim() !== "")
      .map((h) => ({ mapel: h, nilai: String(row[h]).trim() }));

    const hasilMatch = cariKandidatTerbaik(namaDiFile, nisnDiFile, kandidat);

    return { rowIndex: i, namaDiFile, nisnDiFile, mapel, hasilMatch };
  });
}

export function buatObjekNilaiSemester(
  baris: BarisNilaiImport,
  kelas: string,
  semester: string,
  tahunAjaran: string,
  namaFile: string
): NilaiSemester {
  return {
    id: crypto.randomUUID(),
    kelas,
    semester,
    tahunAjaran,
    mapel: baris.mapel,
    sumberFile: namaFile,
    cocokOtomatis: baris.hasilMatch.method !== "tidak_ditemukan",
  };
}
