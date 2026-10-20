"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Shell from "@/components/Shell";
import { getSiswaList } from "@/lib/api";
import { Siswa, hitungKelengkapan } from "@/types/siswa";
import { tahunAjaranSekarang, labelAngkatan } from "@/lib/tahunAjaran";
import { tingkatDariKelas } from "@/lib/templateMapel";

// Warna per angkatan, dari yang terbaru ke yang terlama (tetap satu keluarga warna biru desain awal)
const WARNA_ANGKATAN = ["#3b82f6", "#1e3a8a", "#0f172a", "#60a5fa", "#93c5fd"];
const URUTAN_TINGKAT = ["X", "XI", "XII"] as const;

export default function DashboardPage() {
  const [siswa, setSiswa] = useState<Siswa[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const ta = tahunAjaranSekarang();

  useEffect(() => {
    getSiswaList()
      .then(setSiswa)
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const aktif = useMemo(() => siswa.filter((s) => s.status === "aktif"), [siswa]);
  const totalSiswa = aktif.length; // hanya siswa aktif (lulusan dihitung terpisah di kartu Total Lulusan)
  const jumlahLulusan = useMemo(() => siswa.filter((s) => s.status === "lulus").length, [siswa]);

  // Per angkatan (tahun masuk): total siswa + rincian per jurusan. Angkatan terbaru di kiri.
  // Contoh T.A. 2026/2027: angkatan 26 = kelas X, 25 = kelas XI, 24 = kelas XII.
  const perAngkatan = useMemo(() => {
    const map = new Map<number, { tahun: number; total: number; jurusan: Map<string, number> }>();
    aktif.forEach((s) => {
      const tahun = s.tahunMasuk ?? 0;
      const grup = map.get(tahun) ?? { tahun, total: 0, jurusan: new Map<string, number>() };
      grup.total++;
      const j = s.jurusan?.trim() ?? "";
      grup.jurusan.set(j, (grup.jurusan.get(j) ?? 0) + 1);
      map.set(tahun, grup);
    });
    return Array.from(map.values())
      .sort((a, b) => b.tahun - a.tahun)
      .map((g) => ({
        tahun: g.tahun,
        total: g.total,
        tingkat: g.tahun > 0 ? URUTAN_TINGKAT[ta.tahunMulai - g.tahun] ?? null : null,
        jurusan: Array.from(g.jurusan.entries())
          .map(([nama, n]) => ({ nama, n }))
          .sort((a, b) => b.n - a.n || a.nama.localeCompare(b.nama)),
      }));
  }, [aktif, ta.tahunMulai]);

  const jumlahLaki = useMemo(() => aktif.filter((s) => s.jenisKelamin === "Laki-laki").length, [aktif]);
  const jumlahPerempuan = useMemo(() => aktif.filter((s) => s.jenisKelamin === "Perempuan").length, [aktif]);

  // Total kelas = jumlah kelas berbeda (rombel dari Dapodik) yang dipakai siswa aktif
  const daftarKelas = useMemo(() => Array.from(new Set(aktif.map((s) => s.kelas).filter(Boolean))), [aktif]);
  const totalKelas = daftarKelas.length;
  const kelasPerTingkat = URUTAN_TINGKAT.map((t) => `${t}: ${daftarKelas.filter((k) => tingkatDariKelas(k) === t).length}`).join(" · ");

  // Kelengkapan: rata-rata persen kelengkapan SISWA AKTIF (selalu 0-100)
  const rataKelengkapan =
    totalSiswa === 0 ? 0 : Math.round(aktif.reduce((sum, s) => sum + hitungKelengkapan(s).persen, 0) / totalSiswa);
  const siswaBelumLengkap = aktif.filter((s) => hitungKelengkapan(s).persen < 100).length;

  const aktivitasTerbaru = useMemo(
    () => [...siswa].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()).slice(0, 4),
    [siswa]
  );

  return (
    <Shell crumb="Kesiswaan" mainClassName="flex-1 overflow-x-hidden overflow-y-auto bg-gray-100 p-6">
      <div className="max-w-7xl mx-auto space-y-4">
        {error && <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg p-3">{error}</div>}
        {/* Banner */}
        <div className="bg-[#1e3a8a] rounded-xl p-4 sm:p-6 text-white flex flex-wrap gap-4 justify-between items-center shadow-sm relative overflow-hidden">
          <div className="absolute right-0 top-0 opacity-10">
            <i className="fa-solid fa-school text-9xl -mt-4 -mr-4" />
          </div>
          <div className="z-10">
            <div className="flex items-center gap-2 text-[10px] font-semibold text-blue-200 mb-2 tracking-wider flex-wrap">
              <span className="w-1.5 h-1.5 rounded-full bg-green-400" />
              SISTEM AKTIF
              <span className="mx-1 hidden sm:inline">|</span>
              SMK Kosgoro
            </div>
            <h2 className="text-xl sm:text-2xl font-bold mb-1">Selamat Datang, Operator TU</h2>
            <p className="text-sm text-blue-100 mb-4" suppressHydrationWarning>
              Portal Administrasi Buku Induk Siswa. Tahun Ajaran {ta.label} &bull; Semester {ta.semester}.
            </p>
            <div className="flex items-center gap-4 text-xs text-blue-200 flex-wrap">
              <span className="flex items-center gap-1" suppressHydrationWarning>
                <i className="fa-regular fa-calendar-check" /> {ta.labelLengkap}
              </span>
              <span className="flex items-center gap-1">
                <i className="fa-solid fa-users" /> {totalSiswa} siswa aktif
              </span>
            </div>
          </div>
          <div className="z-10 flex gap-3">
            <Link
              href="/siswa"
              className="bg-blue-800/50 hover:bg-blue-800 border border-blue-400/30 text-white px-4 py-2 rounded-lg text-sm font-medium transition flex flex-col items-center justify-center w-28 sm:w-32 text-center"
            >
              <i className="fa-solid fa-print mb-1" />
              Cetak Buku
              <br />
              Induk PDF
            </Link>
            <Link
              href="/siswa?buka=import"
              className="bg-blue-500 hover:bg-blue-400 text-white px-4 py-2 rounded-lg text-sm font-medium transition flex flex-col items-center justify-center w-28 sm:w-32 shadow-md text-center"
            >
              <i className="fa-solid fa-user-plus mb-1" />
              Impor Siswa
              <br />
              Baru
            </Link>
          </div>
        </div>

        {/* 4 kartu: angka langsung dari database */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KartuAngka
            label="Total Siswa"
            nilai={loading ? "…" : String(totalSiswa)}
            satuan="Siswa"
            ikon="fa-solid fa-users"
            catatan={loading ? "" : `${jumlahLaki} laki-laki · ${jumlahPerempuan} perempuan`}
          />
          <KartuAngka
            label="Total Kelas"
            nilai={loading ? "…" : String(totalKelas)}
            satuan="Kelas"
            ikon="fa-solid fa-chalkboard-user"
            catatan={loading ? "" : `Kelas ${kelasPerTingkat}`}
          />
          <KartuAngka
            label="Total Lulusan"
            nilai={loading ? "…" : String(jumlahLulusan)}
            satuan="Siswa"
            ikon="fa-solid fa-graduation-cap"
            catatan={loading ? "" : jumlahLulusan === 0 ? "Belum ada siswa yang lulus" : "Alumni yang sudah lulus"}
          />
          <div className="bg-white rounded-lg p-4 border border-gray-200 shadow-sm">
            <div className="flex justify-between items-start mb-2">
              <h3 className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Kelengkapan Berkas</h3>
              <div className="w-6 h-6 bg-gray-50 rounded flex items-center justify-center text-gray-600">
                <i className="fa-regular fa-folder-open" />
              </div>
            </div>
            <div className="flex items-baseline gap-1">
              <span className="text-2xl font-bold text-green-600">{loading ? "…" : `${rataKelengkapan}%`}</span>
              <span className="text-xs text-gray-500">Lengkap</span>
            </div>
            <div className="mt-3">
              <div className="w-full bg-gray-200 rounded-full h-1.5">
                <div className="bg-green-500 h-1.5 rounded-full" style={{ width: `${Math.min(100, rataKelengkapan)}%` }} />
              </div>
              <p className="text-[10px] text-gray-500 mt-1.5">
                {siswaBelumLengkap === 0 ? "Semua siswa aktif sudah lengkap" : `${siswaBelumLengkap} siswa aktif belum lengkap`}
              </p>
            </div>
          </div>
        </div>

        {/* Distribusi + Log */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 bg-white rounded-lg border border-gray-200 shadow-sm p-4">
            <div className="flex justify-between items-start mb-4">
              <div>
                <h3 className="font-bold text-gray-800">Distribusi Siswa per Angkatan</h3>
                <p className="text-xs text-gray-500 mt-0.5" suppressHydrationWarning>
                  Siswa aktif per angkatan (tahun masuk) dan jurusan, T.A. {ta.label}
                </p>
              </div>
              <i className="fa-solid fa-chart-pie text-gray-400" />
            </div>

            {perAngkatan.length === 0 ? (
              <p className="text-xs text-gray-400 py-10 text-center">Belum ada siswa aktif. Klik &quot;Impor Siswa&quot; untuk memasukkan data dari Dapodik.</p>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {perAngkatan.map((g, i) => {
                    const warna = WARNA_ANGKATAN[i % WARNA_ANGKATAN.length];
                    return (
                      <div key={g.tahun} className="rounded-lg border border-gray-200 overflow-hidden hover:shadow-md transition-shadow">
                        <div className="h-1.5" style={{ backgroundColor: warna }} />
                        <div className="p-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
                              Angkatan {g.tahun > 0 ? String(g.tahun).slice(-2) : "?"}
                            </span>
                            {g.tingkat && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">Kelas {g.tingkat}</span>
                            )}
                          </div>
                          <div className="flex items-baseline gap-1 mt-1">
                            <span className="text-3xl font-bold text-[#1e3a8a]">{g.total}</span>
                            <span className="text-xs text-gray-500">siswa</span>
                          </div>
                          <p className="text-[10px] text-gray-400">
                            {g.tahun > 0 ? `Masuk ${g.tahun} · ` : ""}
                            {((g.total / totalSiswa) * 100).toFixed(0)}% dari siswa aktif
                          </p>

                          <div className="mt-3 space-y-2.5">
                            {g.jurusan.map((j) => {
                              const persen = (j.n / g.total) * 100;
                              return (
                                <div key={j.nama || "-"}>
                                  <div className="flex items-center justify-between text-xs">
                                    <span className="font-medium text-gray-700">{j.nama || "Tanpa jurusan"}</span>
                                    <span className="text-gray-800 font-bold">
                                      {j.n} <span className="text-[10px] font-normal text-gray-400">({persen.toFixed(0)}%)</span>
                                    </span>
                                  </div>
                                  <div className="h-2 rounded-full bg-gray-100 mt-1 overflow-hidden">
                                    <div className="h-2 rounded-full transition-all" style={{ width: `${persen}%`, backgroundColor: warna }} />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {jumlahLaki + jumlahPerempuan > 0 && (
                  <div className="mt-4 pt-3 border-t border-gray-100">
                    <div className="flex items-center justify-between text-[11px] mb-1.5">
                      <span className="font-semibold text-gray-600">Komposisi jenis kelamin</span>
                      <span className="text-gray-500">
                        <span className="inline-block w-2 h-2 rounded-sm bg-[#1e3a8a] mr-1" />
                        Laki-laki {jumlahLaki}
                        <span className="inline-block w-2 h-2 rounded-sm bg-[#93c5fd] ml-3 mr-1" />
                        Perempuan {jumlahPerempuan}
                      </span>
                    </div>
                    <div className="flex h-2.5 rounded-full overflow-hidden bg-gray-100">
                      <div className="bg-[#1e3a8a]" style={{ width: `${(jumlahLaki / (jumlahLaki + jumlahPerempuan)) * 100}%` }} />
                      <div className="bg-[#93c5fd] flex-1" />
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="lg:col-span-1 space-y-4">
            <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-4">
              <div className="flex justify-between items-center mb-4">
                <div>
                  <h3 className="font-bold text-gray-800">Log Aktivitas Buku Induk</h3>
                  <p className="text-[10px] text-gray-500">Data yang terakhir diperbarui</p>
                </div>
              </div>
              {aktivitasTerbaru.length === 0 ? (
                <p className="text-xs text-gray-400 py-6 text-center">Belum ada aktivitas.</p>
              ) : (
                <div className="relative border-l border-gray-200 ml-2 space-y-4 pb-2">
                  {aktivitasTerbaru.map((s, i) => (
                    <div key={s.id} className="relative pl-4">
                      <div className={`absolute w-2.5 h-2.5 rounded-full -left-[5px] top-1 ${i === 0 ? "bg-blue-500" : "bg-gray-300"}`} />
                      <p className="text-xs font-bold text-gray-800">
                        {s.namaLengkap} <span className="font-normal text-gray-600">diperbarui</span>
                      </p>
                      <p className="text-[10px] text-gray-500 mt-0.5 leading-snug">
                        Angkatan {labelAngkatan(s.tahunMasuk, s.jurusan)} &bull; NIS {s.nomorInduk || "-"}
                      </p>
                      <p className="text-[9px] text-gray-400 mt-1 font-mono" suppressHydrationWarning>
                        {new Date(s.updatedAt).toLocaleString("id-ID")}
                      </p>
                    </div>
                  ))}
                </div>
              )}
              <div className="text-center pt-2">
                <Link href="/siswa" className="text-[10px] font-bold text-blue-700 hover:underline">
                  Buka Seluruh Data Siswa
                </Link>
              </div>
            </div>

            <div className="bg-[#1e3a8a] rounded-lg p-4 flex items-center justify-between shadow-md text-white">
              <div className="flex items-center gap-3">
                <i className="fa-solid fa-file-zipper text-2xl text-blue-300" />
                <div>
                  <h4 className="font-bold text-sm leading-tight">Cetak Lembar Buku Induk</h4>
                  <p className="text-[9px] text-blue-200 mt-0.5">Format Standar Depdiknas, siap cetak A4</p>
                </div>
              </div>
              <Link href="/siswa" className="bg-white text-[#1e3a8a] text-[10px] font-bold px-3 py-1.5 rounded hover:bg-gray-100 transition shadow">
                Pilih Siswa
              </Link>
            </div>
          </div>
        </div>
      </div>
    </Shell>
  );
}

function KartuAngka({ label, nilai, satuan, ikon, catatan }: { label: string; nilai: string; satuan: string; ikon: string; catatan?: string }) {
  return (
    <div className="bg-white rounded-lg p-4 border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex justify-between items-start mb-2">
        <h3 className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">{label}</h3>
        <div className="w-6 h-6 bg-blue-50 rounded flex items-center justify-center text-blue-600">
          <i className={ikon} />
        </div>
      </div>
      <div className="flex items-baseline gap-1">
        <span className="text-3xl font-bold text-[#1e3a8a]">{nilai}</span>
        <span className="text-xs text-gray-500">{satuan}</span>
      </div>
      {catatan && <p className="text-[10px] text-gray-500 mt-2.5 pt-2 border-t border-gray-100">{catatan}</p>}
    </div>
  );
}
