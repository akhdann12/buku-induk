import { duaDigit } from "./tahunAjaran";

/**
 * PENGATURAN = template data sekolah + aturan penomoran NIS.
 *
 * Format NIS:  <2 digit tahun masuk>.<kode sekolah>.<nomor urut>
 * Contoh:      26.K.001, 26.K.002, 26.K.003 ... (angkatan 26, kode sekolah "K")
 * Nomor urut mengikuti urutan data masuk ke sistem dan tidak pernah dipakai dua kali.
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
  /** Kode sekolah di tengah NIS, mis. "K" untuk Kosgoro. */
  kodeSekolah: string;
  /** Jumlah digit nomor urut: 3 -> 001, 4 -> 0001. */
  digitUrut: number;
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
  kodeSekolah: "K",
  digitUrut: 3,
};

export function gabungkanDenganDefault(dariServer: Partial<PengaturanSekolah> | null | undefined): PengaturanSekolah {
  // Server menyimpan kolom kosong sebagai null; ubah jadi "" supaya input form tidak error.
  const bersih = Object.fromEntries(Object.entries(dariServer ?? {}).filter(([, v]) => v !== null && v !== undefined));
  const gabungan = { ...PENGATURAN_DEFAULT, ...bersih } as PengaturanSekolah;
  gabungan.kodeSekolah = bersihkanKode(gabungan.kodeSekolah) || PENGATURAN_DEFAULT.kodeSekolah;
  gabungan.digitUrut = Math.min(6, Math.max(2, Number(gabungan.digitUrut) || PENGATURAN_DEFAULT.digitUrut));
  return gabungan;
}

/** Kode sekolah hanya boleh huruf/angka/strip, otomatis huruf besar. */
export function bersihkanKode(kode: string): string {
  return (kode ?? "").toUpperCase().replace(/[^A-Z0-9-]/g, "");
}

/** Pola internal yang dikirim ke backend: "{YY}.K.{URUT3}". */
export function polaNis(p: Pick<PengaturanSekolah, "kodeSekolah" | "digitUrut">): string {
  return `{YY}.${bersihkanKode(p.kodeSekolah) || "K"}.{URUT${p.digitUrut}}`;
}

/** Token: {TAHUN} 2026, {YY} 26, {URUT3} 001 (angka 1-9 = jumlah digit). */
export function formatNis(pola: string, tahunMasuk: number, urut: number): string {
  return pola
    .replaceAll("{TAHUN}", String(tahunMasuk))
    .replaceAll("{YY}", duaDigit(tahunMasuk))
    .replace(/\{URUT(\d)\}/g, (_, n: string) => String(urut).padStart(Number(n), "0"));
}

function regexPola(pola: string, tahunMasuk: number): RegExp {
  const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const potongan = pola.split(/(\{TAHUN\}|\{YY\}|\{URUT\d\})/g).filter(Boolean);
  const isi = potongan
    .map((p) => {
      if (p === "{TAHUN}") return String(tahunMasuk);
      if (p === "{YY}") return duaDigit(tahunMasuk);
      if (/^\{URUT\d\}$/.test(p)) return "(\\d+)";
      return escape(p);
    })
    .join("");
  return new RegExp(`^${isi}$`);
}

/**
 * Pembuat NIS berurutan. Mulai dari nomor terbesar yang sudah terpakai + 1 dan
 * melewati NIS yang sudah ada, jadi hasilnya dijamin tidak pernah kembar.
 */
export function buatPembuatNis(pola: string, tahunMasuk: number, nisYangAda: Iterable<string>) {
  const terpakai = new Set<string>();
  const re = regexPola(pola, tahunMasuk);
  let terbesar = 0;
  for (const nis of nisYangAda) {
    const bersih = (nis ?? "").trim();
    if (!bersih) continue;
    terpakai.add(bersih);
    const m = re.exec(bersih);
    if (m?.[1]) terbesar = Math.max(terbesar, Number(m[1]));
  }
  let urut = terbesar;
  return {
    berikutnya(): string {
      let nis: string;
      do {
        urut += 1;
        nis = formatNis(pola, tahunMasuk, urut);
      } while (terpakai.has(nis));
      terpakai.add(nis);
      return nis;
    },
    tandaiTerpakai(nis: string) {
      if (nis) terpakai.add(nis.trim());
    },
    sudahDipakai(nis: string) {
      return terpakai.has(nis.trim());
    },
  };
}
