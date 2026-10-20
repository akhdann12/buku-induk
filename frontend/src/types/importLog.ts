/** Catatan satu kali import data Dapodik. Dipakai untuk tahu "upload terakhir" dan mencegah file lama menimpa data baru. */
export interface ImportLog {
  id: string;
  namaFile: string;
  /** "YYYY-MM-DD HH:MM:SS" dari header file Dapodik, null kalau tidak terbaca */
  tanggalUnduh: string | null;
  tahunAjaran: string;
  diimporPada: string; // ISO
  jumlahDiFile: number;
  baru: number;
  naikKelas: number;
  tinggalKelas: number;
  diperbarui: number;
  kembaliAktif: number;
  lulus: number;
  pindah: number;
  putusSekolah: number;
  ditunda: number;
}
