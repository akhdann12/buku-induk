import { Siswa, NilaiSemester, emptySiswa } from "@/types/siswa";
import { ImportLog } from "@/types/importLog";
import * as db from "./db";
import { PengaturanSekolah, gabungkanDenganDefault } from "./pengaturan";
import type { PetaTemplate, TemplateTersimpan } from "./templateTersimpan";
import { tahunAjaranSekarang } from "./tahunAjaran";
import { bacaToken, tandaiSesiBerakhir } from "./authToken";
import type { AkunLogin } from "./auth";
import { terapkanLulusOtomatis } from "./angkatan";
import { dariCache, hapusCache } from "./cache";

/**
 * LAPISAN API
 * ------------------------------------------------------------
 * Kalau NEXT_PUBLIC_API_URL diisi (default: http://localhost:8000/api), SEMUA data
 * diambil dari dan disimpan ke database Laravel. Kalau backend tidak bisa dihubungi,
 * error ditampilkan (tidak ada lagi data cadangan diam-diam).
 * Kalau NEXT_PUBLIC_API_URL dikosongkan, aplikasi jalan di mode lokal (localStorage, mulai kosong).
 */

export const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "";
export const pakaiApiSungguhan = API_BASE.length > 0;

export class ApiError extends Error {}

interface ApiEnvelope<T> {
  data: T;
}

/** Panggil Laravel. 404 -> null, kegagalan lain -> lempar ApiError dengan pesan yang bisa ditampilkan. */
async function panggil<T>(path: string, options?: RequestInit): Promise<T | null> {
  let res: Response;
  const token = bacaToken();
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options?.headers ?? {}),
      },
    });
  } catch {
    throw new ApiError(
      `Tidak bisa terhubung ke server (${API_BASE}). Pastikan backend jalan (php artisan serve) dan alamat API di .env.local benar.`
    );
  }
  if (res.status === 401 && !path.startsWith("/auth/login")) {
    let pesan = "Sesi login berakhir. Silakan masuk lagi.";
    try {
      pesan = (await res.json())?.message ?? pesan;
    } catch {
      /* bukan JSON */
    }
    tandaiSesiBerakhir(pesan);
    throw new ApiError(pesan);
  }
  if (res.status === 404) return null;
  if (res.status === 204) return {} as T;
  if (!res.ok) {
    let pesan = `Server menolak permintaan (kode ${res.status}).`;
    try {
      const body = await res.json();
      const detail = body?.errors ? Object.values(body.errors as Record<string, string[]>).flat().join(" ") : body?.message;
      if (detail) pesan = detail;
    } catch {
      /* body bukan JSON */
    }
    if (res.status >= 500) {
      // Kesalahan server: jangan tampilkan SQL mentah ke user. Detail lengkap ada di konsol browser.
      console.error(`[API ${res.status}] ${path}`, pesan);
      pesan = /Unknown column|Column not found|Base table or view not found|no such column|no such table|doesn't exist/i.test(pesan)
        ? "Struktur database belum diperbarui. Jalankan `php artisan migrate` di folder backend, lalu coba lagi."
        : `Server mengalami kesalahan (kode ${res.status}). Coba lagi sebentar; kalau terus terjadi, hubungi admin sistem.`;
    }
    throw new ApiError(pesan);
  }
  return (await res.json()) as T;
}

async function delaySedikit() {
  await new Promise((r) => setTimeout(r, 100));
}

const TTL_SISWA = 2 * 60_000;
const TTL_REFERENSI = 5 * 60_000; // tahun ajaran & pengaturan jarang berubah

/**
 * Server mengirim kolom yang belum diisi sebagai null. Form hanya paham teks kosong, jadi null diganti
 * nilai kosong bawaan (sama seperti siswa baru). Tanpa ini React memunculkan error "value prop should not be null".
 */
function lengkapiSiswa(dariServer: Siswa): Siswa {
  const dasar = emptySiswa();
  const tanpaNull = (o: unknown): Record<string, unknown> =>
    Object.fromEntries(Object.entries((o ?? {}) as Record<string, unknown>).filter(([, v]) => v !== null && v !== undefined));
  return {
    ...dasar,
    ...tanpaNull(dariServer),
    ayah: { ...dasar.ayah, ...tanpaNull(dariServer.ayah) },
    ibu: { ...dasar.ibu, ...tanpaNull(dariServer.ibu) },
    wali: { ...dasar.wali, ...tanpaNull(dariServer.wali) },
  } as Siswa;
}

