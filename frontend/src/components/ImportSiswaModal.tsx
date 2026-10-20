"use client";

import { useEffect, useMemo, useState } from "react";
import { bacaDaftarPesertaDidik, HasilBacaDapodik } from "@/lib/parseDapodik";
import { bandingkan, siapkanDaftarSimpan, Keputusan, BarisHilang } from "@/lib/importDiff";
import { bacaBarisMentah } from "@/lib/parseExcelFile";
import {
  getSiswaList,
  getPengaturan,
  simpanImportDapodikFull,
  deleteSiswa,
  listImportLog,
  catatImportLog,
  listTahunMasuk,
  tambahTahunAjaran,
} from "@/lib/api";
import { PengaturanSekolah, PENGATURAN_DEFAULT } from "@/lib/pengaturan";
import { Siswa } from "@/types/siswa";
import { ImportLog } from "@/types/importLog";
import ProgressBawah from "@/components/ProgressBawah";

type Step = "upload" | "preview" | "selesai";

const OPSI_KEPUTUSAN: { nilai: Keputusan; label: string }[] = [
  { nilai: "lulus", label: "Lulus" },
  { nilai: "pindah", label: "Pindah sekolah" },
  { nilai: "putus_sekolah", label: "Putus sekolah" },
  { nilai: "tunda", label: "Tunda (tetap aktif)" },
];

const STYLE_PERINGATAN = {
  bahaya: "bg-red-50 border-red-200 text-red-700",
  sedang: "bg-amber-50 border-amber-200 text-amber-700",
  info: "bg-blue-50 border-blue-100 text-blue-700",
} as const;
const IKON_PERINGATAN = { bahaya: "fa-circle-exclamation", sedang: "fa-triangle-exclamation", info: "fa-circle-info" } as const;

