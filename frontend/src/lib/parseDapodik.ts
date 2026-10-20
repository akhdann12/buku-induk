import { Siswa, OrangTua, emptySiswa } from "@/types/siswa";
import { Tingkat, tingkatDariKelas } from "@/lib/templateMapel";
import { PengaturanSekolah, buatPembuatNis, polaNis } from "./pengaturan";

// Setiap field Buku Induk yang bisa diisi dari file Dapodik, lengkap dengan
// beberapa kemungkinan nama kolom yang biasa dipakai Dapodik/Excel sekolah.
// Dipakai untuk MENEBAK pemetaan kolom secara otomatis; guru/TU tetap bisa
// mengoreksi pemetaan ini secara manual sebelum data disimpan.
export const DAPODIK_FIELD_DEFS: { field: string; label: string; aliases: string[] }[] = [
  { field: "nisn", label: "NISN", aliases: ["nisn"] },
  { field: "nomorInduk", label: "Nomor Induk / NIS", aliases: ["nis", "nipd", "nomor induk", "no induk"] },
  { field: "namaLengkap", label: "Nama Lengkap", aliases: ["nama peserta didik", "nama siswa", "nama lengkap", "nama"] },
  { field: "namaPanggilan", label: "Nama Panggilan", aliases: ["nama panggilan", "panggilan"] },
  { field: "jenisKelamin", label: "Jenis Kelamin", aliases: ["jenis kelamin", "jk", "gender"] },
  { field: "tempatLahir", label: "Tempat Lahir", aliases: ["tempat lahir"] },
  { field: "tanggalLahir", label: "Tanggal Lahir", aliases: ["tanggal lahir", "tgl lahir"] },
  { field: "agama", label: "Agama", aliases: ["agama"] },
  { field: "kewarganegaraan", label: "Kewarganegaraan", aliases: ["kewarganegaraan", "wni"] },
  { field: "anakKe", label: "Anak Ke", aliases: ["anak ke", "anak keberapa"] },
  { field: "bahasaSehariHari", label: "Bahasa Sehari-hari", aliases: ["bahasa sehari-hari", "bahasa"] },
  { field: "alamat", label: "Alamat", aliases: ["alamat", "alamat jalan", "alamat peserta didik"] },
  { field: "noTelepon", label: "No. Telepon", aliases: ["no telepon", "no hp", "nomor hp", "telepon", "no. tlp"] },
  { field: "asalSmp", label: "Asal Sekolah (SMP/MTs)", aliases: ["asal sekolah", "sekolah asal", "nama sekolah asal", "asal smp"] },
  { field: "kelas", label: "Rombel / Kelas", aliases: ["rombel", "kelas", "nama rombel"] },
  { field: "jurusan", label: "Jurusan / Kompetensi Keahlian", aliases: ["jurusan", "kompetensi keahlian", "program keahlian", "prodi"] },
  { field: "ayah.nama", label: "Nama Ayah", aliases: ["nama ayah", "ayah kandung"] },
  { field: "ayah.pekerjaan", label: "Pekerjaan Ayah", aliases: ["pekerjaan ayah"] },
  { field: "ayah.pendidikanTertinggi", label: "Pendidikan Ayah", aliases: ["pendidikan ayah", "pendidikan terakhir ayah"] },
  { field: "ibu.nama", label: "Nama Ibu", aliases: ["nama ibu", "ibu kandung"] },
  { field: "ibu.pekerjaan", label: "Pekerjaan Ibu", aliases: ["pekerjaan ibu"] },
  { field: "ibu.pendidikanTertinggi", label: "Pendidikan Ibu", aliases: ["pendidikan ibu", "pendidikan terakhir ibu"] },
];

export type ColumnMapping = Record<string, string | null>; // field -> header asli di file

function normalizeHeader(h: string): string {
  return h.toLowerCase().trim().replace(/[_.]/g, " ").replace(/\s+/g, " ");
}