/** Daftar siswa; dipakai ulang dari cache antar halaman (dikosongkan setiap ada simpan/hapus/impor). */
export function getSiswaList(): Promise<Siswa[]> {
  return dariCache("siswa:list", TTL_SISWA, ambilSiswaList);
}

async function ambilSiswaList(): Promise<Siswa[]> {
  // ENDPOINT LARAVEL: GET /api/siswa -> { data: Siswa[] }
  if (pakaiApiSungguhan) {
    const res = await panggil<ApiEnvelope<Siswa[]>>("/siswa?per_page=5000");
    return terapkanLulusOtomatis((res?.data ?? []).map(lengkapiSiswa), await tahunUntukAturanLulus());
  }
  await delaySedikit();
  return terapkanLulusOtomatis(db.dbList(), await tahunUntukAturanLulus());
}

export async function getSiswaById(id: string): Promise<Siswa | null> {
  // ENDPOINT LARAVEL: GET /api/siswa/{id}
  if (pakaiApiSungguhan) {
    const res = await panggil<ApiEnvelope<Siswa>>(`/siswa/${id}`);
    return res ? terapkanLulusOtomatis([lengkapiSiswa(res.data)], await tahunUntukAturanLulus())[0] : null;
  }
  await delaySedikit();
  const lokal = db.dbGet(id);
  return lokal ? terapkanLulusOtomatis([lokal], await tahunUntukAturanLulus())[0] : null;
}

/** Daftar tahun di database dipakai untuk aturan "hanya 3 angkatan aktif, sisanya lulusan". */
async function tahunUntukAturanLulus(): Promise<number[]> {
  try {
    return (await listTahunMasuk()).map((t) => t.tahunMulai);
  } catch {
    return [];
  }
}

/**
 * Status "lulus" hasil aturan 3 angkatan hanya turunan tampilan. Saat disimpan, status aslinya ("aktif")
 * dipertahankan supaya kalau daftar tahun ajaran berubah, status siswa ikut menyesuaikan lagi.
 */
async function statusUntukDisimpan(siswa: Siswa, statusTersimpan: Siswa["status"] | undefined): Promise<Siswa["status"]> {
  if (siswa.status !== "lulus" || statusTersimpan !== "aktif") return siswa.status;
  const diturunkan = terapkanLulusOtomatis([{ ...siswa, status: "aktif" }], await tahunUntukAturanLulus())[0];
  return diturunkan.status === "lulus" ? "aktif" : siswa.status;
}

export async function saveSiswa(siswa: Siswa): Promise<Siswa> {
  try {
    return await simpanSiswaKeSumber(siswa);
  } finally {
    hapusCache("siswa:");
  }
}

async function simpanSiswaKeSumber(siswa: Siswa): Promise<Siswa> {
  // ENDPOINT LARAVEL: PUT /api/siswa/{id} jika sudah ada, POST /api/siswa jika baru
  if (pakaiApiSungguhan) {
    const sudahAda = await panggil<ApiEnvelope<Siswa>>(`/siswa/${siswa.id}`);
    const status = await statusUntukDisimpan(siswa, sudahAda?.data.status);
    const res = await panggil<ApiEnvelope<Siswa>>(sudahAda ? `/siswa/${siswa.id}` : "/siswa", {
      method: sudahAda ? "PUT" : "POST",
      body: JSON.stringify({ ...siswa, status }),
    });
    if (!res) throw new ApiError("Data siswa gagal disimpan.");
    return lengkapiSiswa(res.data);
  }
  await delaySedikit();
  const status = await statusUntukDisimpan(siswa, db.dbGet(siswa.id)?.status);
  return db.dbUpsert({ ...siswa, status });
}

export async function deleteSiswa(id: string): Promise<void> {
  // ENDPOINT LARAVEL: DELETE /api/siswa/{id}
  try {
    if (pakaiApiSungguhan) {
      await panggil(`/siswa/${id}`, { method: "DELETE" });
      return;
    }
    await delaySedikit();
    db.dbDelete(id);
  } finally {
    hapusCache("siswa:");
  }
}

export interface ProgressSimpan {
  selesai: number;
  total: number;
}

const UKURAN_KIRIMAN = 100; // siswa per permintaan; cukup besar supaya cepat, cukup kecil supaya progress terasa

