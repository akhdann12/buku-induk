import * as XLSX from "xlsx";
import type { Siswa } from "@/types/siswa";
import { tingkatDariKelas } from "./templateMapel";

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

/** "2026-10-08" -> "8 Oktober 2026" */
export function tanggalIndonesia(iso: string): string {
  if (!iso) return "";
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${parseInt(m[3], 10)} ${BULAN[parseInt(m[2], 10) - 1]} ${m[1]}`;
  const d = new Date(iso);
  return isNaN(d.getTime()) ? iso : `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
}

export type JenisKeluar = "pindah" | "dikeluarkan";

/** Rincian kepindahan / pengeluaran yang tersimpan pada data siswa. */
export function detailKeluar(s: Siswa) {
  if (s.status === "dikeluarkan") {
    return { jenis: "dikeluarkan" as const, tanggal: s.putusSekolahTanggal, alasan: s.putusSekolahAlasan, tujuan: "", alamatTujuan: "", kelas: s.dariKelasKeluar || s.kelas };
  }
  return {
    jenis: "pindah" as const,
    tanggal: s.tanggalPindahKeluar,
    alasan: s.alasanPindahKeluar,
    tujuan: s.pindahSekolahKe,
    alamatTujuan: s.alamatSekolahPindah,
    kelas: s.dariKelasKeluar || s.kelas,
  };
}

export function namaOrangTuaWali(s: Siswa): string {
  return [s.ayah.nama, s.ibu.nama].filter(Boolean).join(" / ") || s.wali.nama || "";
}

export function biodataRows(s: Siswa): [string, string][] {
  return [
    ["Nama Lengkap", s.namaLengkap],
    ["NISN", s.nisn],
    ["NIS (Nomor Induk)", s.nomorInduk],
    ["Jenis Kelamin", s.jenisKelamin],
    ["Tempat, Tanggal Lahir", [s.tempatLahir, tanggalIndonesia(s.tanggalLahir)].filter(Boolean).join(", ")],
    ["Agama", s.agama],
    ["Kewarganegaraan", s.kewarganegaraan],
    ["Anak Ke", s.anakKe],
    ["Alamat", s.alamat],
    ["No. Telepon", s.noTelepon],
    ["Asal Sekolah (SMP/MTs)", s.asalSmp],
    ["Jurusan", s.jurusan],
    ["Kelas Terakhir", s.kelas],
    ["Tahun Masuk", s.tahunMasuk ? String(s.tahunMasuk) : ""],
    ["Golongan Darah", s.golonganDarah],
  ];
}

export function orangTuaRows(s: Siswa) {
  const baris = [
    { peran: "Ayah", nama: s.ayah.nama, pekerjaan: s.ayah.pekerjaan, alamat: s.ayah.alamat },
    { peran: "Ibu", nama: s.ibu.nama, pekerjaan: s.ibu.pekerjaan, alamat: s.ibu.alamat },
  ];
  if (s.wali.nama) baris.push({ peran: `Wali (${s.wali.hubungan || "-"})`, nama: s.wali.nama, pekerjaan: s.wali.pekerjaan, alamat: s.wali.alamat });
  return baris;
}

/** Nomor semester (1-6) sebuah catatan nilai, dari tahun masuk dan tahun pelajarannya. */
function nomorSemester(s: Siswa, n: Siswa["nilai"][number]): number | null {
  const sem = n.semester === "Semester 2" ? 2 : 1;
  const tahun = parseInt(n.tahunAjaran.split("/")[0], 10);
  if (s.tahunMasuk && !isNaN(tahun)) {
    const nomor = (tahun - s.tahunMasuk) * 2 + sem;
    if (nomor >= 1 && nomor <= 6) return nomor;
  }
  const t = tingkatDariKelas(n.kelas);
  return t ? (["X", "XI", "XII"].indexOf(t) * 2 + sem) : null;
}

/** Matriks nilai: baris = mata pelajaran, kolom = semester 1-6. */
export function matriksNilai(s: Siswa) {
  const mapel: string[] = [];
  const sel: Record<string, Record<number, string>> = {};
  const adaSemester = new Set<number>();
  for (const n of s.nilai) {
    const nomor = nomorSemester(s, n);
    if (!nomor) continue;
    for (const m of n.mapel) {
      if (!m.nilai) continue;
      if (!(m.mapel in sel)) {
        sel[m.mapel] = {};
        mapel.push(m.mapel);
      }
      sel[m.mapel][nomor] = m.nilai;
      adaSemester.add(nomor);
    }
  }
  return { mapel, sel, semester: Array.from(adaSemester).sort((a, b) => a - b) };
}

/** Paket data siswa (Excel) untuk diserahkan ke sekolah tujuan / orang tua. */
export function unduhPaketExcel(s: Siswa, kepalaSekolah: string) {
  const d = detailKeluar(s);
  const wb = XLSX.utils.book_new();

  const ringkas: (string | number)[][] = [
    ["Jenis", d.jenis === "pindah" ? "Pindah sekolah" : "Dikeluarkan"],
    ["Sekolah Asal", "SMK Kosgoro Kota Bogor"],
    ["Tanggal Efektif", tanggalIndonesia(d.tanggal)],
    ["Kelas Terakhir", d.kelas],
  ];
  if (d.jenis === "pindah") ringkas.push(["Sekolah Tujuan", d.tujuan], ["Alamat Sekolah Tujuan", d.alamatTujuan]);
  ringkas.push(["Alasan", d.alasan], ["Kepala Sekolah", kepalaSekolah]);
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["Keterangan", "Isi"], ...ringkas]), "Ringkasan");

  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["Data", "Isi"], ...biodataRows(s)]), "Biodata");

  const ortu = orangTuaRows(s).map((o) => [o.peran, o.nama, o.pekerjaan, o.alamat]);
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["Hubungan", "Nama", "Pekerjaan", "Alamat"], ...ortu]), "Orang Tua & Wali");

  const nilai = matriksNilai(s);
  const kolom = [1, 2, 3, 4, 5, 6];
  const barisNilai = nilai.mapel.map((m) => [m, ...kolom.map((k) => nilai.sel[m][k] ?? "")]);
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([["Mata Pelajaran", ...kolom.map((k) => `Semester ${k}`)], ...barisNilai]),
    "Nilai"
  );

  const aman = s.namaLengkap.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "") || "siswa";
  XLSX.writeFile(wb, `Data_Siswa_${d.jenis === "pindah" ? "Pindah" : "Dikeluarkan"}_${aman}.xlsx`);
}
