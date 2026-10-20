// Model data mengikuti struktur "Lembar Buku Induk Peserta Didik SMK" (Bagian A - J)

export interface OrangTua {
  nama: string;
  tempatLahir: string;
  tanggalLahir: string;
  kewarganegaraan: string;
  pendidikanTertinggi: string;
  pekerjaan: string;
  penghasilan: string;
  alamat: string;
}

export interface Wali extends OrangTua {
  hubungan: string;
}

export interface RiwayatPenyakit {
  id: string;
  jenisPenyakit: string;
  kelas: string;
  tahun: string;
  lamaSakit: string;
  keterangan: string;
}

export type NilaiKepribadian = "Baik" | "Cukup" | "Kurang" | "";

export interface KepribadianAspek {
  aspek: string;
  nilai: NilaiKepribadian;
}

export interface Beasiswa {
  id: string;
  tahun: string;
  dari: string;
}

export interface KehadiranSemester {
  id: string;
  kelas: string;
  semester: 1 | 2;
  hadirJumlah: string;
  hadirPersen: string;
  sakit: string;
  izin: string;
  alpa: string;
  jumlahTidakHadir: string;
  persenTidakHadir: string;
  hariEfektif: string;
}

export interface NilaiMapel {
  mapel: string;
  nilai: string;
  nilaiIjazah?: string; // khusus rapor Kelas XII Semester 2
}

export interface Ketidakhadiran {
  sakit: string;
  izin: string;
  tanpaKeterangan: string;
}

export interface PklInfo {
  namaInstansi: string;
  alamat: string;
  lamaBulan: string;
  keterangan: string;
}

export interface KeputusanAkhirTahun {
  naikTidakNaik: string; // "Naik" | "Tidak Naik" | ""
  tanggalKeputusanNaik: string;
  lulusTidakLulus: string; // "Lulus" | "Tidak Lulus" | ""
  tanggalKeputusanLulus: string;
}

export interface NilaiSemester {
  id: string;
  kelas: string;
  semester: string;
  tahunAjaran: string;
  mapel: NilaiMapel[];
  ketidakhadiran?: Ketidakhadiran;
  catatanAkhirSemester?: string;
  pkl?: PklInfo; // khusus Kelas XII Semester 2
  keputusanAkhirTahun?: KeputusanAkhirTahun;
  sumberFile?: string;
  cocokOtomatis?: boolean;
}

export interface RiwayatKelas {
  id: string;
  tahunAjaran: string;
  kelas: string;
  keterangan?: string; // mis. "Naik kelas", "Lulus", "Data awal import"
}

export type StatusSiswa = "aktif" | "lulus" | "pindah" | "putus_sekolah" | "dikeluarkan";
export type AsalData = "dapodik_baru" | "dapodik_lama" | "manual";

export interface Siswa {
  id: string;
  noUrut: string;
  nomorInduk: string;
  nisn: string;
  fotoUrl?: string;

  // A. Keterangan Pribadi Siswa
  namaLengkap: string;
  namaPanggilan: string;
  jenisKelamin: "Laki-laki" | "Perempuan" | "";
  tempatLahir: string;
  tanggalLahir: string;
  agama: string;
  kewarganegaraan: string;
  anakKe: string;
  jumlahSaudaraKandung: string;
  jumlahSaudaraTiri: string;
  jumlahSaudaraAngkat: string;
  statusYatimPiatu: string;
  bahasaSehariHari: string;

  // B. Keterangan Tempat Tinggal Siswa
  alamat: string;
  noTelepon: string;
  tinggalDengan: string;
  jarakKeSekolah: string;
  transportasi: string;

  // C. Keterangan Jasmani dan Kesehatan Siswa
  beratBadanMasuk: string;
  beratBadanKeluar: string;
  tinggiBadanMasuk: string;
  tinggiBadanKeluar: string;
  golonganDarah: string;
  riwayatPenyakit: RiwayatPenyakit[];
  kelainanJasmani: string;