export function guessMapping(headers: string[]): ColumnMapping {
  const mapping: ColumnMapping = {};
  const normalizedHeaders = headers.map((h) => ({ original: h, normalized: normalizeHeader(h) }));

  for (const def of DAPODIK_FIELD_DEFS) {
    const found = normalizedHeaders.find((h) => def.aliases.includes(h.normalized));
    mapping[def.field] = found ? found.original : null;
  }
  return mapping;
}

/** Tanggal dari Excel bisa berupa objek Date atau teks "dd/mm/yyyy"; database hanya menerima "yyyy-mm-dd". */
function normalizeTanggal(raw: unknown): string {
  if (raw instanceof Date) {
    if (isNaN(raw.getTime())) return "";
    const p2 = (n: number) => String(n).padStart(2, "0");
    return `${raw.getFullYear()}-${p2(raw.getMonth() + 1)}-${p2(raw.getDate())}`;
  }
  const t = String(raw ?? "").trim();
  const dmy = t.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
  return t;
}

function setByPath(obj: Record<string, unknown>, path: string, value: unknown) {
  const parts = path.split(".");
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i];
    if (typeof cur[key] !== "object" || cur[key] === null) cur[key] = {};
    cur = cur[key] as Record<string, unknown>;
  }
  cur[parts[parts.length - 1]] = value;
}

function normalizeJenisKelamin(raw: unknown): "Laki-laki" | "Perempuan" | "" {
  const v = String(raw ?? "").trim().toUpperCase();
  if (["L", "LAKI-LAKI", "LAKI LAKI", "M", "PRIA"].includes(v)) return "Laki-laki";
  if (["P", "PEREMPUAN", "F", "WANITA"].includes(v)) return "Perempuan";
  return "";
}

/** Kalau kolom "jurusan" tidak ada di file, coba tebak dari nama kelas, mis. "X TKJ 1" -> "TKJ". */
function tebakJurusanDariKelas(kelas: string): string {
  const bagian = kelas.trim().split(/\s+/).filter(Boolean);
  // buang token tingkat (X/XI/XII) dan token angka rombel di akhir, sisanya dianggap jurusan
  const tanpaTingkat = bagian.filter((b) => !/^(X|XI|XII)$/i.test(b));
  const tanpaAngkaAkhir = tanpaTingkat.filter((b, i) => !(i === tanpaTingkat.length - 1 && /^\d+$/.test(b)));
  return tanpaAngkaAkhir.join(" ").toUpperCase();
}

const KATA_SAMBUNG_JURUSAN = new Set(["dan", "&", "di", "untuk", "dalam", "pada", "serta"]);

/**
 * Dapodik sering menulis kompetensi keahlian lengkap ("Teknik Komputer dan Jaringan").
 * Buku induk memakai singkatannya ("TKJ"). Nilai yang sudah pendek/berupa singkatan dibiarkan.
 */
export function singkatJurusan(nama: string): string {
  const bersih = nama.trim();
  if (!bersih) return "";
  const kata = bersih.split(/\s+/);
  if (kata.length === 1 || bersih.length <= 6) return bersih.toUpperCase();
  return kata
    .filter((k) => !KATA_SAMBUNG_JURUSAN.has(k.toLowerCase()))
    .map((k) => k[0])
    .join("")
    .toUpperCase();
}

/** Ubah baris mentah hasil parsing Excel/CSV menjadi objek Partial<Siswa> memakai mapping kolom. */
export function applyMapping(rows: Record<string, unknown>[], mapping: ColumnMapping): Partial<Siswa>[] {
  return rows.map((row) => {
    const partial: Record<string, unknown> = {};
    for (const def of DAPODIK_FIELD_DEFS) {
      const header = mapping[def.field];
      if (!header) continue;
      let value = row[header];
      if (value === undefined || value === null) continue;
      if (def.field === "jenisKelamin") value = normalizeJenisKelamin(value);
      else if (def.field === "tanggalLahir") value = normalizeTanggal(value);
      else value = String(value).trim();
      setByPath(partial, def.field, value);
    }
    // Jurusan tidak ketemu kolomnya secara eksplisit -> coba tebak dari nama kelas
    if (!partial.jurusan && typeof partial.kelas === "string" && partial.kelas) {
      const tebakan = tebakJurusanDariKelas(partial.kelas);
      if (tebakan) partial.jurusan = tebakan;
    }
    if (typeof partial.jurusan === "string") partial.jurusan = singkatJurusan(partial.jurusan);
    return partial as Partial<Siswa>;
  });
}

