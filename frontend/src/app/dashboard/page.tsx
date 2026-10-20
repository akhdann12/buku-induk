"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Shell from "@/components/Shell";
import { getSiswaList } from "@/lib/api";
import { Siswa, hitungKelengkapan } from "@/types/siswa";
import { tahunAjaranSekarang, labelAngkatan } from "@/lib/tahunAjaran";

const WARNA_DONUT = ["#1e3a8a", "#3b82f6", "#60a5fa", "#0f172a", "#93c5fd", "#1e293b"];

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

  // Angkatan (tahun masuk + jurusan), urut dari tahun masuk paling baru. Contoh: 26-RPL, 26-TKJ, 25-TKJ.
  const perAngkatan = useMemo(() => {
    const map = new Map<string, { tahun: number; jurusan: string; n: number }>();
    aktif.forEach((s) => {
      const tahun = s.tahunMasuk ?? 0;
      const key = `${tahun}|${s.jurusan}`;
      const cur = map.get(key) ?? { tahun, jurusan: s.jurusan, n: 0 };
      cur.n++;
      map.set(key, cur);
    });
    return Array.from(map.values()).sort((a, b) => b.tahun - a.tahun || a.jurusan.localeCompare(b.jurusan));
  }, [aktif]);

  // Total kelas = jumlah kelas berbeda (rombel dari Dapodik) yang dipakai siswa aktif
  const totalKelas = useMemo(() => new Set(aktif.map((s) => s.kelas).filter(Boolean)).size, [aktif]);

  // Kelengkapan: rata-rata persen kelengkapan SISWA AKTIF (selalu 0-100)
  const rataKelengkapan =
    totalSiswa === 0 ? 0 : Math.round(aktif.reduce((sum, s) => sum + hitungKelengkapan(s).persen, 0) / totalSiswa);
  const siswaBelumLengkap = aktif.filter((s) => hitungKelengkapan(s).persen < 100).length;

  const aktivitasTerbaru = useMemo(
    () => [...siswa].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()).slice(0, 4),
    [siswa]
  );

  const donutData = useMemo(() => {
    if (totalSiswa === 0) return [];
    const top = perAngkatan.slice(0, 5);
    const sisaN = perAngkatan.slice(5).reduce((sum, a) => sum + a.n, 0);
    const items = top.map((a) => ({ label: labelAngkatan(a.tahun || null, a.jurusan), n: a.n, persen: (a.n / totalSiswa) * 100 }));
    if (sisaN > 0) items.push({ label: "Lainnya", n: sisaN, persen: (sisaN / totalSiswa) * 100 });
    return items;
  }, [perAngkatan, totalSiswa]);

  const conicGradient = useMemo(() => {
    const stops: string[] = [];
    let acc = 0;
    for (const d of donutData) {
      stops.push(`${WARNA_DONUT[stops.length % WARNA_DONUT.length]} ${acc}% ${acc + d.persen}%`);
      acc += d.persen;
    }
    return stops.length > 0 ? `conic-gradient(${stops.join(", ")})` : "conic-gradient(#e5e7eb 0% 100%)";
  }, [donutData]);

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
          <KartuAngka label="Total Siswa" nilai={loading ? "…" : String(totalSiswa)} satuan="Siswa" ikon="fa-solid fa-users" />
          <KartuAngka label="Total Kelas" nilai={loading ? "…" : String(totalKelas)} satuan="Kelas" ikon="fa-solid fa-chalkboard-user" />
          <KartuAngka label="Total Lulusan" nilai={loading ? "…" : String(jumlahLulusan)} satuan="Siswa" ikon="fa-solid fa-graduation-cap" />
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
                  Siswa aktif per tahun masuk dan jurusan, T.A. {ta.label}
                </p>
              </div>
              <i className="fa-solid fa-chart-pie text-gray-400" />
            </div>

            {donutData.length === 0 ? (
              <p className="text-xs text-gray-400 py-10 text-center">Belum ada siswa aktif. Klik &quot;Impor Siswa&quot; untuk memasukkan data dari Dapodik.</p>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-6 px-4 sm:px-8 py-4">
                <div className="relative w-40 h-40 rounded-full flex items-center justify-center shrink-0" style={{ background: conicGradient }}>
                  <div className="w-28 h-28 bg-white rounded-full flex flex-col items-center justify-center shadow-inner">
                    <span className="text-2xl font-bold text-[#1e3a8a]">{totalSiswa}</span>
                    <span className="text-[8px] text-gray-500 font-bold uppercase tracking-wide">Siswa Aktif</span>
                  </div>
                </div>
                <div className="flex-1 min-w-[220px] space-y-3">
                  {donutData.map((d, i) => (
                    <div key={d.label} className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: WARNA_DONUT[i % WARNA_DONUT.length] }} />
                        <span className="text-gray-700 font-medium">{d.label}</span>
                      </div>
                      <div className="text-right">
                        <span className="font-bold text-gray-800">{d.n} Siswa</span>
                        <span className="text-[10px] text-gray-500 ml-2">({d.persen.toFixed(1)}%)</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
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

function KartuAngka({ label, nilai, satuan, ikon }: { label: string; nilai: string; satuan: string; ikon: string }) {
  return (
    <div className="bg-white rounded-lg p-4 border border-gray-200 shadow-sm">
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
    </div>
  );
}
