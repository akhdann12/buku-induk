"use client";

import { useMemo, useState } from "react";
import type { Siswa } from "@/types/siswa";
import { unduhExcelBanyakSheet, SheetExcel } from "@/lib/parseExcelFile";
import { hitungRata, nilaiSemesterSiswa, norm, parseAngka, rataDariMapel } from "@/lib/nilaiTools";
import { infoSemester } from "@/lib/nilaiStatus";

type Cakupan = "semua" | "kelas" | "satu";

const angkaAtauTeks = (v: string) => parseAngka(v) ?? v;
const bulat2 = (n: number | null) => (n === null ? "" : Math.round(n * 100) / 100);

export default function ExportNilaiModal({
  siswaList,
  kelasOptions,
  onClose,
}: {
  siswaList: Siswa[];
  kelasOptions: string[];
  onClose: () => void;
}) {
  const [cakupan, setCakupan] = useState<Cakupan>("semua");
  const [kelasDipilih, setKelasDipilih] = useState(kelasOptions[0] ?? "");
  const [cariSatu, setCariSatu] = useState("");
  const [satuId, setSatuId] = useState<string | null>(null);
  const [semester, setSemester] = useState<number | "semua">("semua");
  const [sertakanRata, setSertakanRata] = useState(true);

  const hasilPencarian = useMemo(() => {
    if (!cariSatu) return [];
    return siswaList.filter((s) => (s.namaLengkap + s.nisn).toLowerCase().includes(cariSatu.toLowerCase())).slice(0, 6);
  }, [cariSatu, siswaList]);

  const targetSiswa = useMemo(() => {
    switch (cakupan) {
      case "semua":
        return siswaList;
      case "kelas":
        return siswaList.filter((s) => s.kelas === kelasDipilih);
      case "satu":
        return siswaList.filter((s) => s.id === satuId);
    }
  }, [cakupan, kelasDipilih, siswaList, satuId]);

  const daftarSemester = semester === "semua" ? [1, 2, 3, 4, 5, 6] : [semester];

  /** Satu sheet per semester: baris = siswa, kolom = mapel yang muncul di semester itu. */
  const sheets = useMemo(() => {
    const hasil: SheetExcel[] = [];
    for (const n of daftarSemester) {
      const baris = targetSiswa
        .map((s) => ({ s, nilai: nilaiSemesterSiswa(s, n) }))
        .filter((x): x is { s: Siswa; nilai: NonNullable<typeof x.nilai> } => x.nilai !== null);
      if (baris.length === 0) continue;
      const mapel = new Map<string, string>();
      for (const { nilai } of baris) for (const m of nilai.mapel) if (m.mapel.trim() && !mapel.has(norm(m.mapel))) mapel.set(norm(m.mapel), m.mapel.trim());
      const namaMapel = Array.from(mapel.values());
      const headers = ["No", "NISN", "Nama Peserta Didik", "Kelas", "Angkatan", ...namaMapel, ...(sertakanRata ? ["Rata-rata"] : [])];
      const rows = baris.map(({ s, nilai }, i) => {
        const peta = new Map(nilai.mapel.map((m) => [norm(m.mapel), m.nilai]));
        const r: Record<string, string | number> = {
          No: i + 1,
          NISN: s.nisn || "",
          "Nama Peserta Didik": s.namaLengkap,
          Kelas: `${infoSemester(n, s.tahunMasuk ?? 0).tingkat} ${s.jurusan}`.trim(),
          Angkatan: s.tahunMasuk ? String(s.tahunMasuk).slice(-2) : "",
        };
        for (const m of namaMapel) r[m] = angkaAtauTeks(peta.get(norm(m)) ?? "");
        if (sertakanRata) r["Rata-rata"] = bulat2(rataDariMapel(nilai.mapel).rata);
        return r;
      });
      hasil.push({ nama: `Semester ${n}`, headers, rows, lebar: [5, 14, 34, 12, 10, ...namaMapel.map(() => 16), 12] });
    }
    if (sertakanRata && semester === "semua") {
      const headers = ["No", "NISN", "Nama Peserta Didik", "Kelas", "Angkatan", "S1", "S2", "S3", "S4", "S5", "S6", "Rata-rata Keseluruhan"];
      const rows = targetSiswa
        .map((s) => ({ s, h: hitungRata(s) }))
        .filter((x) => x.h.keseluruhan !== null)
        .map(({ s, h }, i) => {
          const r: Record<string, string | number> = { No: i + 1, NISN: s.nisn || "", "Nama Peserta Didik": s.namaLengkap, Kelas: s.kelas, Angkatan: s.tahunMasuk ? String(s.tahunMasuk).slice(-2) : "" };
          h.perSemester.forEach((p) => (r[`S${p.nomor}`] = bulat2(p.rata)));
          r["Rata-rata Keseluruhan"] = bulat2(h.keseluruhan);
          return r;
        });
      if (rows.length > 0) hasil.push({ nama: "Rekap Rata-rata", headers, rows, lebar: [5, 14, 34, 14, 10, 8, 8, 8, 8, 8, 8, 22] });
    }
    return hasil;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetSiswa, semester, sertakanRata]);

  const adaData = sheets.some((s) => s.nama.startsWith("Semester"));

  function unduh() {
    if (!adaData) return;
    const label =
      cakupan === "semua" ? "Semua" : cakupan === "kelas" ? kelasDipilih.replaceAll(" ", "_") : (targetSiswa[0]?.namaLengkap ?? "Siswa").replaceAll(" ", "_");
    unduhExcelBanyakSheet(`Data_Nilai_${label}${semester === "semua" ? "" : `_Semester_${semester}`}.xlsx`, sheets);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 shrink-0">
          <div>
            <h2 className="font-bold text-gray-900">Export Data Nilai</h2>
            <p className="text-[11px] text-gray-500 mt-0.5">Pilih siswa dan semester yang mau diunduh.</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-400">
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <div className="px-6 py-4 space-y-3 overflow-y-auto flex-1">
          <Opsi aktif={cakupan === "semua"} onClick={() => setCakupan("semua")} icon="fa-solid fa-users" judul="Semua Siswa" keterangan={`${siswaList.length} siswa`} />
          <Opsi aktif={cakupan === "kelas"} onClick={() => setCakupan("kelas")} icon="fa-solid fa-layer-group" judul="Kelas Tertentu" keterangan={cakupan === "kelas" ? undefined : "pilih satu kelas"}>
            {cakupan === "kelas" && (
              <select value={kelasDipilih} onChange={(e) => setKelasDipilih(e.target.value)} className="mt-2 w-full text-xs border border-gray-300 rounded-md px-2 py-1.5 bg-white">
                {kelasOptions.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            )}
          </Opsi>
          <Opsi aktif={cakupan === "satu"} onClick={() => setCakupan("satu")} icon="fa-solid fa-user" judul="Satu Siswa" keterangan={cakupan === "satu" ? undefined : "cari & pilih nama"}>
            {cakupan === "satu" && (
              <div className="mt-2">
                <input
                  value={satuId ? siswaList.find((s) => s.id === satuId)?.namaLengkap ?? "" : cariSatu}
                  onChange={(e) => {
                    setSatuId(null);
                    setCariSatu(e.target.value);
                  }}
                  placeholder="Cari nama atau NISN..."
                  className="w-full text-xs border border-gray-300 rounded-md px-2 py-1.5"
                />
                {hasilPencarian.length > 0 && !satuId && (
                  <div className="mt-1 border border-gray-100 rounded-md divide-y divide-gray-100 max-h-32 overflow-y-auto">
                    {hasilPencarian.map((s) => (
                      <button
                        key={s.id}
                        onClick={() => {
                          setSatuId(s.id);
                          setCariSatu("");
                        }}
                        className="w-full text-left px-2 py-1.5 text-xs hover:bg-blue-50"
                      >
                        {s.namaLengkap} <span className="text-gray-400">({s.nisn || "-"})</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </Opsi>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <label className="text-[11px] font-medium text-gray-600 block mb-1">Semester</label>
              <select
                value={semester}
                onChange={(e) => setSemester(e.target.value === "semua" ? "semua" : Number(e.target.value))}
                className="w-full text-xs border border-gray-300 rounded-md px-2 py-2 bg-white"
              >
                <option value="semua">Semua semester (1-6)</option>
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    Semester {n}
                  </option>
                ))}
              </select>
            </div>
            <label className="flex items-end gap-2 text-xs text-gray-700 pb-2 cursor-pointer">
              <input type="checkbox" checked={sertakanRata} onChange={(e) => setSertakanRata(e.target.checked)} />
              Sertakan rata-rata
            </label>
          </div>
          <p className="text-[11px] text-gray-400">Satu sheet per semester{semester === "semua" && sertakanRata ? ", ditambah sheet rekap rata-rata keseluruhan" : ""}. Mapel Pramuka/ekstrakurikuler tidak ikut rata-rata.</p>
        </div>

        <div className="px-6 py-4 border-t border-gray-200 flex justify-between items-center shrink-0">
          <p className="text-xs text-gray-500">
            {targetSiswa.length} siswa{targetSiswa.length > 0 && !adaData ? " · belum ada nilai" : ""}
          </p>
          <button onClick={unduh} disabled={!adaData} className="bg-[#1e3a8a] hover:bg-blue-900 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-md flex items-center gap-2">
            <i className="fa-solid fa-file-arrow-down" /> Unduh Excel
          </button>
        </div>
      </div>
    </div>
  );
}

function Opsi({ aktif, onClick, icon, judul, keterangan, children }: { aktif: boolean; onClick: () => void; icon: string; judul: string; keterangan?: string; children?: React.ReactNode }) {
  return (
    <div className={`w-full text-left p-3 rounded-lg border transition ${aktif ? "border-blue-400 bg-blue-50" : "border-gray-200 hover:border-gray-300"}`}>
      <button type="button" onClick={onClick} className="w-full text-left">
        <span className="flex items-center gap-3">
          <span className={`w-8 h-8 rounded-lg flex items-center justify-center ${aktif ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-500"}`}>
            <i className={icon} />
          </span>
          <span className="block">
            <span className="block text-sm font-semibold text-gray-800">{judul}</span>
            {keterangan && <span className="block text-[11px] text-gray-500">{keterangan}</span>}
          </span>
        </span>
      </button>
      {children}
    </div>
  );
}
