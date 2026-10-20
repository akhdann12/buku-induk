// Modul Supervisi Akademik: rekap kehadiran guru mengajar, dilaporkan ke Kepala Sekolah.

export type StatusKehadiranGuru = "Hadir" | "Izin" | "Sakit" | "Alpa";

/** Satu baris = kehadiran satu guru pada satu tanggal. Ini yang diimpor dari Excel. */
export interface AbsensiGuru {
  id: string;
  nama: string;
  nip: string;
  jabatan: string;
  tanggal: string; // ISO yyyy-mm-dd
  status: StatusKehadiranGuru;
}

/** Hasil rekap satu guru untuk suatu periode (dihitung dari AbsensiGuru, bukan disimpan langsung). */
export interface RekapKehadiranGuru {
  nama: string;
  nip: string;
  jabatan: string;
  hadir: number;
  izin: number;
  sakit: number;
  alpa: number;
  total: number;
  persen: number;
  predikat: "Sangat Baik" | "Cukup" | "Perlu Pembinaan";
}

export type PeriodePreset = "1_minggu" | "1_bulan" | "3_bulan" | "1_semester";

export const LABEL_PERIODE: Record<PeriodePreset, string> = {
  "1_minggu": "1 Minggu Terakhir",
  "1_bulan": "1 Bulan Terakhir",
  "3_bulan": "3 Bulan Terakhir",
  "1_semester": "1 Semester (Ganjil/Genap Berjalan)",
};

/**
 * Predikat ditentukan terutama dari jumlah Alpa (tanpa keterangan), karena Izin/Sakit
 * dianggap ketidakhadiran yang sah. Ambang batas ini disimpulkan dari contoh laporan
 * yang diberikan sekolah — sesuaikan lagi di sini kalau kebijakan sekolah beda.
 */
export function hitungPredikat(alpa: number): RekapKehadiranGuru["predikat"] {
  if (alpa === 0) return "Sangat Baik";
  if (alpa <= 2) return "Cukup";
  return "Perlu Pembinaan";
}

/** Hitung tanggal mulai suatu periode preset, dihitung mundur dari tanggal akhir (default: hari ini). */
export function rentangTanggalUntukPeriode(preset: PeriodePreset, tanggalAkhir: Date = new Date()): { mulai: Date; selesai: Date } {
  const selesai = new Date(tanggalAkhir);
  const mulai = new Date(tanggalAkhir);

  switch (preset) {
    case "1_minggu":
      mulai.setDate(mulai.getDate() - 7);
      break;
    case "1_bulan":
      mulai.setMonth(mulai.getMonth() - 1);
      break;
    case "3_bulan":
      mulai.setMonth(mulai.getMonth() - 3);
      break;
    case "1_semester": {
      // Semester Ganjil: Juli-Desember, Semester Genap: Januari-Juni
      const bulan = selesai.getMonth(); // 0-indexed
      if (bulan >= 6) {
        mulai.setMonth(6, 1); // 1 Juli tahun ini
      } else {
        mulai.setMonth(0, 1); // 1 Januari tahun ini
      }
      break;
    }
  }
  return { mulai, selesai };
}

export function formatTanggalIndonesia(d: Date): string {
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" });
}

/** Hitung rekap H/I/S/A per guru dari data mentah absensi, dibatasi rentang tanggal [mulai, selesai]. */
export function hitungRekapGuru(absensi: AbsensiGuru[], mulai: Date, selesai: Date): RekapKehadiranGuru[] {
  const mulaiStr = mulai.toISOString().slice(0, 10);
  const selesaiStr = selesai.toISOString().slice(0, 10);

  const dalamRentang = absensi.filter((a) => a.tanggal >= mulaiStr && a.tanggal <= selesaiStr);

  const map = new Map<string, RekapKehadiranGuru>();
  for (const a of dalamRentang) {
    const existing = map.get(a.nip) ?? {
      nama: a.nama,
      nip: a.nip,
      jabatan: a.jabatan,
      hadir: 0,
      izin: 0,
      sakit: 0,
      alpa: 0,
      total: 0,
      persen: 0,
      predikat: "Sangat Baik" as const,
    };
    if (a.status === "Hadir") existing.hadir++;
    else if (a.status === "Izin") existing.izin++;
    else if (a.status === "Sakit") existing.sakit++;
    else if (a.status === "Alpa") existing.alpa++;
    existing.total++;
    map.set(a.nip, existing);
  }

  return Array.from(map.values())
    .map((r) => ({
      ...r,
      persen: r.total === 0 ? 0 : Math.round((r.hadir / r.total) * 1000) / 10,
      predikat: hitungPredikat(r.alpa),
    }))
    .sort((a, b) => a.nama.localeCompare(b.nama));
}
