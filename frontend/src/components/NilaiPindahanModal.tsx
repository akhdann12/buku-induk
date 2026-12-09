"use client";

import { useEffect, useMemo, useState } from "react";
import type { NilaiMapel, NilaiSemester, Siswa } from "@/types/siswa";
import { parseExcelFile, unduhExcelBanyakSheet } from "@/lib/parseExcelFile";
import { getTemplateTersimpan, simpanNilaiMassal } from "@/lib/api";
import { infoSemester, semesterNilaiKosong } from "@/lib/nilaiStatus";
import { templateMapelUntukTingkat } from "@/lib/templateMapel";
import { nilaiSemesterSiswa, norm, parseAngka } from "@/lib/nilaiTools";
import type { PetaTemplate } from "@/lib/templateTersimpan";
import ProgressBawah from "@/components/ProgressBawah";

type Step = "setup" | "cek" | "selesai";
interface HasilSemester {
  nomor: number;
  kelas: string;
  semester: string;
  tahunAjaran: string;
  mapel: NilaiMapel[];
  menimpa: boolean;
}

/**
 * Nilai siswa pindahan / banyak semester sekaligus: satu file Excel per siswa,
 * baris = mata pelajaran, kolom = Semester yang dipilih. Satu unggahan mengisi semua semester itu.
 */