export interface HasilPemilahanImport {
  siswaBaru: Siswa[]; // belum ada di database -> langsung disimpan aktif (kelas/jurusan sudah pasti dari Dapodik)
  siswaLama: { existing: Siswa; incoming: Partial<Siswa>; perubahan: string[] }[]; // sudah ada -> dilewati
}

export interface OpsiPemilahan {
  /** Tahun masuk yang dipilih operator untuk SELURUH baris di file ini. */
  tahunMasuk: number;
  pengaturan: PengaturanSekolah;
}

/**
 * Pisahkan baris hasil import menjadi "siswa baru" (belum tercatat) vs "siswa lama"
 * (sudah ada di Buku Induk, dicocokkan lewat NISN).
 *
 * - Siswa baru langsung dicatat dengan tahun masuk pilihan operator. Jurusan & kelas sudah
 *   ikut dari file Dapodik. Kalau file tidak membawa NIS, NIS dibuat dari aturan di Pengaturan.
 * - Siswa yang sudah ada (NISN sama) DILEWATI, tidak ditimpa. Dapodik selalu mengirim ulang seluruh data,
 *   jadi hanya siswa yang benar-benar baru yang dimasukkan.
 */
export function pisahkanBaruDanLama(
  incomingList: Partial<Siswa>[],
  existingList: Siswa[],
  opsi: OpsiPemilahan
): HasilPemilahanImport {
  const { tahunMasuk, pengaturan } = opsi;

  // Semua NIS yang sudah ada di database. Dipakai supaya NIS baru tidak pernah kembar.
  const pembuatNis = buatPembuatNis(
    polaNis(pengaturan),
    tahunMasuk,
    existingList.map((e) => e.nomorInduk)
  );

  const siswaBaru: Siswa[] = [];
  const siswaLama: HasilPemilahanImport["siswaLama"] = [];

  // Pencarian lewat Map (bukan find berulang) supaya tetap cepat untuk ratusan sampai ribuan siswa
  const kunciNama = (nama?: string, tgl?: string) => `${(nama ?? "").trim().toLowerCase()}|${(tgl ?? "").trim()}`;
  const perNisn = new Map<string, Siswa>();
  const perNama = new Map<string, Siswa>();
  for (const e of existingList) {
    if (e.nisn?.trim()) perNisn.set(e.nisn.trim(), e);
    if (e.namaLengkap && e.tanggalLahir) perNama.set(kunciNama(e.namaLengkap, e.tanggalLahir), e);
  }
  const sudahDiFile = new Set<string>(); // baris dobel di file yang sama

  for (const incoming of incomingList) {
    const nisn = incoming.nisn?.trim() ?? "";
    // Dicocokkan lewat NISN; kalau file tidak membawa NISN, lewat nama + tanggal lahir
    const existing = nisn ? perNisn.get(nisn) : incoming.namaLengkap && incoming.tanggalLahir ? perNama.get(kunciNama(incoming.namaLengkap, incoming.tanggalLahir)) : undefined;

    const kunciFile = nisn || kunciNama(incoming.namaLengkap, incoming.tanggalLahir);
    if (!existing && kunciFile !== "|" && sudahDiFile.has(kunciFile)) continue;
    if (!existing && kunciFile !== "|") sudahDiFile.add(kunciFile);

    if (existing) {
      // Sudah ada di database: dilewati (tidak ditimpa), hanya dicatat untuk ringkasan
      siswaLama.push({ existing, incoming, perubahan: [] });
    } else {
      // NIS dari file dipakai kalau ada dan belum dipakai siswa lain; selain itu dibuat berurutan
      // sesuai urutan baris di file (26.K.001, 26.K.002, ...).
      let nomorInduk = (incoming.nomorInduk ?? "").trim();
      if (nomorInduk && !pembuatNis.sudahDipakai(nomorInduk)) pembuatNis.tandaiTerpakai(nomorInduk);
      else nomorInduk = pembuatNis.berikutnya();
      siswaBaru.push(
        emptySiswa({
          ...incoming,
          nomorInduk,
          tahunMasuk,
          status: "aktif",
          asalData: "dapodik_baru",
        })
      );
    }
  }

  return { siswaBaru, siswaLama };
}

