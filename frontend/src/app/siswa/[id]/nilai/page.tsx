"use client";

import { useEffect, useMemo, useState, use as usePromise } from "react";
import Link from "next/link";
import Shell from "@/components/Shell";
import NilaiManualModal from "@/components/NilaiManualModal";
import NilaiPindahanModal from "@/components/NilaiPindahanModal";
import { getSiswaById, getPengaturan } from "@/lib/api";
import { PENGATURAN_DEFAULT } from "@/lib/pengaturan";
import { NAMA_SEMESTER, susunRekapNilai } from "@/lib/rekapNilai";
import { fmtRata, hitungRata } from "@/lib/nilaiTools";
import { Siswa } from "@/types/siswa";

export default function NilaiSiswaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = usePromise(params);
  const [siswa, setSiswa] = useState<Siswa | null>(null);
  const [loading, setLoading] = useState(true);
  const [namaSekolah, setNamaSekolah] = useState(PENGATURAN_DEFAULT.namaSekolah);
  const [modalManualOpen, setModalManualOpen] = useState(false);
  const [modalPindahanOpen, setModalPindahanOpen] = useState(false);
  const [tampilRata, setTampilRata] = useState(false);
  const [semesterRata, setSemesterRata] = useState<number[]>([1, 2, 3, 4, 5, 6]);

  async function muat() {
    const s = await getSiswaById(id);
    setSiswa(s);
    setLoading(false);
  }

  useEffect(() => {
    (async () => {
      await muat();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    getPengaturan()
      .then((p) => {
        if (p.namaSekolah) setNamaSekolah(p.namaSekolah);
      })
      .catch(() => undefined);
  }, []);

  const rekap = useMemo(() => (siswa ? susunRekapNilai(siswa) : null), [siswa]);
  const rata = useMemo(() => (siswa && tampilRata ? hitungRata(siswa, semesterRata) : null), [siswa, tampilRata, semesterRata]);
  const daftarPkl = useMemo(() => (siswa ? siswa.nilai.filter((n) => n.pkl && (n.pkl.namaInstansi || n.pkl.alamat)) : []), [siswa]);

  if (loading) {
    return (
      <Shell crumb="Nilai">
        <div className="p-6 text-sm text-gray-400">Memuat...</div>
      </Shell>
    );
  }

  if (!siswa) {
    return (
      <Shell crumb="Nilai">
        <div className="p-6 text-sm text-gray-500">Siswa tidak ditemukan.</div>
      </Shell>
    );
  }

  return (
    <Shell bacaSaja crumb={`Nilai — ${siswa.namaLengkap}`}>
      <div className="p-6 max-w-5xl space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-bold text-gray-900">Rekapitulasi Nilai</h1>
            <p className="text-sm text-gray-500 mt-1">
              {siswa.namaLengkap} &middot; NISN {siswa.nisn || "-"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setModalManualOpen(true)}
              className="flex items-center gap-2 text-xs font-semibold text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 px-4 py-2 rounded-md"
            >
              <i className="fa-solid fa-pen" /> Input Nilai Manual
            </button>
            <button
              onClick={() => setModalPindahanOpen(true)}
              className="flex items-center gap-2 text-xs font-semibold text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 px-4 py-2 rounded-md"
            >
              <i className="fa-solid fa-right-to-bracket" /> Import Nilai Pindahan
            </button>
            <Link
              href="/siswa?buka=nilai"
              className="flex items-center gap-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 px-4 py-2 rounded-md"
            >
              <i className="fa-solid fa-file-arrow-up" /> Import Nilai Massal
            </Link>
          </div>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-5">
          <p className="text-sm font-bold text-gray-900 tracking-wide">REKAPITULASI NILAI SISWA</p>
          <dl className="mt-3 text-sm text-gray-800 space-y-0.5">
            <div className="flex gap-2">
              <dt className="w-28 shrink-0">Nama Sekolah</dt>
              <dd>: {namaSekolah}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-28 shrink-0">Nama Siswa</dt>
              <dd>: {siswa.namaLengkap}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-28 shrink-0">NIS / NISN</dt>
              <dd>
                : {siswa.nomorInduk || "-"} / {siswa.nisn || "-"}
              </dd>
            </div>
          </dl>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm border-collapse">
              <thead>
                <tr>
                  <th className="border border-gray-300 px-2 py-1.5 text-left font-bold text-gray-900 w-12">No</th>
                  <th className="border border-gray-300 px-2 py-1.5 text-left font-bold text-gray-900">Mata Pelajaran</th>
                  {NAMA_SEMESTER.map((k) => (
                    <th key={k} className="border border-gray-300 px-2 py-1.5 text-center font-bold text-gray-900 w-24">
                      Semester {k}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rekap && rekap.baris.length === 0 && (
                  <tr>
                    <td colSpan={2 + NAMA_SEMESTER.length} className="border border-gray-300 px-2 py-6 text-center text-gray-400">
                      Belum ada data nilai
                    </td>
                  </tr>
                )}
                {rekap?.baris.map((b) => (
                  <tr key={b.no}>
                    <td className="border border-gray-300 px-2 py-1.5 text-right text-gray-900">{b.no}</td>
                    <td className="border border-gray-300 px-2 py-1.5 text-gray-900">{b.mapel}</td>
                    {NAMA_SEMESTER.map((k) => (
                      <td key={k} className="border border-gray-300 px-2 py-1.5 text-center font-semibold text-gray-900">
                        {b.nilai[k] ?? ""}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {rekap && rekap.baris.length === 0 ? (
            <p className="text-xs text-gray-400 mt-3">
              Belum ada nilai yang diinput. Gunakan <span className="font-semibold">Import Nilai Pindahan</span> untuk siswa pindahan (beberapa semester sekaligus), <span className="font-semibold">Input Nilai Manual</span> untuk koreksi satu semester, atau{" "}
              <span className="font-semibold">Import Nilai Massal</span> untuk satu kelas sekaligus.
            </p>
          ) : (
            <p className="text-xs text-gray-400 mt-3">
              Mata pelajaran mengikuti data nilai yang sudah diinput. Kolom kosong berarti mapel itu tidak ada nilainya di semester tersebut.
            </p>
          )}
          {rekap && rekap.tidakTertempatkan > 0 && (
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-3 py-2 mt-3">
              {rekap.tidakTertempatkan} nilai tidak bisa ditempatkan ke Semester 1-6 karena tahun ajaran atau kelasnya tidak terbaca. Cek tahun masuk dan
              kelas siswa ini.
            </p>
          )}
        </div>


        <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <p className="text-sm font-bold text-gray-900 tracking-wide">RATA-RATA NILAI</p>
              <p className="text-xs text-gray-500 mt-0.5">Untuk siswa yang melanjutkan ke perguruan tinggi. Tekan tombol untuk menghitung.</p>
            </div>
            <button
              onClick={() => setTampilRata((v) => !v)}
              disabled={!rekap || rekap.baris.length === 0}
              className="flex items-center gap-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 px-4 py-2 rounded-md"
            >
              <i className="fa-solid fa-calculator" /> {tampilRata ? "Sembunyikan Rata-rata" : "Hitung Rata-rata"}
            </button>
          </div>

          {rata && (
            <div className="mt-4 space-y-4">
              <div>
                <p className="text-[11px] font-medium text-gray-600 mb-1.5">Semester yang dipakai untuk rata-rata keseluruhan:</p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {rata.perSemester.map((p) => {
                    const ada = p.rata !== null;
                    const aktif = semesterRata.includes(p.nomor);
                    return (
                      <button
                        key={p.nomor}
                        type="button"
                        disabled={!ada}
                        onClick={() => setSemesterRata((l) => (l.includes(p.nomor) ? l.filter((n) => n !== p.nomor) : [...l, p.nomor]))}
                        className={`text-xs font-semibold px-3 py-1 rounded-full border ${
                          !ada ? "border-gray-200 text-gray-300 cursor-not-allowed" : aktif ? "bg-blue-800 border-blue-800 text-white" : "border-gray-300 text-gray-600 hover:bg-gray-50"
                        }`}
                      >
                        Sem {p.nomor}
                      </button>
                    );
                  })}
                  <button type="button" onClick={() => setSemesterRata([1, 2, 3, 4, 5])} className="text-[11px] text-blue-700 hover:underline ml-2">
                    Pakai Sem 1-5 (SNBP)
                  </button>
                  <button type="button" onClick={() => setSemesterRata([1, 2, 3, 4, 5, 6])} className="text-[11px] text-blue-700 hover:underline">
                    Semua
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm border-collapse">
                  <thead>
                    <tr>
                      {rata.perSemester.map((p) => (
                        <th key={p.nomor} className="border border-gray-300 px-2 py-1.5 text-center font-bold text-gray-900 bg-gray-50">
                          Semester {p.nomor}
                        </th>
                      ))}
                      <th className="border border-gray-300 px-2 py-1.5 text-center font-bold text-emerald-900 bg-emerald-50">Rata-rata Keseluruhan</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      {rata.perSemester.map((p) => (
                        <td key={p.nomor} className={`border border-gray-300 px-2 py-2 text-center ${rata.semesterDipakai.includes(p.nomor) ? "font-semibold text-gray-900" : "text-gray-400"}`}>
                          {fmtRata(p.rata)}
                          {p.rata !== null && <span className="block text-[10px] font-normal text-gray-400">{p.jumlahMapel} mapel</span>}
                        </td>
                      ))}
                      <td className="border border-gray-300 px-2 py-2 text-center text-lg font-bold text-emerald-800 bg-emerald-50">{fmtRata(rata.keseluruhan)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <p className="text-[11px] text-gray-500 leading-relaxed">
                Rata-rata semester = jumlah nilai semua mapel ÷ banyak mapel. Rata-rata keseluruhan = jumlah rata-rata semester yang dipilih ÷ banyak semester
                ({rata.semesterDipakai.length} semester{rata.semesterDipakai.length > 0 && `: ${rata.semesterDipakai.join(", ")}`}). Mapel Pramuka/ekstrakurikuler dan nilai
                non-angka tidak dihitung.
              </p>
            </div>
          )}
        </div>

        {daftarPkl.map((n) => (
          <div key={n.id} className="bg-white rounded-lg border border-gray-200 shadow-sm p-4 text-xs">
            <p className="font-bold text-gray-700 mb-1">
              <i className="fa-solid fa-briefcase text-gray-400 mr-1" /> Praktik Kerja Lapangan &middot; Kelas {n.kelas} &middot; TA {n.tahunAjaran}
            </p>
            <p className="text-gray-600">Instansi: {n.pkl?.namaInstansi || "-"}</p>
            <p className="text-gray-600">Lama: {n.pkl?.lamaBulan || "-"} bulan</p>
          </div>
        ))}
      </div>

      {modalPindahanOpen && (
        <NilaiPindahanModal
          siswa={siswa}
          onClose={() => setModalPindahanOpen(false)}
          onSelesai={() => {
            muat();
          }}
        />
      )}

      {modalManualOpen && (
        <NilaiManualModal
          siswa={siswa}
          onClose={() => setModalManualOpen(false)}
          onSelesai={() => {
            muat();
          }}
        />
      )}
    </Shell>
  );
}
