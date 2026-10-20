import { Siswa, RiwayatKelas, emptySiswa } from "@/types/siswa";
import { ImportLog } from "@/types/importLog";
import { Tingkat, tingkatDariKelas } from "@/lib/templateMapel";
import { SiswaDapodik, hitungAngkatan } from "@/lib/parseDapodik";
import { PengaturanSekolah, buatPembuatNis, polaNis } from "@/lib/pengaturan";

/**
 * Membandingkan isi file Dapodik terbaru dengan data yang sudah ada di Buku Induk.
 * Siswa dicocokkan lewat NISN. Dari perbandingan ini sistem menentukan sendiri:
 * siswa baru, naik kelas, tinggal kelas, dan siswa yang hilang dari data (calon lulus/pindah/putus sekolah).
 */

export type Keputusan = "lulus" | "pindah" | "putus_sekolah" | "tunda";
export type JenisPerubahan = "baru" | "naik_kelas" | "tinggal_kelas" | "diperbarui" | "tidak_berubah" | "kembali_aktif";

export interface KonteksDiff {
  tahunAjaran: string;
  tanggalUnduh: string | null;
  logTerakhir: ImportLog | null;
  /** Dipakai untuk membuat NIS siswa baru yang NIPD-nya kosong di Dapodik (aturan dari menu Pengaturan). */
  pengaturan: PengaturanSekolah;
}

export interface BarisPerubahan {
  jenis: JenisPerubahan;
  hasil: Siswa;
  sebelum?: Siswa;
  fieldDiisi: string[];
}

export interface BarisHilang {
  existing: Siswa;
  tingkatTerakhir: Tingkat | null;
  usulan: Keputusan;
  alasan: string;
}

export interface Peringatan {
  level: "bahaya" | "sedang" | "info";
  pesan: string;
}

export interface HasilDiff {
  perubahan: BarisPerubahan[];
  hilang: BarisHilang[];
  peringatan: Peringatan[];
  taBerganti: boolean;
  importPertama: boolean;
  adaBahaya: boolean;
  ringkasan: {
    jumlahFile: number;
    baru: number;
    naikKelas: number;
    tinggalKelas: number;
    diperbarui: number;
    tidakBerubah: number;
    kembaliAktif: number;
    hilang: number;
    nisKosong: number;
  };
}

const urutan = (t: Tingkat) => (t === "X" ? 0 : t === "XI" ? 1 : 2);

type Dinamis = Record<string, unknown>;

/** Isi Buku Induk yang sudah ada TIDAK ditimpa. Dapodik cuma mengisi yang kosong; kelas/jurusan/tahun masuk selalu mengikuti Dapodik. */
function gabungkan(existing: Siswa, incoming: Partial<Siswa>): { hasil: Siswa; diisi: string[]; kelasBerubah: boolean } {
  const hasil: Siswa = { ...existing, ayah: { ...existing.ayah }, ibu: { ...existing.ibu }, wali: { ...existing.wali } };
  const h = hasil as unknown as Dinamis;
  const diisi: string[] = [];
  let kelasBerubah = false;

  for (const [k, v] of Object.entries(incoming)) {
    if (k === "ayah" || k === "ibu" || k === "wali") {
      const dest = h[k] as Dinamis;
      for (const [sub, nilai] of Object.entries(v as unknown as Dinamis)) {
        if (typeof nilai === "string" && nilai && !dest[sub]) {
          dest[sub] = nilai;
          diisi.push(`${k}.${sub}`);
        }
      }
      continue;
    }
    if (k === "tahunMasuk") {
      // Tahun masuk (angkatan) selalu mengikuti hitungan dari rombel Dapodik
      if (typeof v === "number" && h.tahunMasuk !== v) {
        h.tahunMasuk = v;
        kelasBerubah = true;
      }
      continue;
    }
    if (typeof v !== "string" || !v) continue;
    if (k === "kelas" || k === "jurusan") {
      if (h[k] !== v) {
        h[k] = v;
        kelasBerubah = true;
      }
      continue;
    }
    if (!h[k]) {
      h[k] = v;
      diisi.push(k);
    }
  }
  return { hasil, diisi, kelasBerubah };
}