  // D. Keterangan Pendidikan Sebelumnya
  tanggalDiterimaBaru: string;
  asalSmp: string;
  tanggalNoIjazahSmp: string;
  tahunNoSkhun: string;
  diterimaSebagaiPindahan: boolean;
  tanggalDiterimaPindahan: string;
  diKelasPindahan: string;
  dariSekolahPindahan: string;
  asalSmpPindahan: string;
  tanggalNoIjazahSmpPindahan: string;
  tahunNoSkhunPindahan: string;
  alasanPindahMasuk: string;

  // E. Keterangan Orang Tua Kandung
  ayah: OrangTua;
  ibu: OrangTua;

  // F. Keterangan Wali
  wali: Wali;

  // G. Keterangan Intelegensi, Kepribadian, Prestasi
  iq: string;
  tanggalTesIq: string;
  kepribadian: KepribadianAspek[];
  prestasiKesenian: string;
  prestasiOlahraga: string;
  prestasiKemasyarakatan: string;
  prestasiPramuka: string;
  prestasiKaryaTulis: string;
  prestasiLainnya: string;
  beasiswa: Beasiswa[];

  // H. Keterangan Kehadiran
  kehadiran: KehadiranSemester[];

  // I. Meninggalkan Sekolah
  tamatTanggal: string;
  tamatNoIjazah: string;
  melanjutkanKe: string;
  alamatLanjut: string;
  pindahSekolahKe: string;
  tanggalPindahKeluar: string;
  dariKelasKeluar: string;
  alamatSekolahPindah: string;
  alasanPindahKeluar: string;
  putusSekolahTanggal: string;
  putusSekolahAlasan: string;

  // J. Lain-lain
  catatanPenting: string;

  // Meta / non-form
  kelas: string;
  jurusan: string; // mis. "TKJ", "RPL", "AKL" — langsung dari Dapodik, tidak perlu verifikasi manual
  tahunMasuk: number | null; // tahun masuk 4 digit, mis. 2026 -> angkatan "26" (dipilih operator saat impor)
  status: StatusSiswa;
  asalData: AsalData;
  nilai: NilaiSemester[];
  riwayatKelas: RiwayatKelas[];
  updatedAt: string;
}

export const emptyOrangTua = (): OrangTua => ({
  nama: "",
  tempatLahir: "",
  tanggalLahir: "",
  kewarganegaraan: "",
  pendidikanTertinggi: "",
  pekerjaan: "",
  penghasilan: "",
  alamat: "",
});

export const emptySiswa = (overrides: Partial<Siswa> = {}): Siswa => ({
  id: crypto.randomUUID(),
  noUrut: "",
  nomorInduk: "",
  nisn: "",
  namaLengkap: "",
  namaPanggilan: "",
  jenisKelamin: "",
  tempatLahir: "",
  tanggalLahir: "",
  agama: "",
  kewarganegaraan: "Indonesia",
  anakKe: "",
  jumlahSaudaraKandung: "",
  jumlahSaudaraTiri: "",
  jumlahSaudaraAngkat: "",
  statusYatimPiatu: "",
  bahasaSehariHari: "",
  alamat: "",
  noTelepon: "",
  tinggalDengan: "",
  jarakKeSekolah: "",
  transportasi: "",
  beratBadanMasuk: "",
  beratBadanKeluar: "",
  tinggiBadanMasuk: "",
  tinggiBadanKeluar: "",
  golonganDarah: "",
  riwayatPenyakit: [],
  kelainanJasmani: "",
  tanggalDiterimaBaru: "",
  asalSmp: "",
  tanggalNoIjazahSmp: "",
  tahunNoSkhun: "",
  diterimaSebagaiPindahan: false,
  tanggalDiterimaPindahan: "",
  diKelasPindahan: "",
  dariSekolahPindahan: "",
  asalSmpPindahan: "",
  tanggalNoIjazahSmpPindahan: "",
  tahunNoSkhunPindahan: "",
  alasanPindahMasuk: "",
  ayah: emptyOrangTua(),
  ibu: emptyOrangTua(),
  wali: { ...emptyOrangTua(), hubungan: "" },
  iq: "",
  tanggalTesIq: "",
  kepribadian: [
    { aspek: "Disiplin/ketertiban", nilai: "" },
    { aspek: "Prakarsa/kreativitas", nilai: "" },
    { aspek: "Tanggung jawab", nilai: "" },
    { aspek: "Penyesuaian diri", nilai: "" },
    { aspek: "Kemantapan emosi", nilai: "" },
    { aspek: "Kerjasama", nilai: "" },
  ],
  prestasiKesenian: "",
  prestasiOlahraga: "",
  prestasiKemasyarakatan: "",
  prestasiPramuka: "",
  prestasiKaryaTulis: "",
  prestasiLainnya: "",
  beasiswa: [],
  kehadiran: [],
  tamatTanggal: "",
  tamatNoIjazah: "",
  melanjutkanKe: "",
  alamatLanjut: "",
  pindahSekolahKe: "",
  tanggalPindahKeluar: "",
  dariKelasKeluar: "",
  alamatSekolahPindah: "",
  alasanPindahKeluar: "",
  putusSekolahTanggal: "",
  putusSekolahAlasan: "",
  catatanPenting: "",
  kelas: "",
  jurusan: "",
  tahunMasuk: null,
  status: "aktif",
  asalData: "manual",
  nilai: [],
  riwayatKelas: [],
  updatedAt: new Date().toISOString(),
  ...overrides,
});

