"use client";

import { useEffect, useMemo, useState, use as usePromise } from "react";
import Link from "next/link";
import Shell from "@/components/Shell";
import NilaiManualModal from "@/components/NilaiManualModal";
import { getSiswaById } from "@/lib/api";
import { Siswa } from "@/types/siswa";
import { tingkatDariKelas } from "@/lib/templateMapel";

export default function NilaiSiswaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = usePromise(params);
  const [siswa, setSiswa] = useState<Siswa | null>(null);
  const [loading, setLoading] = useState(true);
  const [tahunAjaranFilter, setTahunAjaranFilter] = useState<string>("semua");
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

  const daftarTahunAjaran = useMemo(() => {
    if (!siswa) return [];
    return Array.from(new Set(siswa.nilai.map((n) => n.tahunAjaran))).sort((a, b) => b.localeCompare(a));
  }, [siswa]);

  const nilaiTertampil = useMemo(() => {
    if (!siswa) return [];
    const rankTingkat = (kelas: string) => {
      const t = tingkatDariKelas(kelas);
      return t === "X" ? 0 : t === "XI" ? 1 : t === "XII" ? 2 : 3;
    };
    return siswa.nilai
      .filter((n) => tahunAjaranFilter === "semua" || n.tahunAjaran === tahunAjaranFilter)
      .sort(
        (a, b) =>
          a.tahunAjaran.localeCompare(b.tahunAjaran) || rankTingkat(a.kelas) - rankTingkat(b.kelas) || a.semester.localeCompare(b.semester)
      );
  }, [siswa, tahunAjaranFilter]);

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
      <div className="p-6 max-w-4xl space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-bold text-gray-900">Riwayat Nilai</h1>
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

        {daftarTahunAjaran.length > 0 && (
          <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-3 flex items-center gap-3">
            <label className="text-xs font-semibold text-gray-600 flex items-center gap-1.5">
              <i className="fa-regular fa-calendar text-gray-400" /> Tahun Ajaran:
            </label>
            <select
              value={tahunAjaranFilter}
              onChange={(e) => setTahunAjaranFilter(e.target.value)}
              className="text-xs border border-gray-300 rounded-md px-2 py-1.5 bg-white"
            >
              <option value="semua">Semua tahun ajaran ({daftarTahunAjaran.length})</option>
              {daftarTahunAjaran.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        )}

        {siswa.nilai.length === 0 && (
          <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-10 text-center">
            <i className="fa-solid fa-graduation-cap text-gray-300 text-3xl mb-3" />
            <p className="text-sm text-gray-500">Belum ada data nilai untuk siswa ini.</p>
            <p className="text-xs text-gray-400 mt-1">
              Gunakan <span className="font-semibold">Input Nilai Manual</span> untuk siswa pindahan (satu per satu), atau{" "}
              <span className="font-semibold">Import Nilai Massal</span> untuk satu kelas sekaligus.
            </p>
          </div>
        )}

        <div className="space-y-4">
          {nilaiTertampil.map((n) => (
            <div key={n.id} className="bg-white rounded-lg border border-gray-200 shadow-sm p-5">
              <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                <p className="text-sm font-bold text-gray-800 flex items-center gap-2">
                  <span className="bg-blue-100 text-blue-700 text-[10px] px-2 py-0.5 rounded font-bold">TA {n.tahunAjaran}</span>
                  Kelas {n.kelas} &middot; {n.semester}
                </p>
                {n.cocokOtomatis && (
                  <span className="text-[10px] font-semibold text-green-700 bg-green-100 border border-green-200 rounded px-2 py-0.5">
                    Dicocokkan otomatis dari {n.sumberFile}
                  </span>
                )}
              </div>
              <table className="w-full text-xs">
                <tbody className="divide-y divide-gray-100">
                  {n.mapel.map((m) => (
                    <tr key={m.mapel}>
                      <td className="py-1.5 text-gray-600">{m.mapel}</td>
                      <td className="py-1.5 text-right font-semibold text-gray-800">{m.nilai}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {n.pkl && (n.pkl.namaInstansi || n.pkl.alamat) && (
                <div className="mt-3 pt-3 border-t border-gray-100 text-xs">
                  <p className="font-bold text-gray-700 mb-1">
                    <i className="fa-solid fa-briefcase text-gray-400 mr-1" /> Praktik Kerja Lapangan
                  </p>
                  <p className="text-gray-600">Instansi: {n.pkl.namaInstansi || "-"}</p>
                  <p className="text-gray-600">Lama: {n.pkl.lamaBulan || "-"} bulan</p>
                </div>
              )}
            </div>
          ))}
        </div>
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
