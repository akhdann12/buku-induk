/**
 * Logika pembagian kelas otomatis.
 *
 * Aturan:
 *  - Satu tahun ajaran = satu angkatan, kelas tidak punya tingkat. Nama kelas: "<angkatan>-<JURUSAN>-<nomor>",
 *    mis. "26-RPL-1".
 *  - Satu kelas maksimal `maks` siswa (default 40). Lebih dari itu otomatis dibuat kelas berikutnya (26-RPL-2, ...).
 *  - Sisa siswa yang tanggung (kurang dari `min`, default 30) tidak dibuat kelas sendiri, tetapi digabung dengan
 *    sisa jurusan lain menjadi satu KELAS GABUNGAN, mis. "26-RPL/TKJ/DKV".
 *  - Jurusan dalam daftar `kecuali` (mis. KKR, khusus perempuan) tidak digabung dan boleh berkelas kecil.
 */

export interface AturanKelas {
  maks: number;
  min: number;
  kecuali: string[];
}

export const ATURAN_BAWAAN: AturanKelas = { maks: 40, min: 30, kecuali: ["KKR"] };

export interface InputJurusan {
  jurusan: string;
  siswaIds: string[]; // sudah diurutkan (mis. menurut nama)
}

export interface KelasGabungan {
  nama: string;
  siswaIds: string[];
  asal: Record<string, number>; // jurusan -> jumlah siswa yang digabung
}

export interface RencanaKelas {
  kelas: Record<string, string>; // idSiswa -> nama kelas
  jumlahKelasSendiri: Record<string, number>; // jurusan -> banyak kelas khusus jurusan itu
  gabungan: KelasGabungan[];
  catatan: string[];
}

export function namaKelasSendiri(angkatan: string, jurusan: string, nomor: number): string {
  return `${angkatan}-${jurusan}-${nomor}`;
}

/** Bagi `ids` berurutan ke `jumlah` kelompok yang besarnya serata mungkin. */
export function bagiSerata<T>(ids: T[], jumlah: number): T[][] {
  const hasil: T[][] = [];
  const dasar = Math.floor(ids.length / jumlah);
  let lebih = ids.length % jumlah;
  let i = 0;
  for (let k = 0; k < jumlah; k++) {
    const ukuran = dasar + (lebih > 0 ? 1 : 0);
    if (lebih > 0) lebih--;
    hasil.push(ids.slice(i, i + ukuran));
    i += ukuran;
  }
  return hasil;
}

/** Bagi rata satu jurusan saja: jumlah kelas = ceil(siswa / maks), isi tiap kelas serata mungkin. */
export function bagiRataSatuJurusan(angkatan: string, data: InputJurusan, maks: number) {
  const jumlah = Math.max(1, Math.ceil(data.siswaIds.length / maks));
  const kelas: Record<string, string> = {};
  bagiSerata(data.siswaIds, jumlah).forEach((kelompok, i) => {
    kelompok.forEach((id) => (kelas[id] = namaKelasSendiri(angkatan, data.jurusan, i + 1)));
  });
  return { kelas, jumlahKelas: jumlah };
}

/**
 * Susun kelas untuk semua jurusan di satu angkatan.
 * gabung = true  : sisa tanggung antarjurusan digabung jadi kelas gabungan.
 * gabung = false : sisa tanggung dijadikan kelas sendiri per jurusan (tanpa penggabungan).
 */