// Kolom yang dianggap "wajib lengkap" untuk indikator kelengkapan buku induk.
// path mendukung notasi titik untuk object bersarang, mis. "ayah.nama"
export const REQUIRED_FIELD_PATHS: { path: string; label: string; section: string }[] = [
  { path: "namaLengkap", label: "Nama lengkap", section: "A. Pribadi" },
  { path: "jenisKelamin", label: "Jenis kelamin", section: "A. Pribadi" },
  { path: "tempatLahir", label: "Tempat lahir", section: "A. Pribadi" },
  { path: "tanggalLahir", label: "Tanggal lahir", section: "A. Pribadi" },
  { path: "agama", label: "Agama", section: "A. Pribadi" },
  { path: "kewarganegaraan", label: "Kewarganegaraan", section: "A. Pribadi" },
  { path: "anakKe", label: "Anak ke", section: "A. Pribadi" },
  { path: "nisn", label: "NISN", section: "A. Pribadi" },
  { path: "alamat", label: "Alamat peserta didik", section: "B. Tempat Tinggal" },
  { path: "tinggalDengan", label: "Selama bersekolah tinggal dengan", section: "B. Tempat Tinggal" },
  { path: "golonganDarah", label: "Golongan darah", section: "C. Jasmani & Kesehatan" },
  { path: "asalSmp", label: "Asal SMP/MTs", section: "D. Pendidikan Sebelumnya" },
  { path: "tanggalNoIjazahSmp", label: "Tanggal & No. Ijazah SMP", section: "D. Pendidikan Sebelumnya" },
  { path: "ayah.nama", label: "Nama ayah kandung", section: "E. Orang Tua Kandung" },
  { path: "ayah.pekerjaan", label: "Pekerjaan ayah", section: "E. Orang Tua Kandung" },
  { path: "ibu.nama", label: "Nama ibu kandung", section: "E. Orang Tua Kandung" },
  { path: "ibu.pekerjaan", label: "Pekerjaan ibu", section: "E. Orang Tua Kandung" },
  { path: "kelas", label: "Kelas", section: "Meta" },
  { path: "jurusan", label: "Jurusan", section: "Meta" },
];

function getByPath(obj: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((acc, key) => {
    if (acc && typeof acc === "object" && key in (acc as Record<string, unknown>)) {
      return (acc as Record<string, unknown>)[key];
    }
    return undefined;
  }, obj);
}

export function isFieldEmpty(siswa: Siswa, path: string): boolean {
  const val = getByPath(siswa, path);
  return val === undefined || val === null || String(val).trim() === "";
}

export function hitungKelengkapan(siswa: Siswa) {
  const kosong = REQUIRED_FIELD_PATHS.filter((f) => isFieldEmpty(siswa, f.path));
  const total = REQUIRED_FIELD_PATHS.length;
  const terisi = total - kosong.length;
  return {
    persen: total === 0 ? 100 : Math.round((terisi / total) * 100),
    kosong,
    terisi,
    total,
  };
}