/**
 * Simpan hasil impor Dapodik. Yang sudah ada (NISN sama) dilewati, yang baru dimasukkan sekaligus per kiriman,
 * bukan satu per satu seperti dulu.
 */
export async function simpanHasilImportDapodik(
  list: Siswa[],
  onProgress?: (p: ProgressSimpan) => void
): Promise<{ ditambah: number; dilewati: number }> {
  let ditambah = 0;
  let dilewati = 0;
  try {
    for (let i = 0; i < list.length; i += UKURAN_KIRIMAN) {
      const potongan = list.slice(i, i + UKURAN_KIRIMAN);
      if (pakaiApiSungguhan) {
        // ENDPOINT LARAVEL: POST /api/siswa/impor-massal { siswa: [...] } -> { ditambah, dilewati }
        const res = await panggil<{ ditambah: number; dilewati: number }>("/siswa/impor-massal", {
          method: "POST",
          body: JSON.stringify({ siswa: potongan }),
        });
        ditambah += res?.ditambah ?? 0;
        dilewati += res?.dilewati ?? 0;
      } else {
        await delaySedikit();
        const ada = new Set(db.dbList().map((s) => s.nisn).filter(Boolean));
        const baru = potongan.filter((s) => !s.nisn || !ada.has(s.nisn));
        db.dbUpsertMany(baru);
        ditambah += baru.length;
        dilewati += potongan.length - baru.length;
      }
      onProgress?.({ selesai: Math.min(i + UKURAN_KIRIMAN, list.length), total: list.length });
    }
  } finally {
    hapusCache("siswa:");
  }
  return { ditambah, dilewati };
}

/**
 * Simpan hasil import full Dapodik (semua angkatan sekaligus):
 *  - `baru`     : siswa yang belum ada, dikirim lewat impor massal (cepat, per 100)
 *  - `perbarui` : siswa yang sudah ada dan berubah (naik/tinggal kelas, dilengkapi, lulus/pindah/putus sekolah)
 * Progress dihitung gabungan keduanya.
 */
export async function simpanImportDapodikFull(
  baru: Siswa[],
  perbarui: Siswa[],
  onProgress?: (p: ProgressSimpan) => void
): Promise<{ ditambah: number; dilewati: number; diperbarui: number }> {
  const total = baru.length + perbarui.length;
  const hasilBaru =
    baru.length > 0
      ? await simpanHasilImportDapodik(baru, (p) => onProgress?.({ selesai: p.selesai, total }))
      : { ditambah: 0, dilewati: 0 };

  let diperbarui = 0;
  try {
    if (pakaiApiSungguhan) {
      // Beberapa permintaan sekaligus supaya ratusan siswa tidak antre satu per satu
      let berikut = 0;
      const pekerja = async () => {
        while (berikut < perbarui.length) {
          const siswa = perbarui[berikut++];
          await simpanSiswaKeSumber(siswa);
          diperbarui++;
          onProgress?.({ selesai: baru.length + diperbarui, total });
        }
      };
      await Promise.all(Array.from({ length: Math.min(5, perbarui.length) }, pekerja));
    } else if (perbarui.length > 0) {
      await delaySedikit();
      db.dbUpsertMany(perbarui);
      diperbarui = perbarui.length;
      onProgress?.({ selesai: total, total });
    }
  } finally {
    hapusCache("siswa:");
  }
  return { ...hasilBaru, diperbarui };
}

/** Catatan import Dapodik terbaru di urutan pertama. Dipakai untuk tahu "upload terakhir" dan mencegah file lama menimpa data baru. */
export async function listImportLog(): Promise<ImportLog[]> {
  return db.dbListImportLog();
}

export async function catatImportLog(log: ImportLog): Promise<void> {
  db.dbTambahImportLog(log);
}

export interface ItemNilaiMassal {
  siswaId: string;
  nilai: NilaiSemester;
}

