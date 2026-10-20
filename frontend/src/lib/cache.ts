/**
 * Cache data di memori browser supaya pindah halaman tidak memuat ulang dari server terus-menerus.
 *  - Data dipakai ulang selama belum lewat TTL.
 *  - Permintaan yang sama yang sedang berjalan digabung jadi satu (tidak dobel).
 *  - Setiap simpan / hapus / impor mengosongkan cache terkait lewat hapusCache().
 *  - Saat login / logout seluruh cache dikosongkan (data user lain tidak boleh bocor).
 */
const simpanan = new Map<string, { waktu: number; nilai: unknown }>();
const berjalan = new Map<string, Promise<unknown>>();
let versi = 0; // naik setiap cache dikosongkan, supaya hasil permintaan lama tidak ikut tersimpan

export function dariCache<T>(kunci: string, ttlMs: number, ambil: () => Promise<T>): Promise<T> {
  const ada = simpanan.get(kunci);
  if (ada && Date.now() - ada.waktu < ttlMs) return Promise.resolve(salin(ada.nilai) as T);

  const sedangJalan = berjalan.get(kunci);
  if (sedangJalan) return sedangJalan.then((v) => salin(v) as T);

  const versiAwal = versi;
  const p = ambil()
    .then((nilai) => {
      if (versiAwal === versi) simpanan.set(kunci, { waktu: Date.now(), nilai });
      return nilai;
    })
    .finally(() => {
      if (berjalan.get(kunci) === p) berjalan.delete(kunci);
    });
  berjalan.set(kunci, p);
  return p.then((v) => salin(v) as T);
}

/** Hapus cache yang kuncinya diawali salah satu awalan ini. */
export function hapusCache(...awalan: string[]) {
  versi++;
  for (const k of Array.from(simpanan.keys())) if (awalan.some((a) => k.startsWith(a))) simpanan.delete(k);
  for (const k of Array.from(berjalan.keys())) if (awalan.some((a) => k.startsWith(a))) berjalan.delete(k);
}

export function kosongkanCache() {
  versi++;
  simpanan.clear();
  berjalan.clear();
}

// Array disalin dangkal supaya halaman yang mengurutkan hasilnya di tempat tidak merusak isi cache.
function salin(v: unknown): unknown {
  return Array.isArray(v) ? [...v] : v;
}
