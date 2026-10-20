import { Siswa } from "@/types/siswa";
import { ImportLog } from "@/types/importLog";
import { PengaturanSekolah, gabungkanDenganDefault } from "./pengaturan";

/**
 * LAPISAN DATA SEMENTARA (localStorage)
 * ------------------------------------------------------------
 * File ini menyimpan data di browser (localStorage) supaya UI Next.js
 * bisa langsung dicoba tanpa perlu backend Laravel menyala.
 *
 * Saat backend Laravel sudah siap, cukup ganti isi setiap fungsi di
 * `src/lib/api.ts` untuk memanggil endpoint sungguhan (sudah ditandai
 * dengan komentar "ENDPOINT LARAVEL:" di setiap fungsi). Bentuk data
 * (interface Siswa, dst) dibuat supaya sama persis dengan payload JSON
 * yang dikembalikan controller Laravel di `app/Http/Controllers/Api`.
 */

const STORAGE_KEY = "buku-induk:siswa";
const SEEDED_KEY = "buku-induk:bersih:v5"; // data contoh lama dibuang sekali
const PENGATURAN_KEY = "buku-induk:pengaturan";

function isBrowser() {
  return typeof window !== "undefined";
}

function readAll(): Siswa[] {
  if (!isBrowser()) return [];
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as Siswa[];
    // Backfill field array yang mungkin belum ada di data lama (dibuat sebelum
    // field ini ditambahkan ke skema), supaya tidak crash saat di-spread di halaman lain.
    return parsed.map((s) => ({
      ...s,
      nilai: s.nilai ?? [],
      riwayatKelas: s.riwayatKelas ?? [],
      riwayatPenyakit: s.riwayatPenyakit ?? [],
      beasiswa: s.beasiswa ?? [],
      kehadiran: s.kehadiran ?? [],
      tahunMasuk: s.tahunMasuk ?? null,
    }));
  } catch {
    return [];
  }
}

function writeAll(data: Siswa[]) {
  if (!isBrowser()) return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

/** Mode lokal (tanpa backend) dimulai kosong. Tidak ada data contoh. */
function bersihkanDataContohLama() {
  if (!isBrowser()) return;
  if (window.localStorage.getItem(SEEDED_KEY)) return;
  window.localStorage.removeItem(STORAGE_KEY); // buang data contoh dari versi sebelumnya
  window.localStorage.setItem(SEEDED_KEY, "1");
}

export function dbList(): Siswa[] {
  bersihkanDataContohLama();
  return readAll();
}

export function dbGet(id: string): Siswa | null {
  return readAll().find((s) => s.id === id) ?? null;
}

export function dbUpsert(siswa: Siswa): Siswa {
  const all = readAll();
  const idx = all.findIndex((s) => s.id === siswa.id);
  // Jaga-jaga untuk data lama (dibuat sebelum field ini ada) supaya tidak crash saat di-spread di tempat lain.
  const updated: Siswa = {
    ...siswa,
    nilai: siswa.nilai ?? [],
    riwayatKelas: siswa.riwayatKelas ?? [],
    riwayatPenyakit: siswa.riwayatPenyakit ?? [],
    beasiswa: siswa.beasiswa ?? [],
    kehadiran: siswa.kehadiran ?? [],
    updatedAt: new Date().toISOString(),
  };
  if (idx === -1) {
    all.push(updated);
  } else {
    all[idx] = updated;
  }
  writeAll(all);
  return updated;
}

export function dbUpsertMany(list: Siswa[]): Siswa[] {
  const all = readAll();
  for (const siswa of list) {
    const idx = all.findIndex((s) => s.id === siswa.id || (s.nisn && s.nisn === siswa.nisn));
    const updated = { ...siswa, updatedAt: new Date().toISOString() };
    if (idx === -1) {
      all.push(updated);
    } else {
      all[idx] = { ...all[idx], ...updated, id: all[idx].id };
    }
  }
  writeAll(all);
  return all;
}

export function dbDelete(id: string) {
  const all = readAll().filter((s) => s.id !== id);
  writeAll(all);
}

export function dbGetPengaturan(): PengaturanSekolah {
  if (!isBrowser()) return gabungkanDenganDefault(null);
  try {
    const raw = window.localStorage.getItem(PENGATURAN_KEY);
    return gabungkanDenganDefault(raw ? (JSON.parse(raw) as Partial<PengaturanSekolah>) : null);
  } catch {
    return gabungkanDenganDefault(null);
  }
}

export function dbSetPengaturan(p: PengaturanSekolah): PengaturanSekolah {
  if (isBrowser()) window.localStorage.setItem(PENGATURAN_KEY, JSON.stringify(p));
  return p;
}

export function dbFindByNisn(nisn: string): Siswa | null {
  return readAll().find((s) => s.nisn && s.nisn.trim() === nisn.trim()) ?? null;
}

// ------------------------------------------------------------
// CATATAN IMPORT DAPODIK (disimpan per browser)
// ------------------------------------------------------------
const IMPORT_LOG_KEY = "buku-induk:import-log";

export function dbListImportLog(): ImportLog[] {
  if (!isBrowser()) return [];
  try {
    const arr = JSON.parse(window.localStorage.getItem(IMPORT_LOG_KEY) ?? "[]") as ImportLog[];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function dbTambahImportLog(log: ImportLog): ImportLog[] {
  if (!isBrowser()) return [];
  const updated = [log, ...dbListImportLog()].slice(0, 50);
  window.localStorage.setItem(IMPORT_LOG_KEY, JSON.stringify(updated));
  return updated;
}