/** Simpan nilai banyak siswa sekaligus (per kiriman, bukan per siswa). Nilai semester yang sama diganti. */
export async function simpanNilaiMassal(
  items: ItemNilaiMassal[],
  onProgress?: (p: ProgressSimpan) => void
): Promise<{ tersimpan: number; dilewati: number }> {
  let tersimpan = 0;
  let dilewati = 0;
  try {
    for (let i = 0; i < items.length; i += UKURAN_KIRIMAN) {
      const potongan = items.slice(i, i + UKURAN_KIRIMAN);
      if (pakaiApiSungguhan) {
        // ENDPOINT LARAVEL: POST /api/nilai/simpan-massal { items: [...] } -> { tersimpan, dilewati }
        const res = await panggil<{ tersimpan: number; dilewati: number }>("/nilai/simpan-massal", {
          method: "POST",
          body: JSON.stringify({
            items: potongan.map((p) => ({
              siswaId: p.siswaId,
              kelas: p.nilai.kelas,
              semester: p.nilai.semester,
              tahunAjaran: p.nilai.tahunAjaran,
              mapel: p.nilai.mapel,
              sumberFile: p.nilai.sumberFile ?? null,
              cocokOtomatis: p.nilai.cocokOtomatis ?? false,
            })),
          }),
        });
        tersimpan += res?.tersimpan ?? 0;
        dilewati += res?.dilewati ?? 0;
      } else {
        await delaySedikit();
        for (const p of potongan) {
          const siswa = db.dbGet(p.siswaId);
          if (!siswa) {
            dilewati++;
            continue;
          }
          const sisa = siswa.nilai.filter((n) => !(n.semester === p.nilai.semester && n.tahunAjaran === p.nilai.tahunAjaran));
          db.dbUpsert({ ...siswa, nilai: [...sisa, p.nilai] });
          tersimpan++;
        }
      }
      onProgress?.({ selesai: Math.min(i + UKURAN_KIRIMAN, items.length), total: items.length });
    }
  } finally {
    hapusCache("siswa:");
  }
  return { tersimpan, dilewati };
}

export async function simpanNilaiUntukSiswa(siswaId: string, nilaiBaru: NilaiSemester): Promise<Siswa | null> {
  const siswa = pakaiApiSungguhan ? await getSiswaById(siswaId) : db.dbGet(siswaId);
  if (!siswa) return null;
  // Satu nilai per semester + tahun ajaran (nama kelas boleh berbeda)
  const idx = siswa.nilai.findIndex((n) => n.semester === nilaiBaru.semester && n.tahunAjaran === nilaiBaru.tahunAjaran);
  const nilaiUpdated = [...siswa.nilai];
  if (idx === -1) nilaiUpdated.push(nilaiBaru);
  else nilaiUpdated[idx] = nilaiBaru;
  if (pakaiApiSungguhan) return saveSiswa({ ...siswa, nilai: nilaiUpdated });
  await delaySedikit();
  const hasil = db.dbUpsert({ ...siswa, nilai: nilaiUpdated });
  hapusCache("siswa:");
  return hasil;
}

export async function listKelasTersedia(): Promise<string[]> {
  // ENDPOINT LARAVEL: GET /api/kelas -> hanya kelas yang benar-benar ada di data
  if (pakaiApiSungguhan) {
    return (await panggil<string[]>("/kelas")) ?? [];
  }
  await delaySedikit();
  return Array.from(new Set(db.dbList().map((s) => s.kelas).filter(Boolean))).sort();
}