/** Tahun masuk = tahun ajaran saat angkatan ini masuk kelas X, mis. kelas XI di TA 2026/2027 -> 2025. Rombel tak terbaca -> null. */
function tahunMasukDari(tingkat: Tingkat | null, tahunAjaran: string): number | null {
  if (!tingkat) return null;
  return Number(hitungAngkatan(tingkat, tahunAjaran).slice(0, 4));
}

/**
 * Kalau import sebelumnya gagal di tengah jalan lalu diulang, siswa yang sudah sempat disimpan
 * (kelasnya sudah naik) tidak boleh dianggap "tinggal kelas". Cirinya: riwayat naik/tinggal kelas untuk TA lama sudah tercatat.
 */
function sudahDicatatPindahTa(log: RiwayatKelas[], prevTa: string): boolean {
  return log.some((r) => r.tahunAjaran === prevTa && (r.keterangan === "Naik kelas" || r.keterangan === "Tinggal kelas"));
}

function riwayat(tahunAjaran: string, kelas: string, keterangan: string): RiwayatKelas {
  return { id: crypto.randomUUID(), tahunAjaran, kelas, keterangan };
}

export function bandingkan(incoming: SiswaDapodik[], existing: Siswa[], ctx: KonteksDiff, tanpaTingkat = 0): HasilDiff {
  const prevTa = ctx.logTerakhir?.tahunAjaran ?? null;
  const importPertama = !ctx.logTerakhir;
  const taBerganti = !!prevTa && ctx.tahunAjaran > prevTa;

  const peta = new Map<string, Siswa>();
  for (const s of existing) if (s.nisn?.trim()) peta.set(s.nisn.trim(), s);

  const perubahan: BarisPerubahan[] = [];
  let tingkatTurun = 0;

  // Penomoran NIS untuk siswa baru: NIS dari file dipakai kalau ada dan belum dipakai siswa lain,
  // selain itu dibuat berurutan sesuai aturan di Pengaturan (mis. 26.K.001).
  const tahunMulaiTa = Number(ctx.tahunAjaran.slice(0, 4));
  const nisAda = existing.map((s) => s.nomorInduk);
  const pembuatPerTahun = new Map<number, ReturnType<typeof buatPembuatNis>>();
  const nisBaruTerpakai = new Set<string>();
  const pembuatUntuk = (tahun: number) => {
    let p = pembuatPerTahun.get(tahun);
    if (!p) {
      p = buatPembuatNis(polaNis(ctx.pengaturan), tahun, nisAda);
      pembuatPerTahun.set(tahun, p);
    }
    return p;
  };

  for (const d of incoming) {
    const tahunMasuk = tahunMasukDari(d.tingkat, ctx.tahunAjaran);
    const data: Partial<Siswa> = { ...d.data, tahunMasuk };
    const ex = peta.get(d.nisn);

    if (!ex) {
      const pembuat = pembuatUntuk(tahunMasuk ?? tahunMulaiTa);
      let nomorInduk = (data.nomorInduk ?? "").trim();
      if (nomorInduk && !pembuat.sudahDipakai(nomorInduk) && !nisBaruTerpakai.has(nomorInduk)) {
        pembuat.tandaiTerpakai(nomorInduk);
      } else {
        nomorInduk = pembuat.berikutnya();
      }
      nisBaruTerpakai.add(nomorInduk);
      const hasil = emptySiswa({
        ...data,
        nomorInduk,
        status: "aktif",
        asalData: "dapodik_baru",
        riwayatKelas: [riwayat(ctx.tahunAjaran, data.kelas ?? "", "Tercatat dari data Dapodik")],
      });
      perubahan.push({ jenis: "baru", hasil, fieldDiisi: [] });
      continue;
    }

    const { hasil, diisi, kelasBerubah } = gabungkan(ex, data);
    const tingkatLama = tingkatDariKelas(ex.kelas);
    const tingkatBaru = d.tingkat;
    const log = [...(ex.riwayatKelas ?? [])];
    let jenis: JenisPerubahan = diisi.length > 0 || kelasBerubah ? "diperbarui" : "tidak_berubah";

    if (ex.status !== "aktif") {
      jenis = "kembali_aktif";
      hasil.status = "aktif";
      log.push(riwayat(ctx.tahunAjaran, data.kelas ?? "", "Aktif kembali (muncul lagi di data Dapodik)"));
    } else if (taBerganti && tingkatLama && tingkatBaru && !sudahDicatatPindahTa(log, prevTa!)) {
      if (urutan(tingkatBaru) > urutan(tingkatLama)) {
        jenis = "naik_kelas";
        log.push(riwayat(prevTa!, ex.kelas, "Naik kelas"));
      } else if (urutan(tingkatBaru) === urutan(tingkatLama)) {
        jenis = "tinggal_kelas";
        log.push(riwayat(prevTa!, ex.kelas, "Tinggal kelas"));
      } else {
        tingkatTurun++;
      }
    }
    hasil.riwayatKelas = log;
    perubahan.push({ jenis, hasil, sebelum: ex, fieldDiisi: diisi });
  }

  // Siswa aktif di sistem yang tidak ada lagi di file
  const nisnFile = new Set(incoming.map((d) => d.nisn));
  const aktifBerNisn = existing.filter((s) => s.status === "aktif" && s.nisn?.trim());
  const tanpaNisn = existing.filter((s) => s.status === "aktif" && !s.nisn?.trim()).length;
  const hilang: BarisHilang[] = importPertama
    ? []
    : aktifBerNisn
        .filter((s) => !nisnFile.has(s.nisn.trim()))
        .map((s) => {
          const t = tingkatDariKelas(s.kelas);
          if (t === "XII" && taBerganti) {
            return { existing: s, tingkatTerakhir: t, usulan: "lulus" as const, alasan: "Terakhir di kelas XII dan tahun ajaran sudah berganti" };
          }
          const alasan =
            t === "XII"
              ? "Terakhir di kelas XII, tapi tahun ajaran belum berganti"
              : t
              ? `Terakhir di kelas ${t}, belum waktunya lulus (kemungkinan pindah/putus sekolah)`
              : "Kelas terakhir tidak diketahui";
          return { existing: s, tingkatTerakhir: t, usulan: "tunda" as const, alasan };
        });

  const hitung = (j: JenisPerubahan) => perubahan.filter((p) => p.jenis === j).length;
  const nisKosong = perubahan.filter((p) => !p.hasil.nomorInduk).length;
  const ringkasan = {
    jumlahFile: incoming.length,
    baru: hitung("baru"),
    naikKelas: hitung("naik_kelas"),
    tinggalKelas: hitung("tinggal_kelas"),
    diperbarui: hitung("diperbarui"),
    tidakBerubah: hitung("tidak_berubah"),
    kembaliAktif: hitung("kembali_aktif"),
    hilang: hilang.length,
    nisKosong,
  };

  // ---- peringatan ----
  const peringatan: Peringatan[] = [];
  const tglUnduh = ctx.tanggalUnduh;
  const tglLog = ctx.logTerakhir?.tanggalUnduh;
  if (tglUnduh && tglLog && tglUnduh < tglLog) {
    peringatan.push({
      level: "bahaya",
      pesan: `File ini (diunduh ${tglUnduh.slice(0, 10)}) LEBIH LAMA dari upload terakhir (${tglLog.slice(0, 10)}). Mengimpornya bisa mengembalikan data ke kondisi lama.`,
    });
  }
  if (prevTa && ctx.tahunAjaran < prevTa) {
    peringatan.push({ level: "bahaya", pesan: `Tahun ajaran ${ctx.tahunAjaran} lebih lama dari upload terakhir (${prevTa}). Cek lagi tahun ajaran yang diisi.` });
  }
  const perluKonfirmasi = hilang.filter((h) => h.usulan !== "lulus").length;
  const batas = Math.max(5, Math.ceil(aktifBerNisn.length * 0.1));
  if (perluKonfirmasi > batas) {
    peringatan.push({
      level: "bahaya",
      pesan: `${perluKonfirmasi} siswa hilang dari data padahal bukan kelas XII yang waktunya lulus (batas wajar ${batas}). Kemungkinan file yang diupload tidak lengkap atau salah sekolah.`,
    });
  }
  if (tingkatTurun > 0) {
    peringatan.push({ level: "sedang", pesan: `${tingkatTurun} siswa tingkatnya TURUN dibanding data sebelumnya (mis. kelas XI jadi X). Cek apakah ini wajar.` });
  }
  if (ringkasan.kembaliAktif > 0) {
    peringatan.push({ level: "sedang", pesan: `${ringkasan.kembaliAktif} siswa berstatus lulus/pindah/putus sekolah muncul lagi di data Dapodik, akan diaktifkan kembali.` });
  }
  if (tanpaTingkat > 0) {
    peringatan.push({ level: "sedang", pesan: `${tanpaTingkat} siswa rombelnya tidak terbaca sehingga tahun masuknya tidak bisa dihitung.` });
  }
  if (tanpaNisn > 0) {
    peringatan.push({ level: "info", pesan: `${tanpaNisn} siswa aktif di sistem tidak punya NISN, jadi tidak bisa dicocokkan dan dilewati.` });
  }
  if (importPertama) {
    peringatan.push({ level: "info", pesan: "Ini import pertama, jadi belum ada pengecekan siswa yang hilang atau naik kelas." });
  } else if (taBerganti) {
    peringatan.push({ level: "info", pesan: `Pergantian tahun ajaran terdeteksi (${prevTa} → ${ctx.tahunAjaran}): siswa dicek naik kelas / tinggal kelas / lulus.` });
  } else {
    peringatan.push({ level: "info", pesan: `Tahun ajaran sama dengan upload terakhir (${prevTa}): dianggap pembaruan data biasa, tidak ada siswa yang naik kelas.` });
  }
  if (nisKosong > 0) {
    peringatan.push({ level: "info", pesan: `${nisKosong} siswa lama belum punya NIS (NIPD di Dapodik juga kosong). NIS siswa baru dibuat otomatis sesuai Pengaturan.` });
  }

  return {
    perubahan,
    hilang,
    peringatan,
    taBerganti,
    importPertama,
    adaBahaya: peringatan.some((p) => p.level === "bahaya"),
    ringkasan,
  };
}