export default function NilaiPindahanModal({ siswa, onClose, onSelesai }: { siswa: Siswa; onClose: () => void; onSelesai: () => void }) {
  const tahunMasuk = siswa.tahunMasuk;
  const [step, setStep] = useState<Step>("setup");
  const [semesterPilih, setSemesterPilih] = useState<number[]>(() => semesterNilaiKosong(siswa));
  const [mapelManual, setMapelManual] = useState<string[] | null>(null);
  const [baru, setBaru] = useState("");
  const [peta, setPeta] = useState<PetaTemplate>({});
  const [hasil, setHasil] = useState<HasilSemester[]>([]);
  const [namaFile, setNamaFile] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [membaca, setMembaca] = useState(false);
  const [menyimpan, setMenyimpan] = useState(false);
  const [progres, setProgres] = useState<{ selesai: number; total: number } | null>(null);

  useEffect(() => {
    getTemplateTersimpan().then(setPeta);
  }, []);

  // Daftar awal mapel: template tersimpan (jurusan sama dulu) pada tingkat yang dipilih, kalau tidak ada pakai standar.
  // Begitu guru mengubah daftar, daftar buatan guru yang dipakai (mapelManual).
  const mapelAwal = useMemo(() => {
    if (tahunMasuk === null) return [];
    const tingkat = Array.from(new Set(semesterPilih.map((n) => infoSemester(n, tahunMasuk).tingkat)));
    const hasilAwal = new Map<string, string>();
    for (const t of tingkat) {
      const kandidat = Object.values(peta).filter((x) => x.tingkat === t);
      const sumber = kandidat.filter((x) => x.jurusan.toUpperCase() === siswa.jurusan.toUpperCase());
      const dipakai = (sumber.length ? sumber : kandidat).flatMap((x) => x.mapel);
      for (const m of dipakai.length ? dipakai : templateMapelUntukTingkat(t).flatMap((k) => k.mapel)) if (!hasilAwal.has(norm(m))) hasilAwal.set(norm(m), m);
    }
    return Array.from(hasilAwal.values());
  }, [semesterPilih, peta, tahunMasuk, siswa.jurusan]);
  const mapel = mapelManual ?? mapelAwal;

  const semesterUrut = useMemo(() => [...semesterPilih].sort(), [semesterPilih]);

  function tambah() {
    const b = baru.trim();
    if (!b || mapel.some((m) => norm(m) === norm(b))) return;
    setMapelManual([...mapel, b]);
    setBaru("");
  }

  function unduh() {
    if (tahunMasuk === null || semesterUrut.length === 0 || mapel.length === 0) return;
    const headers = ["Mata Pelajaran", ...semesterUrut.map((n) => `Semester ${n}`)];
    const ada = new Map(semesterUrut.map((n) => [n, new Map((nilaiSemesterSiswa(siswa, n)?.mapel ?? []).map((m) => [norm(m.mapel), m.nilai]))]));
    const rows = mapel.map((m) => {
      const r: Record<string, string | number> = { "Mata Pelajaran": m };
      for (const n of semesterUrut) {
        const v = ada.get(n)?.get(norm(m)) ?? "";
        r[`Semester ${n}`] = parseAngka(v) ?? v;
      }
      return r;
    });
    const petunjuk = [
      `Nilai ${siswa.namaLengkap} (NISN ${siswa.nisn || "-"}) · ${siswa.jurusan}`,
      ...semesterUrut.map((n) => {
        const i = infoSemester(n, tahunMasuk);
        return `Semester ${n} = Kelas ${i.tingkat}, ${i.semester === "Semester 1" ? "ganjil" : "genap"}, T.A. ${i.tahunAjaran}`;
      }),
      "Isi nilai (angka 0-100) pada sel yang sesuai. Mapel yang tidak ada di semester tertentu cukup dikosongkan.",
      "Jangan ubah nama kolom. Baris mapel boleh ditambah di bawah tabel.",
      "Simpan, lalu unggah kembali di langkah berikutnya.",
    ].map((t) => ({ Petunjuk: t }));
    unduhExcelBanyakSheet(`Nilai_Pindahan_${siswa.namaLengkap.replaceAll(" ", "_")}.xlsx`, [
      { nama: "Template", headers, rows, lebar: [44, ...semesterUrut.map(() => 13)] },
      { nama: "Petunjuk", headers: ["Petunjuk"], rows: petunjuk, lebar: [110] },
    ]);
  }

  async function handleFile(file: File) {
    if (tahunMasuk === null) return;
    setError(null);
    setMembaca(true);
    try {
      const sheet = await parseExcelFile(file);
      const kolomMapel = sheet.headers.find((h) => ["mata pelajaran", "mapel", "nama mapel"].includes(norm(h)));
      const kolomSem = sheet.headers
        .map((h) => ({ h, n: Number(h.match(/semester\s*([1-6])\b/i)?.[1]) }))
        .filter((x) => x.n >= 1 && x.n <= 6);
      if (!kolomMapel || kolomSem.length === 0) {
        setError('Kolom "Mata Pelajaran" dan "Semester 1..6" tidak ditemukan. Pakai template dari tombol Unduh.');
        return;
      }
      const daftar: HasilSemester[] = [];
      for (const { h, n } of kolomSem) {
        const isi: NilaiMapel[] = sheet.rows
          .map((r) => ({ mapel: String(r[kolomMapel] ?? "").trim(), nilai: String(r[h] ?? "").trim() }))
          .filter((x) => x.mapel && x.nilai);
        if (isi.length === 0) continue;
        const i = infoSemester(n, tahunMasuk);
        daftar.push({ nomor: n, kelas: `${i.tingkat} ${siswa.jurusan}`.trim(), semester: i.semester, tahunAjaran: i.tahunAjaran, mapel: isi, menimpa: !!nilaiSemesterSiswa(siswa, n) });
      }
      if (daftar.length === 0) {
        setError("Tidak ada nilai yang terisi di file.");
        return;
      }
      setNamaFile(file.name);
      setHasil(daftar.sort((a, b) => a.nomor - b.nomor));
      setStep("cek");
    } catch {
      setError("Gagal membaca file. Pastikan formatnya .xlsx, .xls, atau .csv.");
    } finally {
      setMembaca(false);
    }
  }

  async function simpan() {
    setMenyimpan(true);
    setError(null);
    const items = hasil.map((h) => {
      const nilai: NilaiSemester = {
        id: crypto.randomUUID(),
        kelas: h.kelas,
        semester: h.semester,
        tahunAjaran: h.tahunAjaran,
        mapel: h.mapel,
        sumberFile: `Import pindahan: ${namaFile}`,
        cocokOtomatis: false,
      };
      return { siswaId: siswa.id, nilai };
    });
    setProgres({ selesai: 0, total: items.length });
    try {
      await simpanNilaiMassal(items, setProgres);
      setStep("selesai");
      onSelesai();
    } catch (e) {
      setError((e as Error).message || "Gagal menyimpan nilai. Coba lagi.");
    } finally {
      setMenyimpan(false);
      setProgres(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={menyimpan ? undefined : onClose} />
      <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 shrink-0">
          <div>
            <h2 className="font-bold text-gray-900">Import Nilai Siswa Pindahan</h2>
            <p className="text-[11px] text-gray-500 mt-0.5">
              {siswa.namaLengkap} · beberapa semester sekaligus dalam satu file
            </p>
          </div>
          <button onClick={onClose} disabled={menyimpan} className="w-8 h-8 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-400">
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <div className="px-6 py-4 overflow-y-auto flex-1 space-y-5">
          {tahunMasuk === null && (
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-md p-3">
              Tahun masuk siswa ini belum terisi, jadi semester tidak bisa ditentukan. Lengkapi dulu di data siswa.
            </p>
          )}

          {step === "setup" && tahunMasuk !== null && (
            <>
              <div>
                <p className="text-xs font-bold text-gray-800 mb-2">1. Semester yang mau diisi</p>
                <div className="flex flex-wrap gap-1.5">
                  {[1, 2, 3, 4, 5, 6].map((n) => {
                    const i = infoSemester(n, tahunMasuk);
                    const aktif = semesterPilih.includes(n);
                    return (
                      <button
                        key={n}
                        type="button"
                        onClick={() => {
                          setSemesterPilih((l) => (l.includes(n) ? l.filter((x) => x !== n) : [...l, n]));
                        }}
                        className={`text-xs px-3 py-1.5 rounded-lg border text-left ${aktif ? "bg-blue-800 border-blue-800 text-white" : "border-gray-300 text-gray-600 hover:bg-gray-50"}`}
                      >
                        <span className="font-semibold block">Semester {n}</span>
                        <span className={`text-[10px] ${aktif ? "text-blue-200" : "text-gray-400"}`}>
                          {i.tingkat} · {i.tahunAjaran}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-gray-400 mt-1.5">Contoh pindahan masuk kelas XII: pilih Semester 1-4 (nilai dari sekolah asal).</p>
              </div>

              <div>
                <p className="text-xs font-bold text-gray-800 mb-2">2. Mata pelajaran</p>
                <div className="border border-gray-100 rounded-lg divide-y divide-gray-100 max-h-48 overflow-y-auto">
                  {mapel.length === 0 && <p className="p-3 text-xs text-gray-400 text-center">Pilih semester dulu.</p>}
                  {mapel.map((m) => (
                    <div key={m} className="flex items-center justify-between px-3 py-1.5 text-sm">
                      <span className="text-gray-800">{m}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setMapelManual(mapel.filter((x) => x !== m));
                        }}
                        className="text-gray-300 hover:text-red-500 text-xs"
                      >
                        <i className="fa-solid fa-trash" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2 mt-2">
                  <input
                    value={baru}
                    onChange={(e) => setBaru(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        tambah();
                      }
                    }}
                    placeholder="Tambah mata pelajaran..."
                    className="flex-1 text-sm border border-gray-300 rounded-md px-3 py-2"
                  />
                  <button type="button" onClick={tambah} disabled={!baru.trim()} className="bg-gray-100 hover:bg-gray-200 disabled:opacity-50 text-gray-700 text-xs font-semibold px-4 rounded-md">
                    Tambah
                  </button>
                </div>
                <p className="text-[11px] text-gray-400 mt-1.5">Daftar awal memakai template mapel yang sudah dibuat untuk kelas lain, atau standar rapor kalau belum ada.</p>
              </div>

              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-gray-800">3. Unduh, isi, lalu unggah</p>
                <button
                  onClick={unduh}
                  disabled={semesterUrut.length === 0 || mapel.length === 0}
                  className="text-xs font-semibold text-blue-700 hover:underline disabled:opacity-40 disabled:no-underline flex items-center gap-1"
                >
                  <i className="fa-solid fa-file-arrow-down" /> Unduh Template ({semesterUrut.length} semester × {mapel.length} mapel)
                </button>
              </div>
              <div className="rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 p-6 text-center">
                <i className="fa-solid fa-cloud-arrow-up text-gray-400 text-2xl mb-2" />
                <p className="text-xs text-gray-500 mb-3">.xlsx, .xls, atau .csv</p>
                <label className={`inline-block text-white text-xs font-semibold px-4 py-2 rounded-md ${membaca ? "bg-gray-300" : "bg-[#1e3a8a] hover:bg-blue-900 cursor-pointer"}`}>
                  {membaca ? "Membaca..." : "Pilih File Nilai"}
                  <input type="file" accept=".xlsx,.xls,.csv" className="hidden" disabled={membaca} onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])} />
                </label>
              </div>
            </>
          )}

          {step === "cek" && (
            <div>
              <p className="text-xs font-bold text-gray-800 mb-2">Nilai yang akan disimpan untuk {siswa.namaLengkap}</p>
              <div className="border border-gray-100 rounded-lg overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50 text-gray-500">
                    <tr>
                      <th className="p-2 text-left font-medium">Semester</th>
                      <th className="p-2 text-left font-medium">Kelas · T.A.</th>
                      <th className="p-2 text-left font-medium">Mapel terisi</th>
                      <th className="p-2 text-left font-medium">Keterangan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {hasil.map((h) => (
                      <tr key={h.nomor}>
                        <td className="p-2 font-semibold text-gray-800">Semester {h.nomor}</td>
                        <td className="p-2 text-gray-600">
                          {h.kelas} · {h.tahunAjaran}
                        </td>
                        <td className="p-2 text-gray-600">{h.mapel.length} mapel</td>
                        <td className="p-2">
                          {h.menimpa ? (
                            <span className="text-[10px] font-semibold text-amber-700 bg-amber-100 rounded px-2 py-0.5">Menimpa nilai yang ada</span>
                          ) : (
                            <span className="text-[10px] font-semibold text-green-700 bg-green-100 rounded px-2 py-0.5">Baru</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {step === "selesai" && (
            <div className="py-8 text-center">
              <i className="fa-solid fa-circle-check text-green-600 text-4xl mb-3" />
              <h3 className="font-bold text-gray-800 text-lg">Nilai Berhasil Disimpan</h3>
              <p className="text-sm text-gray-500 mt-1">{hasil.length} semester untuk {siswa.namaLengkap} sudah masuk.</p>
            </div>
          )}

          {error && <p className="text-xs text-red-600">{error}</p>}
        </div>

        <div className="px-6 py-4 border-t border-gray-200 flex justify-between shrink-0">
          {step === "cek" ? (
            <button onClick={() => setStep("setup")} disabled={menyimpan} className="text-xs font-semibold text-gray-500 hover:underline">
              &larr; Ganti file
            </button>
          ) : (
            <span />
          )}
          {step === "cek" && (
            <button onClick={simpan} disabled={menyimpan} className="bg-[#1e3a8a] hover:bg-blue-900 disabled:opacity-60 text-white text-xs font-semibold px-4 py-2 rounded-md flex items-center gap-2">
              {menyimpan && <i className="fa-solid fa-spinner animate-spin" />}
              Simpan {hasil.length} Semester
            </button>
          )}
          {step === "selesai" && (
            <button onClick={onClose} className="bg-[#1e3a8a] hover:bg-blue-900 text-white text-xs font-semibold px-4 py-2 rounded-md ml-auto">
              Tutup
            </button>
          )}
        </div>
      </div>
      {progres && <ProgressBawah judul="Menyimpan nilai..." selesai={progres.selesai} total={progres.total} />}
    </div>
  );
}