/** Tahun ajaran yang sudah punya data nilai/riwayat, dari yang terbaru, plus tahun ajaran aktif. */
export async function listTahunAjaranTersedia(): Promise<string[]> {
  const semua = await getSiswaList();
  const set = new Set<string>();
  semua.forEach((s) => s.nilai.forEach((n) => n.tahunAjaran && set.add(n.tahunAjaran)));
  semua.forEach((s) => s.riwayatKelas?.forEach((r) => r.tahunAjaran && set.add(r.tahunAjaran)));
  set.add(tahunAjaranSekarang().label);
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

export function getPengaturan(): Promise<PengaturanSekolah> {
  return dariCache("pengaturan", TTL_REFERENSI, ambilPengaturan);
}

async function ambilPengaturan(): Promise<PengaturanSekolah> {
  // ENDPOINT LARAVEL: GET /api/pengaturan
  if (pakaiApiSungguhan) {
    const res = await panggil<ApiEnvelope<Partial<PengaturanSekolah>>>("/pengaturan");
    return gabungkanDenganDefault(res?.data);
  }
  return db.dbGetPengaturan();
}

export async function simpanPengaturan(p: PengaturanSekolah): Promise<PengaturanSekolah> {
  // ENDPOINT LARAVEL: PUT /api/pengaturan
  try {
    if (pakaiApiSungguhan) {
      const res = await panggil<ApiEnvelope<Partial<PengaturanSekolah>>>("/pengaturan", {
        method: "PUT",
        body: JSON.stringify(p),
      });
      return gabungkanDenganDefault(res?.data);
    }
    await delaySedikit();
    return db.dbSetPengaturan(p);
  } finally {
    hapusCache("pengaturan");
  }
}

// ============================================================
// TAHUN AJARAN / TAHUN MASUK (dari database)
// ============================================================

export interface TahunMasukItem {
  tahunMulai: number; // 2026
  label: string; // "2026/2027"
  angkatan: string; // "26"
  jumlahSiswa: number;
}

const KUNCI_TAHUN_LOKAL = "buku-induk:tahun-ajaran-tambahan";

function tahunLokalTambahan(): number[] {
  try {
    return JSON.parse(window.localStorage.getItem(KUNCI_TAHUN_LOKAL) ?? "[]") as number[];
  } catch {
    return [];
  }
}

function bentukTahun(t: number, jumlah: number): TahunMasukItem {
  return { tahunMulai: t, label: `${t}/${t + 1}`, angkatan: String(t).slice(-2), jumlahSiswa: jumlah };
}

/** Daftar tahun masuk yang ada di database, terbaru di atas. Dipakai dropdown impor & tab Data Siswa. */
export function listTahunMasuk(): Promise<TahunMasukItem[]> {
  return dariCache("tahun:list", TTL_REFERENSI, ambilTahunMasuk);
}

async function ambilTahunMasuk(): Promise<TahunMasukItem[]> {
  // ENDPOINT LARAVEL: GET /api/tahun-ajaran -> { data: TahunMasukItem[] }
  if (pakaiApiSungguhan) {
    return (await panggil<ApiEnvelope<TahunMasukItem[]>>("/tahun-ajaran"))?.data ?? [];
  }
  await delaySedikit();
  const siswa = db.dbList();
  const set = new Set<number>([...tahunLokalTambahan(), tahunAjaranSekarang().tahunMulai]);
  siswa.forEach((s) => s.tahunMasuk && set.add(s.tahunMasuk));
  return Array.from(set)
    .sort((a, b) => b - a)
    .map((t) => bentukTahun(t, siswa.filter((s) => s.tahunMasuk === t).length));
}

/** Tambah tahun ajaran baru (mis. 2027 -> TA 2027/2028, angkatan 27). */
export async function tambahTahunAjaran(tahunMulai: number): Promise<TahunMasukItem> {
  try {
    return await tambahTahunKeSumber(tahunMulai);
  } finally {
    // Tahun baru mengubah daftar tahun dan juga aturan 3 angkatan (siapa yang lulus)
    hapusCache("tahun:", "siswa:");
  }
}

async function tambahTahunKeSumber(tahunMulai: number): Promise<TahunMasukItem> {
  // ENDPOINT LARAVEL: POST /api/tahun-ajaran { tahunMulai } -> { data: TahunMasukItem }
  if (pakaiApiSungguhan) {
    const res = await panggil<ApiEnvelope<TahunMasukItem>>("/tahun-ajaran", {
      method: "POST",
      body: JSON.stringify({ tahunMulai }),
    });
    if (!res) throw new ApiError("Tahun ajaran gagal ditambahkan.");
    return res.data;
  }
  const ada = (await listTahunMasuk()).some((t) => t.tahunMulai === tahunMulai);
  if (ada) throw new ApiError("Tahun ajaran tersebut sudah ada.");
  window.localStorage.setItem(KUNCI_TAHUN_LOKAL, JSON.stringify([...tahunLokalTambahan(), tahunMulai]));
  return bentukTahun(tahunMulai, 0);
}

// ============================================================
// LOGIN & AKUN
// ============================================================

interface HasilLogin {
  token: string;
  user: AkunLogin;
}

export async function loginStaf(username: string, password: string): Promise<HasilLogin> {
  // ENDPOINT LARAVEL: POST /api/auth/login { username, password } -> { token, user }
  const res = await panggil<HasilLogin>("/auth/login", { method: "POST", body: JSON.stringify({ username, password }) });
  if (!res) throw new ApiError("Login gagal.");
  return res;
}

export async function loginKodePengawas(kode: string): Promise<HasilLogin> {
  // ENDPOINT LARAVEL: POST /api/auth/login-pengawas { kode } -> { token, user }
  const res = await panggil<HasilLogin>("/auth/login-pengawas", { method: "POST", body: JSON.stringify({ kode }) });
  if (!res) throw new ApiError("Login gagal.");
  return res;
}

export async function ambilProfil(): Promise<AkunLogin> {
  const res = await panggil<{ user: AkunLogin }>("/auth/me");
  if (!res) throw new ApiError("Sesi tidak ditemukan.");
  return res.user;
}

export async function keluarServer(): Promise<void> {
  await panggil("/auth/logout", { method: "POST" });
}

export interface UserStaf {
  id: string;
  nama: string;
  username: string;
  email: string | null;
  peran: "super_admin" | "admin";
  jabatan: string | null;
  aktif: boolean;
  terakhirLogin: string | null;
}

export interface InputUserStaf {
  nama: string;
  username: string;
  email: string;
  password: string;
  peran: "super_admin" | "admin";
  jabatan: string;
  aktif: boolean;
}

export async function listUserStaf(): Promise<UserStaf[]> {
  return (await panggil<ApiEnvelope<UserStaf[]>>("/users"))?.data ?? [];
}

export async function simpanUserStaf(input: InputUserStaf, id?: string): Promise<UserStaf> {
  const res = await panggil<ApiEnvelope<UserStaf>>(id ? `/users/${id}` : "/users", {
    method: id ? "PUT" : "POST",
    body: JSON.stringify({ ...input, email: input.email || null }),
  });
  if (!res) throw new ApiError("Akun gagal disimpan.");
  return res.data;
}

export async function hapusUserStaf(id: string): Promise<void> {
  await panggil(`/users/${id}`, { method: "DELETE" });
}

export interface KodePengawasItem {
  id: string;
  kode: string;
  nama: string;
  keterangan: string | null;
  status: "aktif" | "kedaluwarsa" | "dicabut";
  dibuatOleh: string | null;
  dibuatPada: string;
  kedaluwarsa: string;
  terakhirLogin: string | null;
  jumlahLogin: number;
}

export async function listKodePengawas(): Promise<KodePengawasItem[]> {
  return (await panggil<ApiEnvelope<KodePengawasItem[]>>("/kode-pengawas"))?.data ?? [];
}

export async function buatKodePengawas(nama: string, keterangan: string): Promise<KodePengawasItem> {
  const res = await panggil<ApiEnvelope<KodePengawasItem>>("/kode-pengawas", {
    method: "POST",
    body: JSON.stringify({ nama, keterangan: keterangan || null }),
  });
  if (!res) throw new ApiError("Kode gagal dibuat.");
  return res.data;
}

export async function cabutKodePengawas(id: string): Promise<void> {
  await panggil(`/kode-pengawas/${id}/cabut`, { method: "POST" });
}

export async function hapusKodePengawas(id: string): Promise<void> {
  await panggil(`/kode-pengawas/${id}`, { method: "DELETE" });
}

// ============================================================
// TEMPLATE MAPEL NILAI (untuk rekomendasi antar-kelas)
// ============================================================

const KUNCI_TEMPLATE_LOKAL = "buku-induk:template-mapel";

export async function getTemplateTersimpan(): Promise<PetaTemplate> {
  try {
    if (pakaiApiSungguhan) {
      // ENDPOINT LARAVEL: GET /api/template-mapel -> { data: { [kunci]: TemplateTersimpan } }
      return (await panggil<ApiEnvelope<PetaTemplate>>("/template-mapel"))?.data ?? {};
    }
    const raw = typeof window !== "undefined" ? window.localStorage.getItem(KUNCI_TEMPLATE_LOKAL) : null;
    return raw ? (JSON.parse(raw) as PetaTemplate) : {};
  } catch {
    return {};
  }
}

export async function simpanTemplateTersimpan(kunci: string, t: TemplateTersimpan): Promise<void> {
  if (pakaiApiSungguhan) {
    // ENDPOINT LARAVEL: PUT /api/template-mapel { kunci, angkatan, tingkat, jurusan, semester, mapel }
    await panggil("/template-mapel", { method: "PUT", body: JSON.stringify({ kunci, ...t }) });
    return;
  }
  const semua = await getTemplateTersimpan();
  semua[kunci] = { ...t, diperbarui: new Date().toISOString() };
  window.localStorage.setItem(KUNCI_TEMPLATE_LOKAL, JSON.stringify(semua));
}
