import { Siswa } from "@/types/siswa";

/** Peta section (A-J) ke field top-level yang termasuk di dalamnya, dipakai untuk menyorot section mana yang punya perubahan belum disimpan. */
export const SECTION_FIELD_MAP: Record<string, (keyof Siswa)[]> = {
  "sec-a": [
    "namaLengkap", "namaPanggilan", "jenisKelamin", "tempatLahir", "tanggalLahir", "agama", "kewarganegaraan",
    "anakKe", "jumlahSaudaraKandung", "jumlahSaudaraTiri", "jumlahSaudaraAngkat", "statusYatimPiatu",
    "bahasaSehariHari", "nisn", "nomorInduk", "kelas", "jurusan",
  ],
  "sec-b": ["alamat", "noTelepon", "tinggalDengan", "jarakKeSekolah", "transportasi"],
  "sec-c": ["beratBadanMasuk", "beratBadanKeluar", "tinggiBadanMasuk", "tinggiBadanKeluar", "golonganDarah", "riwayatPenyakit", "kelainanJasmani"],
  "sec-d": [
    "tanggalDiterimaBaru", "asalSmp", "tanggalNoIjazahSmp", "tahunNoSkhun", "diterimaSebagaiPindahan",
    "tanggalDiterimaPindahan", "diKelasPindahan", "dariSekolahPindahan", "asalSmpPindahan",
    "tanggalNoIjazahSmpPindahan", "tahunNoSkhunPindahan", "alasanPindahMasuk",
  ],
  "sec-e": ["ayah", "ibu"],
  "sec-f": ["wali"],
  "sec-g": ["iq", "tanggalTesIq", "kepribadian", "prestasiKesenian", "prestasiOlahraga", "prestasiKemasyarakatan", "prestasiPramuka", "prestasiKaryaTulis", "prestasiLainnya", "beasiswa"],
  "sec-h": ["kehadiran"],
  "sec-i": [
    "tamatTanggal", "tamatNoIjazah", "melanjutkanKe", "alamatLanjut", "pindahSekolahKe", "tanggalPindahKeluar",
    "dariKelasKeluar", "alamatSekolahPindah", "alasanPindahKeluar", "putusSekolahTanggal", "putusSekolahAlasan",
  ],
  "sec-j": ["catatanPenting"],
};

const LABEL_SECTION: Record<string, string> = {
  "sec-a": "A. Pribadi", "sec-b": "B. Tempat Tinggal", "sec-c": "C. Jasmani & Kesehatan",
  "sec-d": "D. Pendidikan Sebelumnya", "sec-e": "E. Orang Tua Kandung", "sec-f": "F. Wali",
  "sec-g": "G. Intelegensi & Prestasi", "sec-h": "H. Kehadiran", "sec-i": "I. Meninggalkan Sekolah", "sec-j": "J. Lain-lain",
};

/** Bandingkan dua data Siswa, kembalikan daftar field top-level yang nilainya beda. */
export function cariFieldBerubah(a: Siswa, b: Siswa): (keyof Siswa)[] {
  const semuaKey = Object.keys(a) as (keyof Siswa)[];
  return semuaKey.filter((key) => JSON.stringify(a[key]) !== JSON.stringify(b[key]));
}

/** Dari daftar field yang berubah, tentukan section mana saja (sec-a..sec-j) yang perlu disorot. */
export function sectionYangBerubah(fieldBerubah: (keyof Siswa)[]): Set<string> {
  const hasil = new Set<string>();
  for (const [sectionId, fields] of Object.entries(SECTION_FIELD_MAP)) {
    if (fields.some((f) => fieldBerubah.includes(f))) hasil.add(sectionId);
  }
  return hasil;
}

/** Ubah daftar section id yang berubah jadi label yang enak dibaca, dipakai di sticky bar. */
export function labelSection(sectionIds: Iterable<string>): string[] {
  return Array.from(sectionIds).map((id) => LABEL_SECTION[id] ?? id);
}
