"use client";

import { useEffect, useMemo, useState } from "react";
import { parseExcelFile, parseGoogleSheets, ParsedSheet, unduhTemplateExcel } from "@/lib/parseExcelFile";
import { cocokkanNilaiKeSiswa, buatObjekNilaiSemester, BarisNilaiImport } from "@/lib/parseNilai";
import { getSiswaList, simpanNilaiMassal, listTahunMasuk, TahunMasukItem } from "@/lib/api";
import { infoSemester, semesterTerlewat } from "@/lib/nilaiStatus";
import { templateMapelUntukTingkat } from "@/lib/templateMapel";
import { Siswa } from "@/types/siswa";
import ProgressBawah from "@/components/ProgressBawah";

type Step = "setup" | "cocokkan" | "selesai";
type Sumber = "file" | "sheets";

/**
 * Alur impor nilai:
 *   1. pilih angkatan (tahun ajaran)  2. pilih semester  3. berikan file atau link Google Sheets
 *   -> sistem mencocokkan nama/NISN di file dengan siswa angkatan itu -> simpan.
 * Tidak per kelas: satu file boleh hanya berisi sebagian siswa (mis. satu jurusan); siswa lain
 * di angkatan itu dibiarkan dan tetap ditandai "nilai kosong" di Data Siswa.
 */
