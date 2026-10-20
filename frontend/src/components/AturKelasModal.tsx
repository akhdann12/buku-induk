"use client";

import { useEffect, useMemo, useState } from "react";
import { Siswa } from "@/types/siswa";
import { saveSiswa, listTahunMasuk, TahunMasukItem } from "@/lib/api";
import { kodeAngkatan, labelTA } from "@/lib/angkatan";
import { tahunAjaranSekarang } from "@/lib/tahunAjaran";
import { ATURAN_BAWAAN, bagiRataSatuJurusan, namaKelasSendiri, susunKelas, RencanaKelas } from "@/lib/bagiKelas";

/**
 * Satu tahun ajaran = satu angkatan = semua siswa yang masuk di tahun itu.
 * Kelas tidak punya tingkat (X/XI/XII): seluruh angkatan naik kelas bersama, jadi nama kelas cukup
 * "<angkatan>-<JURUSAN>-<nomor>", mis. 26-RPL-1, atau kelas gabungan 26-RPL/TKJ/DKV.
 */

interface Grup {
  key: string; // `${tahun}|${jurusan}`
  tahun: number; // tahun masuk = tahun ajaran angkatan ini
  jurusan: string;
  siswa: Siswa[];
}

interface RencanaMenunggu {
  tahun: number;
  denganGabungan: RencanaKelas;
  tanpaGabungan: RencanaKelas;
}

const KUNCI_ATURAN = "buku-induk:aturan-kelas";
const adaStatusBelajar = (s: Siswa) => s.status === "aktif" || s.status === "lulus";
const adalahGabungan = (k: string) => k.includes("/");

function nomorTerbesar(daftar: string[]): number {
  return daftar.reduce((maks, k) => Math.max(maks, parseInt(k.match(/(\d+)\s*$/)?.[1] ?? "0", 10)), 0);
}

function bacaAturan(): { maks: number; min: number; kecuali: string } {
  const bawaan = { maks: ATURAN_BAWAAN.maks, min: ATURAN_BAWAAN.min, kecuali: ATURAN_BAWAAN.kecuali.join(", ") };
  try {
    const mentah = window.localStorage.getItem(KUNCI_ATURAN);
    return mentah ? { ...bawaan, ...JSON.parse(mentah) } : bawaan;
  } catch {
    return bawaan;
  }
}

