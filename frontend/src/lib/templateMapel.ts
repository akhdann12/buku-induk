// Referensi mata pelajaran per tingkat (X / XI / XII), diambil dari format
// rapor Kurikulum Merdeka SMK fisik. Dipakai untuk:
// 1. Menyarankan/validasi nama kolom saat import nilai
// 2. Membuat file template Excel yang bisa diunduh sebelum import
//
// Mapel "wajib" di sini tetap SAMA tiap sekolah (ditentukan pemerintah).
// Mapel "Dasar Program Keahlian" / "Konsentrasi Keahlian" sengaja dikosongkan
// karena berbeda-beda tiap jurusan/sekolah — sekolah menambahkannya sendiri
// saat mengunduh template (ada baris kosong tambahan yang bisa diisi manual).

export type Tingkat = "X" | "XI" | "XII";

export interface MapelTemplate {
  kategori: string;
  mapel: string[];
}

const MAPEL_UMUM_X = ["Pendidikan Agama dan Budi Pekerti", "Pendidikan Pancasila dan Kewarganegaraan", "Bahasa Indonesia", "PJOK", "Sejarah", "Seni Budaya"];
const MAPEL_UMUM_XI_XII = ["Pendidikan Agama dan Budi Pekerti", "Pendidikan Pancasila dan Kewarganegaraan", "Bahasa Indonesia", "PJOK", "Sejarah"];

const MAPEL_KEJURUAN_X = ["Matematika", "Bahasa Inggris", "Informatika", "Projek IPAS"];
const MAPEL_KEJURUAN_XI_XII = ["Matematika", "Bahasa Inggris"];

export function templateMapelUntukTingkat(tingkat: Tingkat): MapelTemplate[] {
  if (tingkat === "X") {
    return [
      { kategori: "Mata Pelajaran Umum", mapel: [...MAPEL_UMUM_X, "Muatan Lokal"] },
      { kategori: "Mata Pelajaran Kejuruan", mapel: MAPEL_KEJURUAN_X },
      { kategori: "Dasar Program Keahlian (isi sesuai jurusan)", mapel: [] },
      { kategori: "Ekstrakurikuler", mapel: ["Pendidikan Kepramukaan"] },
    ];
  }
  return [
    { kategori: "Mata Pelajaran Umum", mapel: [...MAPEL_UMUM_XI_XII, "Muatan Lokal"] },
    { kategori: "Mata Pelajaran Kejuruan / Konsentrasi Keahlian (isi sesuai jurusan)", mapel: MAPEL_KEJURUAN_XI_XII },
    { kategori: "Ekstrakurikuler", mapel: ["Pendidikan Kepramukaan"] },
  ];
}

/**
 * Tebak tingkat (X/XI/XII) dari nama kelas. Mengerti gaya romawi ("X TKJ 1", "XII RPL 2")
 * dan gaya angka ala Dapodik ("10 TKJ 1", "12 RPL").
 */
export function tingkatDariKelas(kelas: string): Tingkat | null {
  const upper = kelas.trim().toUpperCase();
  const awal = upper.split(/\s+/)[0] ?? "";
  if (awal === "12") return "XII";
  if (awal === "11") return "XI";
  if (awal === "10") return "X";
  if (upper.startsWith("XII")) return "XII";
  if (upper.startsWith("XI")) return "XI";
  if (upper.startsWith("X")) return "X";
  return null;
}

/** Kelas XII Semester 2 punya kolom tambahan Nilai Ijazah + section PKL di rapor fisik. */
export function butuhFormatKhususIjazahDanPkl(tingkat: Tingkat | null, semester: string): boolean {
  return tingkat === "XII" && semester === "Semester 2";
}

/** Saran kelas tujuan saat proses kenaikan kelas, mis. "X TKJ 1" -> "XI TKJ 1". Kelas XII disarankan lulus (null). */
export function saranKelasNaik(kelasAsal: string): string | null {
  const tingkat = tingkatDariKelas(kelasAsal);
  if (tingkat === "XII") return null; // saatnya lulus, bukan naik
  const sisaNama = kelasAsal.trim().replace(/^XI\b|^X\b/i, "").trim();
  if (tingkat === "X") return `XI ${sisaNama}`.trim();
  if (tingkat === "XI") return `XII ${sisaNama}`.trim();
  return null;
}