export default function ImportNilaiModal({ onClose, onSelesai }: { onClose: () => void; onSelesai: () => void }) {
  const [step, setStep] = useState<Step>("setup");
  const [siswaList, setSiswaList] = useState<Siswa[]>([]);
  const [tahunOptions, setTahunOptions] = useState<TahunMasukItem[]>([]);
  const [angkatan, setAngkatan] = useState<number | "">("");
  const [semesterKe, setSemesterKe] = useState<number | "">("");
  const [sumber, setSumber] = useState<Sumber>("file");
  const [linkSheets, setLinkSheets] = useState("");
  const [membaca, setMembaca] = useState(false);

  const [hasil, setHasil] = useState<BarisNilaiImport[]>([]);
  const [override, setOverride] = useState<Record<number, string>>({});
  const [errorFile, setErrorFile] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);
  const [progres, setProgres] = useState<{ selesai: number; total: number } | null>(null);
  const [ringkasan, setRingkasan] = useState<{ tersimpan: number } | null>(null);

  useEffect(() => {
    getSiswaList().then(setSiswaList);
    listTahunMasuk().then(setTahunOptions);
  }, []);

  const siswaAngkatan = useMemo(() => (angkatan === "" ? [] : siswaList.filter((s) => s.tahunMasuk === angkatan)), [siswaList, angkatan]);
  const info = angkatan !== "" && semesterKe !== "" ? infoSemester(semesterKe, angkatan) : null;
  const konteksLengkap = info !== null;
  const belumBerjalan = angkatan !== "" && semesterKe !== "" && semesterKe > semesterTerlewat(angkatan) + 1;

  function unduhTemplate() {
    if (!info) return;
    const semuaMapel = templateMapelUntukTingkat(info.tingkat).flatMap((k) => k.mapel);
    unduhTemplateExcel(`Template_Nilai_Angkatan_${angkatan}_Semester_${semesterKe}.xlsx`, ["NISN", "Nama Peserta Didik", ...semuaMapel]);
  }

  function terimaHasilBaca(result: ParsedSheet, nama: string) {
    if (result.rows.length === 0) {
      setErrorFile("File kosong atau tidak terbaca.");
      return;
    }
    setFileName(nama);
    setOverride({});
    setHasil(cocokkanNilaiKeSiswa(result.rows, result.headers, siswaAngkatan));
    setStep("cocokkan");
  }

  async function handleFile(file: File) {
    setErrorFile(null);
    setMembaca(true);
    try {
      terimaHasilBaca(await parseExcelFile(file), file.name);
    } catch {
      setErrorFile("Gagal membaca file. Pastikan formatnya .xlsx, .xls, atau .csv.");
    } finally {
      setMembaca(false);
    }
  }

  async function handleSheets() {
    setErrorFile(null);
    setMembaca(true);
    try {
      terimaHasilBaca(await parseGoogleSheets(linkSheets), "Google Sheets");
    } catch (e) {
      const kode = e instanceof Error ? e.message : "";
      setErrorFile(
        kode === "LINK_TIDAK_VALID"
          ? "Link bukan link Google Sheets. Salin link dari bilah alamat browser saat spreadsheet terbuka."
          : 'Spreadsheet tidak bisa dibuka. Pastikan akses dibagikan ke "Siapa saja yang memiliki link", atau unduh sebagai .xlsx lalu unggah lewat tab File.'
      );
    } finally {
      setMembaca(false);
    }
  }

  const siswaPerId = useMemo(() => new Map(siswaList.map((s) => [s.id, s])), [siswaList]);

  function siswaTerpilih(baris: BarisNilaiImport): Siswa | null {
    const id = override[baris.rowIndex] ?? baris.hasilMatch.match?.id;
    return id ? siswaPerId.get(id) ?? null : null;
  }

  const terpilih = hasil.map((b) => ({ baris: b, siswa: siswaTerpilih(b) }));
  const jumlahCocok = terpilih.filter((t) => t.siswa).length;
  const idTercocok = new Set(terpilih.map((t) => t.siswa?.id).filter(Boolean));
  const tidakAdaDiFile = siswaAngkatan.filter((s) => s.status === "aktif" && !idTercocok.has(s.id)).length;

  async function simpanSemua() {
    if (!info) return;
    setMenyimpan(true);
    setErrorFile(null);
    // Satu siswa hanya sekali: kalau ada baris dobel, yang terakhir dipakai
    const perSiswa = new Map<string, ReturnType<typeof buatObjekNilaiSemester>>();
    for (const { baris, siswa } of terpilih) {
      if (!siswa) continue;
      const kelas = `${info.tingkat} ${siswa.jurusan}`.trim(); // tingkat dari semester; kelas Dapodik tidak dipakai
      perSiswa.set(siswa.id, buatObjekNilaiSemester(baris, kelas, info.semester, info.tahunAjaran, fileName));
    }
    const items = Array.from(perSiswa, ([siswaId, nilai]) => ({ siswaId, nilai }));
    setProgres({ selesai: 0, total: items.length });
    try {
      const res = await simpanNilaiMassal(items, setProgres);
      setRingkasan({ tersimpan: res.tersimpan });
      setStep("selesai");
      onSelesai();
    } catch (e) {
      setErrorFile((e as Error).message || "Gagal menyimpan nilai. Coba lagi.");
    } finally {
      setMenyimpan(false);
      setProgres(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={menyimpan ? undefined : onClose} />
      <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 shrink-0">
          <div>
            <h2 className="font-bold text-gray-900">Impor Nilai</h2>
            <p className="text-[11px] text-gray-500 mt-0.5">
              {info ? (
                <>
                  Angkatan <span className="font-semibold text-blue-700">{String(angkatan).slice(-2)}</span> ·{" "}
                  <span className="font-semibold text-blue-700">Semester {semesterKe}</span> (Kelas {info.tingkat}, tahun pelajaran {info.tahunAjaran})
                </>
              ) : (
                "Pilih angkatan dan semester, lalu berikan file nilai atau link spreadsheet"
              )}
            </p>
          </div>
          <button onClick={onClose} disabled={menyimpan} className="w-8 h-8 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-400">
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <div className="px-6 py-4 overflow-y-auto flex-1">
          {step === "setup" && (
            <div className="space-y-5">
              <div className="bg-blue-50 border border-blue-100 rounded-lg p-4">
                <p className="text-xs font-bold text-blue-800 mb-3 flex items-center gap-2">
                  <i className="fa-solid fa-circle-info" /> Pilih angkatan, lalu semester ke berapa
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-medium text-gray-600 block mb-1">1. Angkatan (tahun ajaran masuk)</label>
                    <select
                      value={angkatan}
                      onChange={(e) => setAngkatan(e.target.value === "" ? "" : Number(e.target.value))}
                      className="w-full text-xs border border-gray-300 rounded-md px-2 py-2 bg-white"
                    >
                      <option value="">Pilih angkatan...</option>
                      {tahunOptions.map((t) => {
                        const jumlah = siswaList.filter((s) => s.tahunMasuk === t.tahunMulai).length;
                        return (
                          <option key={t.tahunMulai} value={t.tahunMulai} disabled={jumlah === 0}>
                            Angkatan {t.angkatan} · T.A. {t.label} · {jumlah} siswa
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-gray-600 block mb-1">2. Semester</label>
                    <select
                      value={semesterKe}
                      onChange={(e) => setSemesterKe(e.target.value === "" ? "" : Number(e.target.value))}
                      className="w-full text-xs border border-gray-300 rounded-md px-2 py-2 bg-white"
                    >
                      <option value="">Pilih semester...</option>
                      {[1, 2, 3, 4, 5, 6].map((n) => (
                        <option key={n} value={n}>
                          Semester {n} · Kelas {["X", "XI", "XII"][Math.floor((n - 1) / 2)]} ({n % 2 === 1 ? "Ganjil" : "Genap"})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                {belumBerjalan && (
                  <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-md p-2 mt-3">
                    Semester ini belum berjalan menurut kalender sekolah. Tetap bisa diunggah kalau datanya memang sudah ada.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between">
                <p className="text-xs text-gray-500">Belum tahu kolom apa saja yang dibutuhkan?</p>
                <button
                  onClick={unduhTemplate}
                  disabled={!info}
                  className="text-xs font-semibold text-blue-700 hover:underline disabled:opacity-40 disabled:no-underline flex items-center gap-1"
                >
                  <i className="fa-solid fa-file-arrow-down" /> Unduh Template Excel ({info ? `Kelas ${info.tingkat}` : "pilih semester dulu"})
                </button>
              </div>

              <div>
                <p className="text-xs text-gray-500 mb-2">
                  Format: kolom <strong>NISN</strong> (kunci pencocokan paling akurat), <strong>Nama Peserta Didik</strong>, lalu satu kolom per mata pelajaran.
                  File boleh hanya berisi sebagian siswa (mis. satu jurusan saja); siswa lain di angkatan ini tidak diubah.
                </p>

                <div className="grid grid-cols-2 bg-gray-100 rounded-lg p-1 text-xs font-semibold mb-3">
                  {([["file", "Unggah File"], ["sheets", "Link Google Sheets"]] as const).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => { setSumber(k); setErrorFile(null); }}
                      className={`py-2 rounded-md ${sumber === k ? "bg-white text-[#1e3a8a] shadow-sm" : "text-gray-600"}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {sumber === "file" ? (
                  <div className={`rounded-lg border-2 border-dashed p-8 text-center ${konteksLengkap ? "border-gray-300 bg-gray-50" : "border-gray-200 bg-gray-100 opacity-60"}`}>
                    <i className="fa-solid fa-cloud-arrow-up text-gray-400 text-3xl mb-2" />
                    <p className="text-sm font-medium text-gray-700">Pilih file nilai</p>
                    <p className="text-xs text-gray-400 mt-1 mb-3">.xlsx, .xls, atau .csv</p>
                    <label
                      className={`inline-block text-white text-xs font-semibold px-4 py-2 rounded-md ${
                        konteksLengkap && !membaca ? "bg-[#1e3a8a] hover:bg-blue-900 cursor-pointer" : "bg-gray-300 cursor-not-allowed"
                      }`}
                    >
                      {membaca ? "Membaca..." : "Pilih File"}
                      <input
                        type="file"
                        accept=".xlsx,.xls,.csv"
                        className="hidden"
                        disabled={!konteksLengkap || membaca}
                        onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
                      />
                    </label>
                  </div>
                ) : (
                  <div className={`rounded-lg border border-gray-300 p-4 ${konteksLengkap ? "bg-gray-50" : "bg-gray-100 opacity-60"}`}>
                    <label className="text-xs font-semibold text-gray-700 block mb-1">Link Google Sheets</label>
                    <div className="flex gap-2">
                      <input
                        value={linkSheets}
                        onChange={(e) => setLinkSheets(e.target.value)}
                        disabled={!konteksLengkap}
                        placeholder="https://docs.google.com/spreadsheets/d/..."
                        className="flex-1 text-sm border border-gray-300 rounded-md px-3 py-2 bg-white"
                      />
                      <button
                        onClick={handleSheets}
                        disabled={!konteksLengkap || !linkSheets.trim() || membaca}
                        className="bg-[#1e3a8a] hover:bg-blue-900 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-md"
                      >
                        {membaca ? "Membaca..." : "Ambil Data"}
                      </button>
                    </div>
                    <p className="text-[11px] text-gray-500 mt-2">Bagikan spreadsheet dengan akses &quot;Siapa saja yang memiliki link&quot; (cukup lihat).</p>
                  </div>
                )}
                {!konteksLengkap && <p className="text-[11px] text-amber-600 mt-2">Pilih angkatan dan semester di atas dulu.</p>}
                {errorFile && <p className="text-xs text-red-600 mt-2">{errorFile}</p>}
              </div>
            </div>
          )}

          {step === "cocokkan" && (
            <div>
              <div className="flex flex-wrap items-center gap-3 mb-3">
                <p className="text-xs font-bold text-gray-800">
                  Hasil Pencocokan &middot; {jumlahCocok}/{hasil.length} baris cocok dengan siswa angkatan {String(angkatan).slice(-2)}
                </p>
                {tidakAdaDiFile > 0 && (
                  <span className="text-[11px] text-gray-600 bg-gray-100 border border-gray-200 rounded px-2 py-0.5">
                    {tidakAdaDiFile} siswa aktif angkatan ini tidak ada di file (nilainya tidak diubah)
                  </span>
                )}
              </div>
              <div className="border border-gray-100 rounded-lg overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50 text-gray-500">
                    <tr>
                      <th className="p-2 text-left font-medium">Nama di File</th>
                      <th className="p-2 text-left font-medium">Mapel</th>
                      <th className="p-2 text-left font-medium">Dicocokkan Ke</th>
                      <th className="p-2 text-left font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {terpilih.map(({ baris, siswa }) => (
                      <tr key={baris.rowIndex}>
                        <td className="p-2">
                          <p className="font-semibold text-gray-800">{baris.namaDiFile || "(kosong)"}</p>
                          {baris.nisnDiFile && <p className="text-[10px] text-gray-400 font-mono">{baris.nisnDiFile}</p>}
                        </td>
                        <td className="p-2 text-gray-600">{baris.mapel.length} mapel</td>
                        <td className="p-2">
                          <select
                            value={override[baris.rowIndex] ?? baris.hasilMatch.match?.id ?? ""}
                            onChange={(e) => setOverride((o) => ({ ...o, [baris.rowIndex]: e.target.value }))}
                            className="text-xs border border-gray-300 rounded px-2 py-1 bg-white w-48"
                          >
                            <option value="">&mdash; Tidak dicocokkan &mdash;</option>
                            {siswaAngkatan.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.namaLengkap} ({s.nisn || "-"})
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="p-2">
                          {siswa ? (
                            <span className="inline-flex items-center gap-1 text-green-700 bg-green-100 rounded px-2 py-0.5 text-[10px] font-semibold">
                              <i className="fa-solid fa-circle-check" />
                              {baris.hasilMatch.method === "nisn" && !override[baris.rowIndex] ? "Cocok NISN" : override[baris.rowIndex] ? "Dipilih manual" : `Cocok nama (${Math.round(baris.hasilMatch.score * 100)}%)`}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-amber-700 bg-amber-100 rounded px-2 py-0.5 text-[10px] font-semibold">
                              <i className="fa-solid fa-triangle-exclamation" /> Tidak ditemukan di angkatan ini
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {errorFile && <p className="text-xs text-red-600 mt-3">{errorFile}</p>}
            </div>
          )}

          {step === "selesai" && (
            <div className="py-10 text-center">
              <i className="fa-solid fa-circle-check text-green-600 text-4xl mb-3" />
              <h3 className="font-bold text-gray-800 text-lg">Nilai Berhasil Disimpan</h3>
              <p className="text-sm text-gray-500 mt-1">
                Nilai {ringkasan?.tersimpan ?? jumlahCocok} siswa angkatan {String(angkatan).slice(-2)} untuk Semester {semesterKe} sudah masuk.
              </p>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-gray-200 flex justify-between shrink-0">
          {step === "cocokkan" ? (
            <button onClick={() => setStep("setup")} disabled={menyimpan} className="text-xs font-semibold text-gray-500 hover:underline">
              &larr; Ganti file
            </button>
          ) : (
            <span />
          )}
          {step === "cocokkan" && (
            <button
              onClick={simpanSemua}
              disabled={menyimpan || jumlahCocok === 0}
              className="bg-[#1e3a8a] hover:bg-blue-900 disabled:opacity-60 text-white text-xs font-semibold px-4 py-2 rounded-md flex items-center gap-2"
            >
              {menyimpan && <i className="fa-solid fa-spinner animate-spin" />}
              Simpan Nilai ({jumlahCocok} siswa)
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
