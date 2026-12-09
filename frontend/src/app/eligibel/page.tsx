"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Shell from "@/components/Shell";
import { getSiswaList, listTahunMasuk, TahunMasukItem } from "@/lib/api";
import { semesterTerlewat } from "@/lib/nilaiStatus";
import { fmtRata, jurusanAngkatan, siswaDiKelas, susunEligibel } from "@/lib/nilaiTools";
import { unduhExcelBanyakSheet } from "@/lib/parseExcelFile";
import { Siswa } from "@/types/siswa";

const PRESET = [
  { label: "Akreditasi A · 40%", persen: 40 },
  { label: "Akreditasi B · 25%", persen: 25 },
  { label: "Akreditasi C · 5%", persen: 5 },
];

export default function EligibelPage() {
  const [siswa, setSiswa] = useState<Siswa[]>([]);
  const [tahun, setTahun] = useState<TahunMasukItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [angkatan, setAngkatan] = useState<number | "">("");
  const [semesterPakai, setSemesterPakai] = useState<number[]>([1, 2, 3, 4, 5]);
  const [persen, setPersen] = useState(40);
  const [dihitung, setDihitung] = useState(false);
  const [kelasAktif, setKelasAktif] = useState("");

  useEffect(() => {
    Promise.all([getSiswaList(), listTahunMasuk()])
      .then(([s, t]) => {
        setSiswa(s);
        setTahun(t);
      })
      .finally(() => setLoading(false));
  }, []);

  // Hanya angkatan yang sudah/sedang di kelas XII (semester 5 berjalan atau lebih)
  const angkatanXII = useMemo(() => tahun.filter((t) => semesterTerlewat(t.tahunMulai) >= 4 && siswa.some((s) => s.tahunMasuk === t.tahunMulai)), [tahun, siswa]);
  const daftarKelas = useMemo(() => (angkatan === "" ? [] : jurusanAngkatan(siswa, angkatan)), [siswa, angkatan]);

  const hasil = useMemo(() => {
    if (!dihitung || angkatan === "") return [];
    return daftarKelas.map((j) => {
      const kelas = siswaDiKelas(siswa, angkatan, j);
      return { jurusan: j, jumlah: kelas.length, ...susunEligibel(kelas, semesterPakai, persen) };
    });
  }, [dihitung, angkatan, daftarKelas, siswa, semesterPakai, persen]);

  const aktif = hasil.find((h) => h.jurusan === kelasAktif) ?? hasil[0];

  function ubah<T>(set: (v: T) => void, v: T) {
    set(v);
    setDihitung(false);
  }

  function unduh() {
    if (hasil.length === 0 || angkatan === "") return;
    const sheets = hasil.map((h) => ({
      nama: `XII ${h.jurusan}`,
      headers: ["Peringkat", "NISN", "Nama Peserta Didik", ...semesterPakai.map((n) => `Sem ${n}`), "Rata-rata", "Status"],
      rows: h.baris.map((b) => {
        const r: Record<string, string | number> = { Peringkat: b.peringkat ?? "-", NISN: b.siswa.nisn || "", "Nama Peserta Didik": b.siswa.namaLengkap };
        semesterPakai.forEach((n) => {
          const v = b.hasil.perSemester[n - 1].rata;
          r[`Sem ${n}`] = v === null ? "" : Math.round(v * 100) / 100;
        });
        r["Rata-rata"] = b.hasil.keseluruhan === null ? "" : Math.round(b.hasil.keseluruhan * 100) / 100;
        r["Status"] = b.hasil.keseluruhan === null ? "Belum ada nilai" : b.eligibel ? "Eligibel" : "Tidak eligibel";
        return r;
      }),
      lebar: [10, 14, 34, ...semesterPakai.map(() => 9), 11, 16],
    }));
    unduhExcelBanyakSheet(`Eligibilitas_Angkatan_${angkatan}.xlsx`, sheets);
  }

  const totalEligibel = hasil.reduce((a, h) => a + h.baris.filter((b) => b.eligibel).length, 0);
  const totalSiswa = hasil.reduce((a, h) => a + h.jumlah, 0);

  return (
    <Shell crumb="Eligibilitas">
      <div className="p-6 max-w-6xl space-y-5">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Eligibilitas Siswa Kelas XII</h1>
          <p className="text-sm text-gray-500 mt-1 max-w-2xl">
            Rata-rata nilai satu angkatan dihitung dari rata-rata tiap semester, lalu diperingkat per kelas untuk menentukan siswa yang eligibel sesuai kuota.
          </p>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="text-[11px] font-medium text-gray-600 block mb-1">1. Angkatan (kelas XII)</label>
              <select
                value={angkatan}
                onChange={(e) => {
                  ubah(setAngkatan, e.target.value === "" ? "" : Number(e.target.value));
                  setKelasAktif("");
                }}
                className="w-full text-sm border border-gray-300 rounded-md px-3 py-2 bg-white"
              >
                <option value="">{loading ? "Memuat..." : "Pilih angkatan..."}</option>
                {angkatanXII.map((t) => (
                  <option key={t.tahunMulai} value={t.tahunMulai}>
                    Angkatan {t.angkatan} · T.A. {t.label}
                  </option>
                ))}
              </select>
              {!loading && angkatanXII.length === 0 && <p className="text-[11px] text-amber-600 mt-1">Belum ada angkatan yang sudah di kelas XII.</p>}
            </div>

            <div>
              <label className="text-[11px] font-medium text-gray-600 block mb-1">2. Semester yang dihitung</label>
              <div className="flex flex-wrap gap-1.5">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => ubah(setSemesterPakai, semesterPakai.includes(n) ? semesterPakai.filter((x) => x !== n) : [...semesterPakai, n].sort())}
                    className={`text-xs font-semibold px-3 py-1.5 rounded-full border ${semesterPakai.includes(n) ? "bg-blue-800 border-blue-800 text-white" : "border-gray-300 text-gray-600 hover:bg-gray-50"}`}
                  >
                    Sem {n}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-gray-400 mt-1">Bawaan semester 1-5 (acuan SNBP).</p>
            </div>

            <div>
              <label className="text-[11px] font-medium text-gray-600 block mb-1">3. Kuota eligibel per kelas</label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={persen}
                  onChange={(e) => ubah(setPersen, Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                  className="w-20 text-sm border border-gray-300 rounded-md px-3 py-2"
                />
                <span className="text-sm text-gray-600">% dari jumlah siswa kelas</span>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {PRESET.map((p) => (
                  <button key={p.label} type="button" onClick={() => ubah(setPersen, p.persen)} className="text-[11px] text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-100 rounded-full px-2.5 py-1">
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between flex-wrap gap-2 pt-1">
            <p className="text-[11px] text-gray-400">Kuota = jumlah siswa kelas × persen, dibulatkan ke bawah. Siswa dengan rata-rata sama di batas kuota sama-sama eligibel.</p>
            <button
              onClick={() => setDihitung(true)}
              disabled={angkatan === "" || semesterPakai.length === 0}
              className="flex items-center gap-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 px-4 py-2 rounded-md"
            >
              <i className="fa-solid fa-calculator" /> Hitung Eligibilitas
            </button>
          </div>
        </div>

        {dihitung && hasil.length > 0 && aktif && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Ringkas label="Total siswa" nilai={String(totalSiswa)} />
              <Ringkas label="Eligibel" nilai={String(totalEligibel)} warna="text-emerald-700" />
              <Ringkas label="Jumlah kelas" nilai={String(hasil.length)} />
              <button onClick={unduh} className="bg-white rounded-lg border border-gray-200 hover:bg-gray-50 text-xs font-semibold text-gray-700 flex items-center justify-center gap-2">
                <i className="fa-solid fa-file-arrow-down" /> Unduh Excel
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {hasil.map((h) => {
                const el = h.baris.filter((b) => b.eligibel).length;
                return (
                  <button
                    key={h.jurusan}
                    onClick={() => setKelasAktif(h.jurusan)}
                    className={`text-xs font-semibold px-4 py-2 rounded-lg border ${aktif.jurusan === h.jurusan ? "bg-[#1e3a8a] border-[#1e3a8a] text-white" : "bg-white border-gray-300 text-gray-700 hover:bg-gray-50"}`}
                  >
                    XII {h.jurusan} <span className={`ml-1 ${aktif.jurusan === h.jurusan ? "text-blue-200" : "text-gray-400"}`}>{el}/{h.jumlah}</span>
                  </button>
                );
              })}
            </div>

            <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
              <div className="px-5 py-3 border-b border-gray-100 text-xs text-gray-600">
                Kelas <strong>XII {aktif.jurusan}</strong> · {aktif.jumlah} siswa · kuota {persen}% = <strong>{aktif.kuota}</strong> siswa eligibel
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-sm">
                  <thead className="bg-gray-50 text-gray-500 text-xs">
                    <tr>
                      <th className="p-3 text-left font-medium w-16">Rank</th>
                      <th className="p-3 text-left font-medium">Nama</th>
                      {semesterPakai.map((n) => (
                        <th key={n} className="p-3 text-center font-medium">S{n}</th>
                      ))}
                      <th className="p-3 text-center font-medium">Rata-rata</th>
                      <th className="p-3 text-left font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {aktif.baris.map((b) => (
                      <tr key={b.siswa.id} className={b.eligibel ? "bg-emerald-50/40" : ""}>
                        <td className="p-3 font-semibold text-gray-700">{b.peringkat ?? "-"}</td>
                        <td className="p-3">
                          <Link href={`/siswa/${b.siswa.id}/nilai`} className="font-semibold text-gray-900 hover:underline">{b.siswa.namaLengkap}</Link>
                          <p className="text-[10px] text-gray-400 font-mono">{b.siswa.nisn || "-"}</p>
                        </td>
                        {semesterPakai.map((n) => (
                          <td key={n} className="p-3 text-center text-gray-600">{fmtRata(b.hasil.perSemester[n - 1].rata)}</td>
                        ))}
                        <td className="p-3 text-center font-bold text-gray-900">{fmtRata(b.hasil.keseluruhan)}</td>
                        <td className="p-3">
                          {b.hasil.keseluruhan === null ? (
                            <span className="text-[10px] font-semibold text-gray-500 bg-gray-100 rounded px-2 py-0.5">Belum ada nilai</span>
                          ) : b.eligibel ? (
                            <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-100 rounded px-2 py-0.5">Eligibel</span>
                          ) : (
                            <span className="text-[10px] font-semibold text-rose-700 bg-rose-50 rounded px-2 py-0.5">Tidak eligibel</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </Shell>
  );
}

function Ringkas({ label, nilai, warna = "text-gray-900" }: { label: string; nilai: string; warna?: string }) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4">
      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{label}</p>
      <p className={`text-2xl font-bold mt-1 ${warna}`}>{nilai}</p>
    </div>
  );
}