export default function AturKelasModal({ siswa, onClose, onSelesai }: { siswa: Siswa[]; onClose: () => void; onSelesai: () => void }) {
  const [tahunList, setTahunList] = useState<TahunMasukItem[]>([]);
  const [dipilih, setDipilih] = useState<number[]>([]); // tahun ajaran (angkatan) yang diatur, boleh banyak
  const [taAktif, setTaAktif] = useState<number | null>(null); // yang sedang ditampilkan
  const [kelasPerSiswa, setKelasPerSiswa] = useState<Record<string, string>>({}); // perubahan: `${tahun}|${siswaId}` -> kelas
  const [jumlahKelas, setJumlahKelas] = useState<Record<string, number>>({}); // perubahan: key grup -> jumlah kelas
  const [aturan, setAturan] = useState(bacaAturan);
  const [aturanTerbuka, setAturanTerbuka] = useState(false);
  const [menunggu, setMenunggu] = useState<RencanaMenunggu | null>(null);
  const [hasilBagi, setHasilBagi] = useState<{ ringkas: string[]; catatan: string[] } | null>(null);
  const [menyimpan, setMenyimpan] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listTahunMasuk()
      .then((l) => {
        setTahunList(l);
        const sekarang = tahunAjaranSekarang().tahunMulai;
        const awal = l.find((t) => t.tahunMulai === sekarang) ?? l[0];
        if (awal) {
          setDipilih([awal.tahunMulai]);
          setTaAktif(awal.tahunMulai);
        }
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  const mak = Math.max(1, Math.floor(Number(aturan.maks)) || ATURAN_BAWAAN.maks);
  const min = Math.max(1, Math.min(mak, Math.floor(Number(aturan.min)) || ATURAN_BAWAAN.min));
  const aturanEfektif = useMemo(
    () => ({ maks: mak, min, kecuali: aturan.kecuali.split(/[,;]/).map((x) => x.trim().toUpperCase()).filter(Boolean) }),
    [mak, min, aturan.kecuali]
  );

  function ubahAturan(bagian: Partial<typeof aturan>) {
    const baru = { ...aturan, ...bagian };
    setAturan(baru);
    try {
      window.localStorage.setItem(KUNCI_ATURAN, JSON.stringify(baru));
    } catch {
      /* penyimpanan browser tidak tersedia, aturan berlaku untuk sesi ini saja */
    }
  }

  // Kelompok jurusan di tiap angkatan yang dipilih: hanya siswa yang masuk di tahun itu
  const grupPerTahun = useMemo(() => {
    const hasil: Record<number, Grup[]> = {};
    for (const tahun of dipilih) {
      const peta = new Map<string, Grup>();
      for (const s of siswa) {
        if (!adaStatusBelajar(s) || !s.jurusan || s.tahunMasuk !== tahun) continue;
        const key = `${tahun}|${s.jurusan}`;
        const g = peta.get(key) ?? { key, tahun, jurusan: s.jurusan, siswa: [] };
        g.siswa.push(s);
        peta.set(key, g);
      }
      hasil[tahun] = Array.from(peta.values())
        .map((g) => ({ ...g, siswa: g.siswa.sort((a, b) => a.namaLengkap.localeCompare(b.namaLengkap)) }))
        .sort((a, b) => a.jurusan.localeCompare(b.jurusan));
    }
    return hasil;
  }, [siswa, dipilih]);

  const tanpaJurusan = useMemo(() => siswa.filter((s) => adaStatusBelajar(s) && !s.jurusan).length, [siswa]);

  const kelasSekarang = (tahun: number, s: Siswa): string => {
    const k = `${tahun}|${s.id}`;
    return k in kelasPerSiswa ? kelasPerSiswa[k] : s.kelas || "";
  };
  const jumlahSekarang = (g: Grup): number => {
    if (g.key in jumlahKelas) return jumlahKelas[g.key];
    const ada = g.siswa.map((s) => s.kelas || "").filter((k) => k && !adalahGabungan(k));
    return Math.max(1, nomorTerbesar(ada), new Set(ada).size);
  };

  const taTampil = taAktif !== null && dipilih.includes(taAktif) ? taAktif : dipilih[0] ?? null;
  const grupTA = useMemo(() => (taTampil !== null ? grupPerTahun[taTampil] ?? [] : []), [grupPerTahun, taTampil]);
  const totalSiswaTA = grupTA.reduce((n, g) => n + g.siswa.length, 0);
  const belumBerkelasTA = taTampil === null ? 0 : grupTA.reduce((n, g) => n + g.siswa.filter((s) => !kelasSekarang(taTampil, s)).length, 0);
  const awalan = taTampil !== null ? kodeAngkatan(taTampil) : "";

  // Kelas gabungan yang sedang ada di angkatan ini
  const gabunganDiTA = useMemo(() => {
    const hitung = new Map<string, number>();
    if (taTampil === null) return [] as { nama: string; jumlah: number }[];
    for (const g of grupTA) {
      for (const s of g.siswa) {
        const k = kelasSekarang(taTampil, s);
        if (k && adalahGabungan(k)) hitung.set(k, (hitung.get(k) ?? 0) + 1);
      }
    }
    return Array.from(hitung, ([nama, jumlah]) => ({ nama, jumlah })).sort((a, b) => a.nama.localeCompare(b.nama));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grupTA, kelasPerSiswa, taTampil]);

  function toggleTahun(t: number) {
    const sudah = dipilih.includes(t);
    const baru = sudah ? dipilih.filter((x) => x !== t) : [...dipilih, t].sort((a, b) => b - a);
    setDipilih(baru);
    if (!sudah) setTaAktif(t);
    else if (taAktif === t) setTaAktif(baru[0] ?? null);
    setHasilBagi(null);
  }

  function ubahJumlah(g: Grup, n: number) {
    const baru = Math.min(15, Math.max(1, n));
    setJumlahKelas((cur) => ({ ...cur, [g.key]: baru }));
    // Siswa di kelas yang dihapus dikembalikan ke "belum ada kelas" (kelas gabungan tidak ikut terhapus)
    const sah = new Set(Array.from({ length: baru }, (_, i) => namaKelasSendiri(kodeAngkatan(g.tahun), g.jurusan, i + 1)));
    const awal = `${kodeAngkatan(g.tahun)}-${g.jurusan}-`;
    setKelasPerSiswa((cur) => {
      const next = { ...cur };
      g.siswa.forEach((s) => {
        const k = `${g.tahun}|${s.id}`;
        const sekarang = k in cur ? cur[k] : s.kelas || "";
        if (sekarang && !sah.has(sekarang) && sekarang.startsWith(awal) && /-\d+$/.test(sekarang)) next[k] = "";
      });
      return next;
    });
  }

  // Bagi rata satu jurusan saja: jumlah kelas mengikuti batas maksimal, isi tiap kelas serata mungkin
  function bagiRata(g: Grup) {
    const { kelas, jumlahKelas: n } = bagiRataSatuJurusan(kodeAngkatan(g.tahun), { jurusan: g.jurusan, siswaIds: g.siswa.map((s) => s.id) }, mak);
    setKelasPerSiswa((cur) => {
      const next = { ...cur };
      g.siswa.forEach((s) => (next[`${g.tahun}|${s.id}`] = kelas[s.id]));
      return next;
    });
    setJumlahKelas((cur) => ({ ...cur, [g.key]: n }));
    setHasilBagi(null);
  }

  function kosongkan(g: Grup) {
    setKelasPerSiswa((cur) => {
      const next = { ...cur };
      g.siswa.forEach((s) => (next[`${g.tahun}|${s.id}`] = ""));
      return next;
    });
  }

  function terapkanRencana(r: RencanaKelas, tahun: number) {
    const grup = grupPerTahun[tahun] ?? [];
    setKelasPerSiswa((cur) => {
      const next = { ...cur };
      grup.forEach((g) => g.siswa.forEach((s) => (next[`${tahun}|${s.id}`] = r.kelas[s.id] ?? "")));
      return next;
    });
    setJumlahKelas((cur) => {
      const next = { ...cur };
      grup.forEach((g) => (next[g.key] = Math.max(1, r.jumlahKelasSendiri[g.jurusan] ?? 0)));
      return next;
    });
    const hitung = new Map<string, number>();
    Object.values(r.kelas).forEach((k) => hitung.set(k, (hitung.get(k) ?? 0) + 1));
    const ringkas = Array.from(hitung, ([k, n]) => `${k}: ${n} siswa${adalahGabungan(k) ? " (gabungan)" : ""}`).sort();
    setHasilBagi({ ringkas, catatan: r.catatan });
    setMenunggu(null);
  }

  // Bagi rata otomatis untuk semua jurusan di angkatan yang sedang dibuka
  function bagiSemuaJurusan() {
    if (taTampil === null) return;
    const data = grupTA.map((g) => ({ jurusan: g.jurusan, siswaIds: g.siswa.map((s) => s.id) }));
    const kode = kodeAngkatan(taTampil);
    const denganGabungan = susunKelas(kode, data, aturanEfektif, true);
    if (denganGabungan.gabungan.length === 0) {
      terapkanRencana(denganGabungan, taTampil);
      return;
    }
    // Ada sisa tanggung yang bisa digabung: tanya dulu ke user
    setMenunggu({ tahun: taTampil, denganGabungan, tanpaGabungan: susunKelas(kode, data, aturanEfektif, false) });
  }

  // Siswa yang kelasnya berubah dibanding data tersimpan
  const perubahan = useMemo(() => {
    const hasil: { siswa: Siswa; kelas: string }[] = [];
    for (const tahun of dipilih) {
      for (const g of grupPerTahun[tahun] ?? []) {
        for (const s of g.siswa) {
          const k = `${tahun}|${s.id}`;
          if (!(k in kelasPerSiswa)) continue;
          if (kelasPerSiswa[k] !== (s.kelas || "")) hasil.push({ siswa: s, kelas: kelasPerSiswa[k] });
        }
      }
    }
    return hasil;
  }, [dipilih, grupPerTahun, kelasPerSiswa]);

  async function simpan() {
    setMenyimpan(true);
    setError(null);
    try {
      for (let i = 0; i < perubahan.length; i += 5) {
        await Promise.all(perubahan.slice(i, i + 5).map((p) => saveSiswa({ ...p.siswa, kelas: p.kelas })));
      }
      onSelesai();
      onClose();
    } catch (e) {
      setError((e as Error).message);
      setMenyimpan(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={menyimpan ? undefined : onClose} />
      <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col">
        <div className="flex items-start justify-between px-6 py-4 border-b border-gray-200 shrink-0">
          <div>
            <h2 className="font-bold text-gray-900">Atur Kelas</h2>
            <p className="text-[11px] text-gray-500 mt-0.5">
              Satu tahun ajaran berisi semua siswa yang masuk di tahun itu (satu angkatan). Kelas tidak dibedakan X/XI/XII karena satu angkatan naik
              kelas bersama.
            </p>
          </div>
          <button onClick={onClose} disabled={menyimpan} className="w-8 h-8 rounded-full hover:bg-gray-100 text-gray-400">
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <div className="px-6 py-4 overflow-y-auto flex-1 space-y-4">
          {/* 1. Tahun ajaran = angkatan */}
          <div>
            <p className="text-xs font-bold text-gray-700 mb-2">
              1. Pilih tahun ajaran <span className="font-normal text-gray-400">(boleh lebih dari satu)</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {tahunList.map((t) => {
                const aktif = dipilih.includes(t.tahunMulai);
                return (
                  <button
                    key={t.tahunMulai}
                    type="button"
                    onClick={() => toggleTahun(t.tahunMulai)}
                    className={`text-xs font-semibold px-3 py-1.5 rounded-full border transition flex items-center gap-1.5 ${
                      aktif ? "bg-[#1e3a8a] text-white border-[#1e3a8a]" : "bg-white text-gray-600 border-gray-300 hover:bg-gray-50"
                    }`}
                  >
                    <i className={`fa-solid ${aktif ? "fa-square-check" : "fa-square"} text-[11px]`} />
                    T.A. {t.label}
                    <span className={aktif ? "text-blue-200" : "text-gray-400"}>· angkatan {t.angkatan}</span>
                  </button>
                );
              })}
              {tahunList.length === 0 && <span className="text-xs text-gray-400">Memuat tahun ajaran...</span>}
            </div>
            {tanpaJurusan > 0 && (
              <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-md p-2 mt-3">
                {tanpaJurusan} siswa belum punya jurusan sehingga tidak muncul di sini. Lengkapi jurusannya di detail siswa.
              </p>
            )}
          </div>

          {/* Aturan pembagian */}
          <div className="border border-gray-200 rounded-lg">
            <button type="button" onClick={() => setAturanTerbuka((v) => !v)} className="w-full flex items-center justify-between px-3 py-2 text-left">
              <span className="text-xs font-bold text-gray-700">
                <i className="fa-solid fa-sliders text-gray-400 mr-2" />
                Aturan pembagian otomatis
                <span className="font-normal text-gray-500">
                  {" "}
                  · maks {mak}/kelas · minimal {min} · tanpa gabung: {aturanEfektif.kecuali.join(", ") || "-"}
                </span>
              </span>
              <i className={`fa-solid fa-chevron-${aturanTerbuka ? "up" : "down"} text-[10px] text-gray-400`} />
            </button>
            {aturanTerbuka && (
              <div className="px-3 pb-3 grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-gray-100 pt-3">
                <label className="text-[11px] font-semibold text-gray-700">
                  Maksimal siswa per kelas
                  <input type="number" min={1} value={aturan.maks} onChange={(e) => ubahAturan({ maks: Number(e.target.value) })} className="mt-1 w-full text-sm border border-gray-300 rounded-md px-2 py-1.5 font-normal" />
                </label>
                <label className="text-[11px] font-semibold text-gray-700">
                  Minimal siswa per kelas
                  <input type="number" min={1} value={aturan.min} onChange={(e) => ubahAturan({ min: Number(e.target.value) })} className="mt-1 w-full text-sm border border-gray-300 rounded-md px-2 py-1.5 font-normal" />
                </label>
                <label className="text-[11px] font-semibold text-gray-700">
                  Jurusan khusus (tidak digabung, boleh kelas kecil)
                  <input value={aturan.kecuali} onChange={(e) => ubahAturan({ kecuali: e.target.value })} placeholder="mis. KKR" className="mt-1 w-full text-sm border border-gray-300 rounded-md px-2 py-1.5 font-normal" />
                </label>
                <p className="sm:col-span-3 text-[10px] text-gray-500">
                  Sisa siswa suatu jurusan yang kurang dari batas minimal digabung dengan sisa jurusan lain menjadi satu kelas gabungan. Aturan ini tersimpan
                  di browser ini.
                </p>
              </div>
            )}
          </div>

          {dipilih.length === 0 && <p className="text-xs text-gray-400 text-center py-8">Pilih minimal satu tahun ajaran di atas.</p>}

          {taTampil !== null && (
            <div className="border border-gray-300 rounded-lg overflow-hidden">
              {/* Tab tahun ajaran: hanya satu angkatan tampil pada satu waktu */}
              <div className="bg-gray-100 border-b border-gray-300 flex flex-wrap items-center gap-1 px-2 pt-2">
                {dipilih.length > 1 && <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mr-2 pb-1.5">Sedang diatur</span>}
                {dipilih.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setTaAktif(t);
                      setHasilBagi(null);
                    }}
                    className={`text-xs font-bold px-4 py-2 rounded-t-md border border-b-0 ${
                      t === taTampil ? "bg-white text-[#1e3a8a] border-gray-300 -mb-px" : "bg-gray-200 text-gray-600 border-transparent hover:bg-gray-50"
                    }`}
                  >
                    T.A. {labelTA(t)}
                  </button>
                ))}
              </div>

              <div className="p-4 space-y-3 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-gray-900">
                      Tahun Ajaran {labelTA(taTampil)} · Angkatan {awalan}
                    </p>
                    <p className="text-[11px] text-gray-500">
                      {totalSiswaTA} siswa masuk tahun {taTampil} ·{" "}
                      <span className={belumBerkelasTA === 0 ? "text-green-600 font-semibold" : "text-amber-600 font-semibold"}>
                        {belumBerkelasTA === 0 ? "semua sudah punya kelas" : `${belumBerkelasTA} belum punya kelas`}
                      </span>
                    </p>
                  </div>
                  {grupTA.length > 0 && (
                    <button
                      type="button"
                      onClick={bagiSemuaJurusan}
                      className="bg-[#1e3a8a] hover:bg-blue-900 text-white text-xs font-semibold px-3 py-1.5 rounded-md flex items-center gap-2"
                    >
                      <i className="fa-solid fa-wand-magic-sparkles" /> Bagi rata otomatis semua jurusan
                    </button>
                  )}
                </div>

                {grupTA.length === 0 ? (
                  <p className="text-xs text-gray-400 text-center py-6">Belum ada siswa yang masuk di tahun ajaran ini.</p>
                ) : (
                  <>
                    {hasilBagi && (
                      <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-[11px] text-green-900">
                        <p className="font-bold mb-1">
                          <i className="fa-solid fa-circle-check mr-1" /> Pembagian otomatis selesai. Periksa dulu, lalu klik Simpan Kelas.
                        </p>
                        <p>{hasilBagi.ringkas.join(" · ")}</p>
                        {hasilBagi.catatan.length > 0 && (
                          <ul className="mt-2 text-amber-800 list-disc ml-4">
                            {hasilBagi.catatan.map((c) => (
                              <li key={c}>{c}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}

                    {gabunganDiTA.length > 0 && (
                      <div className="bg-purple-50 border border-purple-200 rounded-lg p-3 text-[11px] text-purple-900">
                        <p className="font-bold mb-1">
                          <i className="fa-solid fa-people-group mr-1" /> Kelas gabungan di angkatan {awalan}
                        </p>
                        <p>
                          {gabunganDiTA.map((g) => `${g.nama} (${g.jumlah} siswa)`).join(" · ")}. Siswa dari beberapa jurusan dengan jumlah tanggung
                          dikumpulkan di kelas ini. Kelasnya bisa dipilih di dropdown tiap siswa.
                        </p>
                      </div>
                    )}

                    {/* Jurusan di angkatan ini */}
                    {grupTA.map((g) => {
                      const n = jumlahSekarang(g);
                      const kode = kodeAngkatan(g.tahun);
                      const opsiSendiri = Array.from({ length: n }, (_, i) => namaKelasSendiri(kode, g.jurusan, i + 1));
                      const opsi = [...opsiSendiri, ...gabunganDiTA.map((x) => x.nama).filter((x) => !opsiSendiri.includes(x))];
                      const sudah = g.siswa.filter((s) => kelasSekarang(taTampil, s)).length;
                      const isi = new Map<string, number>();
                      g.siswa.forEach((s) => {
                        const k = kelasSekarang(taTampil, s);
                        if (k) isi.set(k, (isi.get(k) ?? 0) + 1);
                      });
                      return (
                        <details key={g.key} open className="border border-gray-200 rounded-md">
                          <summary className="cursor-pointer select-none px-3 py-2 flex flex-wrap items-center gap-3 bg-white">
                            <span className="text-xs font-bold text-gray-800">Jurusan {g.jurusan}</span>
                            <span className="text-[10px] text-gray-500">
                              {g.siswa.length} siswa ·{" "}
                              <span className={sudah === g.siswa.length ? "text-green-600 font-semibold" : "text-amber-600 font-semibold"}>
                                {sudah} sudah punya kelas
                              </span>
                            </span>
                          </summary>
                          <div className="px-3 pb-3 pt-2 border-t border-gray-100">
                            <div className="flex flex-wrap items-center gap-3 mb-2">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[11px] text-gray-600">Jumlah kelas</span>
                                <button type="button" onClick={() => ubahJumlah(g, n - 1)} className="w-6 h-6 rounded border border-gray-300 text-gray-600 hover:bg-gray-50">
                                  −
                                </button>
                                <span className="w-6 text-center text-xs font-bold">{n}</span>
                                <button type="button" onClick={() => ubahJumlah(g, n + 1)} className="w-6 h-6 rounded border border-gray-300 text-gray-600 hover:bg-gray-50">
                                  +
                                </button>
                              </div>
                              <div className="ml-auto flex gap-3">
                                <button type="button" onClick={() => bagiRata(g)} className="text-[11px] font-semibold text-blue-700 hover:underline">
                                  Bagi rata jurusan ini (maks {mak}/kelas)
                                </button>
                                <button type="button" onClick={() => kosongkan(g)} className="text-[11px] font-semibold text-gray-500 hover:underline">
                                  Kosongkan
                                </button>
                              </div>
                            </div>
                            {isi.size > 0 && (
                              <div className="flex flex-wrap gap-1.5 mb-2">
                                {Array.from(isi, ([k, jml]) => (
                                  <span
                                    key={k}
                                    className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${
                                      jml > mak
                                        ? "bg-red-50 text-red-700 border-red-200"
                                        : adalahGabungan(k)
                                        ? "bg-purple-50 text-purple-700 border-purple-200"
                                        : "bg-blue-50 text-blue-700 border-blue-100"
                                    }`}
                                    title={jml > mak ? `Melebihi maksimal ${mak}` : undefined}
                                  >
                                    {k}: {jml}
                                  </span>
                                ))}
                              </div>
                            )}
                            <div className="max-h-64 overflow-y-auto border border-gray-100 rounded">
                              <table className="w-full text-xs">
                                <tbody className="divide-y divide-gray-100">
                                  {g.siswa.map((s, i) => {
                                    const nilai = kelasSekarang(taTampil, s);
                                    const luar = nilai && !opsi.includes(nilai);
                                    return (
                                      <tr key={s.id}>
                                        <td className="px-2 py-1.5 w-8 text-gray-400">{i + 1}</td>
                                        <td className="px-2 py-1.5 font-medium text-gray-800">{s.namaLengkap}</td>
                                        <td className="px-2 py-1.5 text-gray-400 hidden sm:table-cell">{s.nomorInduk || "-"}</td>
                                        <td className="px-2 py-1.5 w-52">
                                          <select
                                            value={nilai}
                                            onChange={(e) => setKelasPerSiswa((cur) => ({ ...cur, [`${taTampil}|${s.id}`]: e.target.value }))}
                                            className="w-full border border-gray-300 rounded px-2 py-1 bg-white"
                                          >
                                            <option value="">Belum ada kelas</option>
                                            {luar && <option value={nilai}>{nilai}</option>}
                                            {opsi.map((k) => (
                                              <option key={k} value={k}>
                                                {k}
                                                {adalahGabungan(k) ? " (gabungan)" : ""}
                                              </option>
                                            ))}
                                          </select>
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        </details>
                      );
                    })}
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-3 border-t border-gray-200 flex items-center justify-between shrink-0 gap-3">
          <p className="text-[11px] text-gray-500">
            {perubahan.length > 0 ? <b className="text-blue-700">{perubahan.length} perubahan (semua tahun ajaran yang dipilih)</b> : "Belum ada perubahan"}
            {error && <span className="text-red-600 ml-3">{error}</span>}
          </p>
          <div className="flex gap-2">
            <button onClick={onClose} disabled={menyimpan} className="text-xs font-semibold text-gray-500 px-3 py-2">
              Batal
            </button>
            <button
              onClick={simpan}
              disabled={menyimpan || perubahan.length === 0}
              className="bg-[#1e3a8a] hover:bg-blue-900 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-md flex items-center gap-2"
            >
              {menyimpan && <i className="fa-solid fa-spinner animate-spin" />}
              {menyimpan ? "Menyimpan..." : "Simpan Kelas"}
            </button>
          </div>
        </div>
      </div>

      {/* Pop-up: sisa siswa tanggung yang bisa digabung */}
      {menunggu && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60" onClick={() => setMenunggu(null)} />
          <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="px-6 pt-5 pb-3 border-b border-gray-200">
              <h3 className="font-bold text-gray-900 flex items-center gap-2">
                <i className="fa-solid fa-people-group text-purple-600" /> Ada sisa siswa yang bisa digabung
              </h3>
              <p className="text-xs text-gray-600 mt-1">
                Beberapa jurusan punya sisa siswa yang tanggung kalau dijadikan kelas sendiri (kurang dari {min} orang). Gabungkan jadi satu kelas?
              </p>
            </div>
            <div className="px-6 py-4 space-y-3">
              {menunggu.denganGabungan.gabungan.map((g) => (
                <div key={g.nama} className="border border-purple-200 bg-purple-50 rounded-lg p-3">
                  <p className="text-sm font-bold text-purple-900">
                    Kelas gabungan {g.nama} <span className="font-normal">· {g.siswaIds.length} siswa</span>
                  </p>
                  <p className="text-xs text-purple-800 mt-1">
                    {Object.entries(g.asal)
                      .sort((a, b) => b[1] - a[1])
                      .map(([j, jml]) => `${j} ${jml} siswa`)
                      .join(" + ")}
                  </p>
                </div>
              ))}
              <div className="text-[11px] text-gray-600">
                <p className="font-semibold text-gray-700 mb-1">Kelas lain yang terbentuk</p>
                <p>
                  {Object.entries(
                    Object.values(menunggu.denganGabungan.kelas)
                      .filter((k) => !adalahGabungan(k))
                      .reduce<Record<string, number>>((acc, k) => ({ ...acc, [k]: (acc[k] ?? 0) + 1 }), {})
                  )
                    .sort()
                    .map(([k, jml]) => `${k} (${jml})`)
                    .join(" · ") || "-"}
                </p>
              </div>
              {menunggu.denganGabungan.catatan.length > 0 && (
                <ul className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-md p-2 list-disc pl-6">
                  {menunggu.denganGabungan.catatan.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              )}
            </div>
            <div className="px-6 py-3 border-t border-gray-200 flex flex-wrap justify-end gap-2">
              <button onClick={() => setMenunggu(null)} className="text-xs font-semibold text-gray-500 px-3 py-2">
                Batal
              </button>
              <button
                onClick={() => terapkanRencana(menunggu.tanpaGabungan, menunggu.tahun)}
                className="border border-gray-300 text-gray-700 hover:bg-gray-50 text-xs font-semibold px-3 py-2 rounded-md"
              >
                Jangan gabung, jadikan kelas sendiri
              </button>
              <button
                onClick={() => terapkanRencana(menunggu.denganGabungan, menunggu.tahun)}
                className="bg-purple-700 hover:bg-purple-800 text-white text-xs font-semibold px-4 py-2 rounded-md"
              >
                Ya, gabungkan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