function formatTanggal(tgl: string | null): string {
  if (!tgl) return "-";
  return new Date(`${tgl.slice(0, 10)}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
}

export default function ImportSiswaModal({ onClose, onSelesai }: { onClose: () => void; onSelesai: () => void }) {
  const [step, setStep] = useState<Step>("upload");
  const [existing, setExisting] = useState<Siswa[]>([]);
  const [logTerakhir, setLogTerakhir] = useState<ImportLog | null>(null);
  const [siap, setSiap] = useState(false);
  const [pengaturan, setPengaturan] = useState<PengaturanSekolah>(PENGATURAN_DEFAULT);
  const [progres, setProgres] = useState<{ selesai: number; total: number } | null>(null);
  const [errorSimpan, setErrorSimpan] = useState<string | null>(null);

  const [namaFile, setNamaFile] = useState("");
  const [hasilBaca, setHasilBaca] = useState<HasilBacaDapodik | null>(null);
  const [tahunAjaran, setTahunAjaran] = useState("");
  const [override, setOverride] = useState<Record<string, Keputusan>>({});
  const [hapusLama, setHapusLama] = useState(false);
  const [akui, setAkui] = useState(false);
  const [errorFile, setErrorFile] = useState<string | null>(null);
  const [membaca, setMembaca] = useState(false);
  const [menyimpan, setMenyimpan] = useState(false);
  const [hasilAkhir, setHasilAkhir] = useState<ImportLog | null>(null);

  // Komponen ini di-mount ulang tiap dibuka (lihat key di pemanggilnya), jadi state selalu mulai bersih.
  useEffect(() => {
    (async () => {
      try {
        const [list, log, pengaturanSekolah] = await Promise.all([getSiswaList(), listImportLog(), getPengaturan()]);
        setExisting(list);
        setLogTerakhir(log[0] ?? null);
        setPengaturan(pengaturanSekolah);
        setSiap(true);
      } catch (e) {
        setErrorFile(e instanceof Error ? e.message : "Data siswa gagal dimuat. Coba tutup lalu buka lagi.");
      }
    })();
  }, []);

  async function handleFile(file: File) {
    setErrorFile(null);
    setMembaca(true);
    try {
      const baris = await bacaBarisMentah(file);
      const hasil = bacaDaftarPesertaDidik(baris);
      if (hasil.siswa.length === 0) {
        setErrorFile("Tidak ada data siswa yang bisa dibaca dari file ini.");
        return;
      }
      setNamaFile(file.name);
      setHasilBaca(hasil);
      setTahunAjaran(hasil.meta.tahunAjaranTerdeteksi ?? "");
      setOverride({});
      setAkui(false);
      setStep("preview");
    } catch (e) {
      setErrorFile(e instanceof Error ? e.message : "Gagal membaca file. Pastikan formatnya .xls/.xlsx hasil unduhan Dapodik.");
    } finally {
      setMembaca(false);
    }
  }

  const taValid = /^\d{4}\/\d{4}$/.test(tahunAjaran) && Number(tahunAjaran.slice(5)) === Number(tahunAjaran.slice(0, 4)) + 1;

  const ctx = useMemo(
    () => ({ tahunAjaran, tanggalUnduh: hasilBaca?.meta.tanggalUnduh ?? null, logTerakhir, pengaturan }),
    [tahunAjaran, hasilBaca, logTerakhir, pengaturan]
  );

  const diff = useMemo(() => {
    if (!hasilBaca || !taValid) return null;
    const tanpaTingkat = hasilBaca.siswa.filter((s) => !s.tingkat).length;
    return bandingkan(hasilBaca.siswa, existing, ctx, tanpaTingkat);
  }, [hasilBaca, existing, ctx, taValid]);

  // Ringkasan per angkatan (kelas aktif hasil import)
  const perAngkatan = useMemo(() => {
    if (!diff) return [];
    const map = new Map<string, { tahunMasuk: number | null; tingkat: string; total: number; jurusan: Record<string, number> }>();
    for (const p of diff.perubahan) {
      const t = p.hasil.kelas.split(" ")[0];
      const kunci = `${t}|${p.hasil.tahunMasuk}`;
      const e = map.get(kunci) ?? { tahunMasuk: p.hasil.tahunMasuk, tingkat: t, total: 0, jurusan: {} };
      e.total++;
      const j = p.hasil.jurusan || "-";
      e.jurusan[j] = (e.jurusan[j] ?? 0) + 1;
      map.set(kunci, e);
    }
    const urut = (t: string) => (t === "XII" ? 0 : t === "XI" ? 1 : 2);
    return Array.from(map.values()).sort((a, b) => urut(a.tingkat) - urut(b.tingkat));
  }, [diff]);

  const hilangLulus = diff?.hilang.filter((h) => h.usulan === "lulus") ?? [];
  const hilangKonfirmasi = diff?.hilang.filter((h) => h.usulan !== "lulus") ?? [];
  const keputusanDari = (h: BarisHilang): Keputusan => override[h.existing.id] ?? h.usulan;
  const tinggalKelas = diff?.perubahan.filter((p) => p.jenis === "tinggal_kelas") ?? [];
  const kembaliAktif = diff?.perubahan.filter((p) => p.jenis === "kembali_aktif") ?? [];
  const adaDataLama = !!diff?.importPertama && existing.length > 0;

  const bisaSimpan = !!diff && taValid && !menyimpan && (!diff.adaBahaya || akui);

  async function simpan() {
    if (!diff || !hasilBaca) return;
    setMenyimpan(true);
    setErrorSimpan(null);
    const keputusan: Record<string, Keputusan> = {};
    diff.hilang.forEach((h) => (keputusan[h.existing.id] = keputusanDari(h)));
    const { baru, perbarui, hitung } = siapkanDaftarSimpan(diff, keputusan, ctx);
    setProgres({ selesai: 0, total: baru.length + perbarui.length });

    try {
      if (adaDataLama && hapusLama) {
        for (const s of existing) await deleteSiswa(s.id);
      }
      await simpanImportDapodikFull(baru, perbarui, setProgres);

      // Pastikan tiap tahun masuk hasil import muncul di daftar tahun ajaran (dropdown & tab Data Siswa)
      const tahunAda = new Set((await listTahunMasuk()).map((t) => t.tahunMulai));
      const tahunDipakai = new Set<number>();
      [...baru, ...perbarui].forEach((s) => s.tahunMasuk && tahunDipakai.add(s.tahunMasuk));
      for (const t of tahunDipakai) {
        if (!tahunAda.has(t)) await tambahTahunAjaran(t).catch(() => undefined);
      }

      const log: ImportLog = {
        id: crypto.randomUUID(),
        namaFile,
        tanggalUnduh: hasilBaca.meta.tanggalUnduh,
        tahunAjaran,
        diimporPada: new Date().toISOString(),
        jumlahDiFile: diff.ringkasan.jumlahFile,
        baru: diff.ringkasan.baru,
        naikKelas: diff.ringkasan.naikKelas,
        tinggalKelas: diff.ringkasan.tinggalKelas,
        diperbarui: diff.ringkasan.diperbarui,
        kembaliAktif: diff.ringkasan.kembaliAktif,
        ...hitung,
      };
      await catatImportLog(log);
      setHasilAkhir(log);
      setStep("selesai");
      onSelesai();
    } catch (e) {
      setErrorSimpan(
        `${e instanceof Error ? e.message : "Gagal menyimpan."} Sebagian data mungkin sudah tersimpan. Aman untuk mengulang dengan file yang sama setelah masalahnya beres.`
      );
    } finally {
      setMenyimpan(false);
      setProgres(null);
    }
  }

  function pilihKeputusan(id: string, k: Keputusan) {
    setOverride((o) => ({ ...o, [id]: k }));
  }

  function renderBarisKeputusan(h: BarisHilang) {
    return (
      <div key={h.existing.id} className="p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-bold text-gray-800 truncate">{h.existing.namaLengkap}</p>
          <p className="text-[10px] text-gray-500">
            {h.existing.kelas || "kelas -"} &middot; NISN {h.existing.nisn} &middot; {h.alasan}
          </p>
        </div>
        <select
          value={keputusanDari(h)}
          onChange={(e) => pilihKeputusan(h.existing.id, e.target.value as Keputusan)}
          className="text-xs border border-gray-300 rounded-md py-1.5 px-2 bg-white"
        >
          {OPSI_KEPUTUSAN.map((o) => (
            <option key={o.nilai} value={o.nilai}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={step === "preview" || menyimpan ? undefined : onClose} />
      <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 shrink-0">
          <div>
            <h2 className="font-bold text-gray-900">Impor Data Siswa dari Dapodik</h2>
            <p className="text-[11px] text-gray-500 mt-0.5">
              Unggah file &quot;Daftar Peserta Didik&quot; apa adanya. Angkatan, naik kelas, dan lulusan dihitung otomatis.
            </p>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-400">
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <div className="px-6 py-4 overflow-y-auto flex-1">
          {step === "upload" && (
            <div className="space-y-4">
              {logTerakhir && (
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 text-xs text-gray-600">
                  Upload terakhir: <strong>{logTerakhir.namaFile}</strong> (diunduh {formatTanggal(logTerakhir.tanggalUnduh)}, TA{" "}
                  {logTerakhir.tahunAjaran}, {logTerakhir.jumlahDiFile} siswa).
                </div>
              )}
              <div className="bg-gray-50 rounded-lg border-2 border-dashed border-gray-300 p-10 text-center">
                <i className="fa-solid fa-cloud-arrow-up text-gray-400 text-4xl mb-3" />
                <p className="text-sm font-medium text-gray-700">Pilih file .xls / .xlsx hasil unduhan Dapodik</p>
                <p className="text-xs text-gray-400 mt-1 mb-4">Satu file berisi semua angkatan, jangan dipecah atau diedit dulu.</p>
                <label
                  className={`inline-block text-white text-xs font-semibold px-4 py-2 rounded-md ${
                    siap && !membaca ? "bg-[#1e3a8a] hover:bg-blue-900 cursor-pointer" : "bg-gray-300 cursor-not-allowed"
                  }`}
                >
                  {membaca ? "Membaca file..." : "Pilih File"}
                  <input
                    type="file"
                    accept=".xls,.xlsx"
                    className="hidden"
                    disabled={!siap || membaca}
                    onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
                  />
                </label>
                {errorFile && <p className="text-xs text-red-600 mt-4">{errorFile}</p>}
              </div>
            </div>
          )}

          {step === "preview" && hasilBaca && (
            <div className="space-y-4">
              {/* Info file */}
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <p className="text-[10px] text-gray-500 uppercase font-bold">File</p>
                  <p className="font-semibold text-gray-800 truncate">{namaFile}</p>
                  <p className="text-gray-500">{hasilBaca.siswa.length} siswa terbaca</p>
                </div>
                <div>
                  <p className="text-[10px] text-gray-500 uppercase font-bold">Tanggal unduh</p>
                  <p className="font-semibold text-gray-800">{formatTanggal(hasilBaca.meta.tanggalUnduh)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-gray-500 uppercase font-bold">Tahun ajaran</p>
                  <input
                    value={tahunAjaran}
                    onChange={(e) => setTahunAjaran(e.target.value)}
                    placeholder="2026/2027"
                    className={`w-full border rounded-md px-2 py-1 text-xs font-semibold ${taValid ? "border-gray-300" : "border-red-400 bg-red-50"}`}
                  />
                  {!taValid && <p className="text-[10px] text-red-600 mt-0.5">Format harus seperti 2026/2027</p>}
                </div>
              </div>

              {hasilBaca.peringatan.map((p, i) => (
                <div key={i} className={`border rounded-lg px-3 py-2 text-xs flex gap-2 ${STYLE_PERINGATAN.sedang}`}>
                  <i className={`fa-solid ${IKON_PERINGATAN.sedang} mt-0.5`} />
                  <span>{p}</span>
                </div>
              ))}

              {diff && (
                <>
                  <div className="space-y-2">
                    {diff.peringatan.map((p, i) => (
                      <div key={i} className={`border rounded-lg px-3 py-2 text-xs flex gap-2 ${STYLE_PERINGATAN[p.level]}`}>
                        <i className={`fa-solid ${IKON_PERINGATAN[p.level]} mt-0.5`} />
                        <span>{p.pesan}</span>
                      </div>
                    ))}
                    {diff.adaBahaya && (
                      <label className="flex items-start gap-2 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 cursor-pointer">
                        <input type="checkbox" checked={akui} onChange={(e) => setAkui(e.target.checked)} className="mt-0.5" />
                        Saya sudah memeriksa peringatan merah di atas dan tetap ingin melanjutkan.
                      </label>
                    )}
                  </div>

                  {/* Ringkasan angka */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { label: "Siswa baru", nilai: diff.ringkasan.baru, warna: "text-green-600" },
                      { label: "Naik kelas", nilai: diff.ringkasan.naikKelas, warna: "text-blue-700" },
                      { label: "Tinggal kelas", nilai: diff.ringkasan.tinggalKelas, warna: "text-amber-600" },
                      { label: "Hilang dari data", nilai: diff.ringkasan.hilang, warna: "text-red-600" },
                    ].map((k) => (
                      <div key={k.label} className="border border-gray-200 rounded-lg p-3 text-center">
                        <p className={`text-2xl font-bold ${k.warna}`}>{k.nilai}</p>
                        <p className="text-[10px] text-gray-500 uppercase font-bold">{k.label}</p>
                      </div>
                    ))}
                  </div>
                  <p className="text-[11px] text-gray-500">
                    {diff.ringkasan.diperbarui} siswa lama dilengkapi datanya, {diff.ringkasan.tidakBerubah} tidak berubah. Isian yang sudah ada di Buku Induk tidak
                    ditimpa; Dapodik hanya mengisi yang masih kosong, sedangkan kelas, jurusan, dan tahun masuk selalu mengikuti Dapodik.
                    NIS siswa baru yang kosong di Dapodik dibuat otomatis sesuai Pengaturan.
                  </p>

                  {/* Per angkatan */}
                  <div>
                    <p className="text-xs font-bold text-gray-800 mb-1">Pembagian angkatan (otomatis)</p>
                    <div className="border border-gray-200 rounded-lg divide-y divide-gray-100">
                      {perAngkatan.map((a) => (
                        <div key={`${a.tingkat}|${a.tahunMasuk}`} className="p-3 text-xs flex flex-wrap justify-between gap-2">
                          <span className="font-semibold text-gray-800">
                            Kelas {a.tingkat} &middot; Angkatan {a.tahunMasuk ? String(a.tahunMasuk).slice(-2) : "?"}{a.tahunMasuk ? ` (masuk ${a.tahunMasuk})` : ""}
                          </span>
                          <span className="text-gray-500">
                            {a.total} siswa ({Object.entries(a.jurusan)
                              .sort((x, y) => y[1] - x[1])
                              .map(([j, n]) => `${j} ${n}`)
                              .join(" · ")}
                            )
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {tinggalKelas.length > 0 && (
                    <div>
                      <p className="text-xs font-bold text-gray-800 mb-1">Tinggal kelas ({tinggalKelas.length})</p>
                      <div className="border border-amber-200 bg-amber-50 rounded-lg p-3 text-xs text-amber-800">
                        {tinggalKelas.slice(0, 30).map((p) => `${p.hasil.namaLengkap} (${p.hasil.kelas})`).join(", ")}
                        {tinggalKelas.length > 30 && ` ... dan ${tinggalKelas.length - 30} lainnya`}
                      </div>
                    </div>
                  )}

                  {kembaliAktif.length > 0 && (
                    <div>
                      <p className="text-xs font-bold text-gray-800 mb-1">Diaktifkan kembali ({kembaliAktif.length})</p>
                      <div className="border border-amber-200 bg-amber-50 rounded-lg p-3 text-xs text-amber-800">
                        {kembaliAktif.slice(0, 30).map((p) => p.hasil.namaLengkap).join(", ")}
                      </div>
                    </div>
                  )}

                  {/* Hilang dari data */}
                  {diff.hilang.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-bold text-gray-800">Hilang dari data baru ({diff.hilang.length})</p>

                      {hilangKonfirmasi.length > 0 && (
                        <div className="border border-red-200 rounded-lg">
                          <div className="px-3 py-2 bg-red-50 rounded-t-lg flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-red-700">
                              {hilangKonfirmasi.length} siswa perlu keputusan (bukan jadwal lulus, jangan asal dianggap lulus)
                            </p>
                            <select
                              defaultValue=""
                              onChange={(e) => {
                                if (!e.target.value) return;
                                const k = e.target.value as Keputusan;
                                setOverride((o) => {
                                  const baru = { ...o };
                                  hilangKonfirmasi.forEach((h) => (baru[h.existing.id] = k));
                                  return baru;
                                });
                                e.target.value = "";
                              }}
                              className="text-[11px] border border-red-200 rounded-md py-1 px-2 bg-white"
                            >
                              <option value="">Atur semuanya sekaligus...</option>
                              {OPSI_KEPUTUSAN.filter((o) => o.nilai !== "lulus").map((o) => (
                                <option key={o.nilai} value={o.nilai}>
                                  {o.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="divide-y divide-gray-100 max-h-56 overflow-y-auto">
                            {hilangKonfirmasi.map(renderBarisKeputusan)}
                          </div>
                        </div>
                      )}

                      {hilangLulus.length > 0 && (
                        <details className="border border-green-200 rounded-lg">
                          <summary className="px-3 py-2 bg-green-50 rounded-lg text-xs font-semibold text-green-700 cursor-pointer">
                            {hilangLulus.length} siswa kelas XII diusulkan LULUS (klik untuk melihat atau mengubah)
                          </summary>
                          <div className="divide-y divide-gray-100 max-h-56 overflow-y-auto">
                            {hilangLulus.map(renderBarisKeputusan)}
                          </div>
                        </details>
                      )}
                    </div>
                  )}

                  {adaDataLama && (
                    <label className="flex items-start gap-2 text-xs bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 cursor-pointer">
                      <input type="checkbox" checked={hapusLama} onChange={(e) => setHapusLama(e.target.checked)} className="mt-0.5" />
                      <span>
                        <strong>Hapus {existing.length} data lama yang sudah ada di sistem</strong> sebelum import (
                        {existing.slice(0, 4).map((s) => s.namaLengkap).join(", ")}
                        {existing.length > 4 ? ", ..." : ""}). Hanya centang kalau data tersebut memang data contoh. Siswa yang NISN-nya sama dengan file
                        tidak perlu dihapus, otomatis dilengkapi.
                      </span>
                    </label>
                  )}
                </>
              )}
            </div>
          )}

          {errorSimpan && step === "preview" && <p className="text-xs text-red-600 mt-3">{errorSimpan}</p>}

          {step === "selesai" && hasilAkhir && (
            <div className="py-6 text-center">
              <i className="fa-solid fa-circle-check text-green-600 text-4xl mb-3" />
              <h3 className="font-bold text-gray-800 text-lg">Import Selesai</h3>
              <p className="text-sm text-gray-500 mt-1">
                {hasilAkhir.jumlahDiFile} siswa dari TA {hasilAkhir.tahunAjaran} sudah masuk Buku Induk.
              </p>
              <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2 text-left">
                {[
                  ["Baru", hasilAkhir.baru],
                  ["Naik kelas", hasilAkhir.naikKelas],
                  ["Tinggal kelas", hasilAkhir.tinggalKelas],
                  ["Dilengkapi", hasilAkhir.diperbarui],
                  ["Lulus", hasilAkhir.lulus],
                  ["Pindah", hasilAkhir.pindah],
                  ["Putus sekolah", hasilAkhir.putusSekolah],
                  ["Ditunda", hasilAkhir.ditunda],
                ].map(([l, n]) => (
                  <div key={String(l)} className="border border-gray-200 rounded-lg px-3 py-2">
                    <p className="text-lg font-bold text-gray-800">{n}</p>
                    <p className="text-[10px] text-gray-500 uppercase font-bold">{l}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-gray-200 flex justify-between gap-2 shrink-0">
          {step === "preview" ? (
            <button onClick={() => setStep("upload")} disabled={menyimpan} className="text-xs font-semibold text-gray-500 hover:underline">
              &larr; Ganti file
            </button>
          ) : (
            <span />
          )}
          {step === "preview" && (
            <button
              onClick={simpan}
              disabled={!bisaSimpan}
              className="bg-[#1e3a8a] hover:bg-blue-900 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-md flex items-center gap-2"
            >
              {menyimpan && <i className="fa-solid fa-spinner animate-spin" />}
              Simpan ke Buku Induk
            </button>
          )}
          {step === "selesai" && (
            <button onClick={onClose} className="bg-[#1e3a8a] hover:bg-blue-900 text-white text-xs font-semibold px-4 py-2 rounded-md ml-auto">
              Tutup
            </button>
          )}
        </div>
      </div>
      {progres && <ProgressBawah judul="Menyimpan data siswa..." selesai={progres.selesai} total={progres.total} />}
    </div>
  );
}