// ============================================================
// IMPORT FULL 3 ANGKATAN: pembaca file "Daftar Peserta Didik" Dapodik asli
// (satu file berisi semua tingkat; angkatan dihitung otomatis dari rombel)
// ============================================================

/**
 * Pembaca file "Daftar Peserta Didik" hasil unduhan Dapodik (format asli).
 *
 * Ciri format aslinya (sudah dicek ke file sekolah):
 * - Ada beberapa baris judul di atas ("Daftar Peserta Didik", nama sekolah, "Tanggal Unduh: ...")
 * - Baris header baru muncul di baris ke-5, dan kolom Data Ayah / Data Ibu / Data Wali
 *   punya header dua tingkat (judul grup di baris atas, sub-judul di baris bawahnya)
 * - Rombel ditulis dengan tingkat berupa ANGKA ("10 TKJ 1", "12 RPL"), kadang tanpa nomor rombel
 * - File berisi seluruh siswa aktif dari semua tingkat sekaligus (tidak ada alumni)
 */

export interface MetaDapodik {
  /** "YYYY-MM-DD HH:MM:SS" dari baris "Tanggal Unduh", null kalau tidak ketemu */
  tanggalUnduh: string | null;
  /** Tebakan tahun ajaran dari tanggal unduh, mis. "2026/2027" */
  tahunAjaranTerdeteksi: string | null;
  namaSekolah: string;
}

export interface SiswaDapodik {
  nisn: string;
  tingkat: Tingkat | null;
  data: Partial<Siswa>;
}

export interface HasilBacaDapodik {
  siswa: SiswaDapodik[];
  meta: MetaDapodik;
  peringatan: string[];
}

type Sel = unknown;

const ROMAWI: Record<string, string> = { "10": "X", "11": "XI", "12": "XII" };

const norm = (v: Sel) => String(v ?? "").replace(/\s+/g, " ").trim().toLowerCase();

/** Sumber Dapodik kadang membawa karakter rusak (mis. "â€“" yang seharusnya "–"), dirapikan di sini. */
function perbaikiTeks(s: string): string {
  return s.replace(/â€“/g, "–").replace(/â€”/g, "—").replace(/â€™/g, "’").replace(/Â/g, "");
}

function teks(v: Sel): string {
  if (v === null || v === undefined) return "";
  return perbaikiTeks(String(v)).replace(/\s+/g, " ").trim();
}

/** Angka > 0 jadi string, selain itu kosong (Dapodik memakai 0 untuk "belum diisi"). */
function angkaPositif(v: Sel): string {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? String(n) : "";
}

export function tahunAjaranDariTanggal(tanggal: string): string {
  const [y, m] = tanggal.split("-").map(Number);
  return m >= 7 ? `${y}/${y + 1}` : `${y - 1}/${y}`;
}

/** Angkatan = tahun ajaran saat kelompok siswa ini masuk kelas X. */
export function hitungAngkatan(tingkat: Tingkat, tahunAjaran: string): string {
  const mundur = tingkat === "X" ? 0 : tingkat === "XI" ? 1 : 2;
  const [awal, akhir] = tahunAjaran.split("/").map(Number);
  return `${awal - mundur}/${akhir - mundur}`;
}