export function susunKelas(angkatan: string, data: InputJurusan[], aturan: AturanKelas, gabung: boolean): RencanaKelas {
  const { maks, min } = aturan;
  const kecuali = new Set(aturan.kecuali.map((j) => j.trim().toUpperCase()).filter(Boolean));
  const rencana: RencanaKelas = { kelas: {}, jumlahKelasSendiri: {}, gabungan: [], catatan: [] };
  const sisa: { jurusan: string; ids: string[] }[] = [];

  const pasangKelasSendiri = (jurusan: string, ids: string[], mulaiNomor: number, jumlahKelas: number, sepenuhnyaPenuh: boolean) => {
    if (sepenuhnyaPenuh) {
      // isi satu per satu sampai maks
      ids.forEach((id, i) => (rencana.kelas[id] = namaKelasSendiri(angkatan, jurusan, mulaiNomor + Math.floor(i / maks))));
    } else {
      bagiSerata(ids, jumlahKelas).forEach((kel, i) => kel.forEach((id) => (rencana.kelas[id] = namaKelasSendiri(angkatan, jurusan, mulaiNomor + i))));
    }
  };

  const urut = [...data].filter((d) => d.siswaIds.length > 0).sort((a, b) => a.jurusan.localeCompare(b.jurusan));

  for (const { jurusan, siswaIds } of urut) {
    const n = siswaIds.length;
    const khusus = kecuali.has(jurusan.toUpperCase());

    if (khusus) {
      // Jurusan khusus (mis. KKR): selalu kelas sendiri, serata, tidak pernah digabung
      const jumlah = Math.ceil(n / maks);
      pasangKelasSendiri(jurusan, siswaIds, 1, jumlah, false);
      rencana.jumlahKelasSendiri[jurusan] = jumlah;
      if (n < min) rencana.catatan.push(`${jurusan}: ${n} siswa dibuat kelas sendiri (jurusan khusus, tidak digabung).`);
      continue;
    }

    const penuh = Math.floor(n / maks);
    const sisaN = n - penuh * maks;

    if (sisaN === 0) {
      pasangKelasSendiri(jurusan, siswaIds, 1, penuh, true);
      rencana.jumlahKelasSendiri[jurusan] = penuh;
    } else if (sisaN >= min || (penuh === 0 && n >= min)) {
      // sisa cukup besar untuk jadi kelas sendiri
      pasangKelasSendiri(jurusan, siswaIds, 1, penuh + 1, true);
      rencana.jumlahKelasSendiri[jurusan] = penuh + 1;
    } else {
      // sisa tanggung: kelas penuh tetap, sisanya dikumpulkan
      pasangKelasSendiri(jurusan, siswaIds.slice(0, penuh * maks), 1, penuh, true);
      rencana.jumlahKelasSendiri[jurusan] = penuh;
      sisa.push({ jurusan, ids: siswaIds.slice(penuh * maks) });
    }
  }

  if (sisa.length === 0) return rencana;

  // Nama kelas gabungan diurutkan dari jurusan yang sisanya terbanyak, mis. RPL (16) / TKJ (12) / DKV (10)
  sisa.sort((a, b) => b.ids.length - a.ids.length || a.jurusan.localeCompare(b.jurusan));
  const jurusanSisa = sisa.map((s) => s.jurusan);
  const jadiKelasSendiri = (jurusan: string, ids: string[]) => {
    const nomor = (rencana.jumlahKelasSendiri[jurusan] ?? 0) + 1;
    ids.forEach((id) => (rencana.kelas[id] = namaKelasSendiri(angkatan, jurusan, nomor)));
    rencana.jumlahKelasSendiri[jurusan] = nomor;
    if (ids.length < min) rencana.catatan.push(`${jurusan}: kelas ${nomor} hanya berisi ${ids.length} siswa (di bawah minimal ${min}).`);
  };

  // Tidak digabung, atau cuma satu jurusan yang punya sisa (tidak ada pasangan untuk digabung)
  if (!gabung || jurusanSisa.length < 2) {
    sisa.forEach((s) => jadiKelasSendiri(s.jurusan, s.ids));
    if (gabung && jurusanSisa.length < 2) {
      rencana.catatan.push(`Hanya ${jurusanSisa[0]} yang punya sisa siswa, jadi tidak ada jurusan lain untuk digabung.`);
    }
    return rencana;
  }

  const semuaId = sisa.flatMap((s) => s.ids);
  const jumlahGabungan = Math.ceil(semuaId.length / maks);
  const dasarNama = `${angkatan}-${jurusanSisa.join("/")}`;
  const idKeJurusan = new Map<string, string>();
  sisa.forEach((s) => s.ids.forEach((id) => idKeJurusan.set(id, s.jurusan)));

  bagiSerata(semuaId, jumlahGabungan).forEach((kel, i) => {
    const nama = jumlahGabungan > 1 ? `${dasarNama}-${i + 1}` : dasarNama;
    const asal: Record<string, number> = {};
    kel.forEach((id) => {
      rencana.kelas[id] = nama;
      const j = idKeJurusan.get(id)!;
      asal[j] = (asal[j] ?? 0) + 1;
    });
    rencana.gabungan.push({ nama, siswaIds: kel, asal });
    if (kel.length < min) rencana.catatan.push(`Kelas gabungan ${nama} hanya berisi ${kel.length} siswa (di bawah minimal ${min}).`);
  });

  return rencana;
}