const STATUS_DARI_KEPUTUSAN = { lulus: "lulus", pindah: "pindah", putus_sekolah: "putus_sekolah" } as const;
const LABEL_KEPUTUSAN = { lulus: "Lulus", pindah: "Pindah sekolah", putus_sekolah: "Putus sekolah" } as const;

/**
 * Susun siswa yang akan disimpan, dipisah supaya jalur simpannya tepat:
 *  - baru: belum ada di sistem (dikirim lewat impor massal)
 *  - perbarui: sudah ada, ada yang berubah (naik/tinggal kelas, dilengkapi, aktif kembali, lulus/pindah/putus sekolah)
 */
export function siapkanDaftarSimpan(
  diff: HasilDiff,
  keputusan: Record<string, Keputusan>,
  ctx: KonteksDiff
): { baru: Siswa[]; perbarui: Siswa[]; hitung: Pick<ImportLog, "lulus" | "pindah" | "putusSekolah" | "ditunda"> } {
  const baru = diff.perubahan.filter((p) => p.jenis === "baru").map((p) => p.hasil);
  const perbarui = diff.perubahan.filter((p) => p.jenis !== "baru" && p.jenis !== "tidak_berubah").map((p) => p.hasil);
  const hitung = { lulus: 0, pindah: 0, putusSekolah: 0, ditunda: 0 };
  const prevTa = ctx.logTerakhir?.tahunAjaran ?? ctx.tahunAjaran;
  const tgl = ctx.tanggalUnduh ? ctx.tanggalUnduh.slice(0, 10) : "";

  for (const h of diff.hilang) {
    const k = keputusan[h.existing.id] ?? h.usulan;
    if (k === "tunda") {
      hitung.ditunda++;
      continue;
    }
    if (k === "lulus") hitung.lulus++;
    else if (k === "pindah") hitung.pindah++;
    else hitung.putusSekolah++;

    perbarui.push({
      ...h.existing,
      status: STATUS_DARI_KEPUTUSAN[k],
      riwayatKelas: [
        ...(h.existing.riwayatKelas ?? []),
        riwayat(prevTa, h.existing.kelas, `${LABEL_KEPUTUSAN[k]} (tidak ada lagi di data Dapodik${tgl ? ` per ${tgl}` : ""})`),
      ],
    });
  }
  return { baru, perbarui, hitung };
}