export function uraiRombel(rombel: string): { tingkat: Tingkat | null; jurusan: string; kelas: string } {
  const m = rombel.trim().match(/^(\d{1,2}|XII|XI|X)\s+(.*?)(?:\s+(\d+))?$/i);
  if (!m) return { tingkat: null, jurusan: "", kelas: rombel.trim() };
  const tingkat = tingkatDariKelas(m[1]);
  const romawi = ROMAWI[m[1]] ?? m[1].toUpperCase();
  const jurusan = m[2].trim().toUpperCase();
  const kelas = `${romawi} ${jurusan}${m[3] ? ` ${m[3]}` : ""}`;
  return { tingkat, jurusan, kelas };
}

function bangunKunciKolom(atas: Sel[], bawah: Sel[]): string[] {
  let grup = "";
  return atas.map((a, i) => {
    const judul = norm(a);
    const sub = norm(bawah[i]);
    if (judul) grup = judul;
    return sub ? `${grup}|${sub}` : judul;
  });
}

export function bacaDaftarPesertaDidik(baris: Sel[][]): HasilBacaDapodik {
  // 1. cari baris header
  const idxHeader = baris.slice(0, 20).findIndex((r) => {
    const sel = r.map(norm);
    return sel.includes("nama") && sel.includes("nisn");
  });
  if (idxHeader < 0) {
    throw new Error(
      'Ini bukan file "Daftar Peserta Didik" dari Dapodik: baris header dengan kolom "Nama" dan "NISN" tidak ditemukan.'
    );
  }

  const adaSubHeader = (baris[idxHeader + 1] ?? []).some((c) => norm(c) === "tahun lahir");
  const kunci = bangunKunciKolom(baris[idxHeader], adaSubHeader ? baris[idxHeader + 1] : []);
  const awalData = idxHeader + (adaSubHeader ? 2 : 1);

  const idx = (k: string) => kunci.indexOf(k);
  const wajib = ["nama", "nisn", "rombel saat ini"];
  const hilang = wajib.filter((k) => idx(k) < 0);
  if (hilang.length) {
    throw new Error(`Kolom wajib tidak ditemukan di file: ${hilang.join(", ")}.`);
  }

  // 2. metadata dari baris judul
  let tanggalUnduh: string | null = null;
  for (const r of baris.slice(0, idxHeader)) {
    for (const c of r) {
      const m = String(c ?? "").match(/Tanggal Unduh:\s*(\d{4}-\d{2}-\d{2})(?:\s+(\d{2}:\d{2}:\d{2}))?/i);
      if (m) tanggalUnduh = `${m[1]} ${m[2] ?? "00:00:00"}`;
    }
  }
  const namaSekolah = teks((baris[1] ?? [])[0]);
  const meta: MetaDapodik = {
    tanggalUnduh,
    tahunAjaranTerdeteksi: tanggalUnduh ? tahunAjaranDariTanggal(tanggalUnduh.slice(0, 10)) : null,
    namaSekolah,
  };

  // 3. baca tiap siswa
  const peringatan: string[] = [];
  const siswa: SiswaDapodik[] = [];
  const nisnTerlihat = new Set<string>();
  let tanpaNisn = 0;
  let duplikat = 0;
  let rombelTakTerbaca = 0;

  for (const r of baris.slice(awalData)) {
    const ambil = (k: string) => (idx(k) >= 0 ? r[idx(k)] : "");
    const nama = teks(ambil("nama"));
    if (!nama) continue;

    const rawNisn = ambil("nisn");
    const nisn = typeof rawNisn === "number" ? String(rawNisn).padStart(10, "0") : teks(rawNisn);
    if (!nisn) {
      tanpaNisn++;
      continue;
    }
    if (nisnTerlihat.has(nisn)) {
      duplikat++;
      continue;
    }
    nisnTerlihat.add(nisn);

    const rombel = uraiRombel(teks(ambil("rombel saat ini")));
    if (!rombel.tingkat) rombelTakTerbaca++;

    const jk = teks(ambil("jk")).toUpperCase();
    const tglLahirMentah = ambil("tanggal lahir");
    const tanggalLahir =
      tglLahirMentah instanceof Date
        ? tglLahirMentah.toISOString().slice(0, 10)
        : /^\d{4}-\d{2}-\d{2}/.test(teks(tglLahirMentah))
        ? teks(tglLahirMentah).slice(0, 10)
        : "";

    const rt = angkaPositif(ambil("rt"));
    const rw = angkaPositif(ambil("rw"));
    const kel = teks(ambil("kelurahan"));
    const alamat = [
      teks(ambil("alamat")),
      rt && rw ? `RT ${rt}/RW ${rw}` : rt ? `RT ${rt}` : "",
      kel ? `Kel. ${kel}` : "",
      teks(ambil("kecamatan")),
    ]
      .filter(Boolean)
      .join(", ");

    const jarak = angkaPositif(ambil("jarak rumah ke sekolah (km)"));
    const sekolahAsal = teks(ambil("sekolah asal"));

    const orangTua = (grup: string): OrangTua => ({
      nama: teks(ambil(`${grup}|nama`)),
      tempatLahir: "",
      tanggalLahir: angkaPositif(ambil(`${grup}|tahun lahir`)), // Dapodik hanya menyimpan tahun lahir
      kewarganegaraan: "",
      pendidikanTertinggi: teks(ambil(`${grup}|jenjang pendidikan`)),
      pekerjaan: teks(ambil(`${grup}|pekerjaan`)),
      penghasilan: teks(ambil(`${grup}|penghasilan`)),
      alamat: "",
    });
    const ayah = orangTua("data ayah");
    const ibu = orangTua("data ibu");
    const wali = orangTua("data wali");

    const data: Partial<Siswa> = {
      namaLengkap: nama,
      nomorInduk: teks(ambil("nipd")),
      nisn,
      jenisKelamin: jk === "L" ? "Laki-laki" : jk === "P" ? "Perempuan" : "",
      tempatLahir: teks(ambil("tempat lahir")),
      tanggalLahir,
      agama: teks(ambil("agama")),
      alamat,
      tinggalDengan: teks(ambil("jenis tinggal")),
      transportasi: teks(ambil("alat transportasi")),
      noTelepon: teks(ambil("hp")) || teks(ambil("telepon")),
      kelas: rombel.kelas,
      jurusan: rombel.jurusan,
      asalSmp: sekolahAsal === "-" ? "" : sekolahAsal,
      anakKe: angkaPositif(ambil("anak ke-berapa")),
      beratBadanMasuk: angkaPositif(ambil("berat badan")),
      tinggiBadanMasuk: angkaPositif(ambil("tinggi badan")),
      jumlahSaudaraKandung: angkaPositif(ambil("jml. saudara kandung")),
      jarakKeSekolah: jarak ? `${jarak} km` : "",
      ayah,
      ibu,
      ...(wali.nama ? { wali: { ...wali, hubungan: "" } } : {}),
    };

    siswa.push({ nisn, tingkat: rombel.tingkat, data });
  }

  if (siswa.length === 0) peringatan.push("Tidak ada baris siswa yang bisa dibaca dari file ini.");
  if (tanpaNisn) peringatan.push(`${tanpaNisn} baris dilewati karena NISN-nya kosong.`);
  if (duplikat) peringatan.push(`${duplikat} baris dilewati karena NISN-nya kembar di dalam file.`);
  if (rombelTakTerbaca)
    peringatan.push(`${rombelTakTerbaca} siswa rombelnya tidak terbaca (format bukan "10 TKJ 1"), tingkatnya tidak diketahui.`);
  if (!tanggalUnduh) peringatan.push('Baris "Tanggal Unduh" tidak ditemukan, tahun ajaran harus diisi manual.');

  return { siswa, meta, peringatan };
}
