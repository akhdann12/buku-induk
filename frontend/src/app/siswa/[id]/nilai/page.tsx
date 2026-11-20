"use client";

import { useEffect, useMemo, useState, use as usePromise } from "react";
import Link from "next/link";
import Shell from "@/components/Shell";
import NilaiManualModal from "@/components/NilaiManualModal";
import { getSiswaById, getPengaturan } from "@/lib/api";
import { PENGATURAN_DEFAULT } from "@/lib/pengaturan";
import { NAMA_SEMESTER, susunRekapNilai } from "@/lib/rekapNilai";
import { Siswa } from "@/types/siswa";

export default function NilaiSiswaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = usePromise(params);
  const [siswa, setSiswa] = useState<Siswa | null>(null);
  const [loading, setLoading] = useState(true);
  const [namaSekolah, setNamaSekolah] = useState(PENGATURAN_DEFAULT.namaSekolah);
  const [modalManualOpen, setModalManualOpen] = useState(false);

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
              Belum ada nilai yang diinput. Gunakan <span className="font-semibold">Input Nilai Manual</span> untuk siswa pindahan (satu per satu), atau{" "}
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
