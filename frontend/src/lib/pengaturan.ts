/**
 * PENGATURAN = template data sekolah (dipakai untuk kop surat dan lembar cetak Buku Induk).
 * NIS tidak diatur di sini: NIS diambil apa adanya dari kolom NIPD pada file Dapodik.
 */

export interface PengaturanSekolah {
  namaSekolah: string;
  npsn: string;
  alamat: string;
  kotaKabupaten: string;
  kodePos: string;
  telepon: string;
  email: string;
  website: string;
  kepalaSekolah: string;
  nipKepsek: string;
}

export const PENGATURAN_DEFAULT: PengaturanSekolah = {
  namaSekolah: "SMK Kosgoro",
  npsn: "",
  alamat: "",
  kotaKabupaten: "",
  kodePos: "",
  telepon: "",
  email: "",
  website: "",
  kepalaSekolah: "",
  nipKepsek: "",
};

export function gabungkanDenganDefault(dariServer: Partial<PengaturanSekolah> | null | undefined): PengaturanSekolah {
  // Server menyimpan kolom kosong sebagai null; ubah jadi "" supaya input form tidak error.
  // Hanya kolom yang dikenal yang diambil, jadi sisa pengaturan lama (mis. kode NIS) tidak ikut terbawa.
  const hasil: PengaturanSekolah = { ...PENGATURAN_DEFAULT };
  for (const kunci of Object.keys(PENGATURAN_DEFAULT) as (keyof PengaturanSekolah)[]) {
    const nilai = dariServer?.[kunci];
    if (nilai !== null && nilai !== undefined) hasil[kunci] = String(nilai);
  }
  return hasil;
}
