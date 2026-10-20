"use client";

import { useMemo, useState } from "react";
import { Siswa, hitungKelengkapan } from "@/types/siswa";
import { unduhTemplateExcel } from "@/lib/parseExcelFile";

type Cakupan = "semua" | "kelas" | "satu";

export default function ExportSiswaModal({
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
      default:
        return [];
    }
  }, [cakupan, kelasDipilih, siswaList, satuId]);

  function unduh() {
    if (targetSiswa.length === 0) return;
    const headers = [
      "NIS", "NISN", "Nama Lengkap", "Jenis Kelamin", "Tempat Lahir", "Tanggal Lahir",
      "Kelas", "Jurusan", "Status", "Nama Ayah", "Nama Ibu", "Alamat", "No Telepon", "Kelengkapan Data (%)",
    ];
    const rows = targetSiswa.map((s) => ({
      "NIS": s.nomorInduk,
      "NISN": s.nisn,
      "Nama Lengkap": s.namaLengkap,
      "Jenis Kelamin": s.jenisKelamin,
      "Tempat Lahir": s.tempatLahir,
      "Tanggal Lahir": s.tanggalLahir,
      "Kelas": s.kelas,
      "Jurusan": s.jurusan,
      "Status": s.status,
      "Nama Ayah": s.ayah.nama,
      "Nama Ibu": s.ibu.nama,
      "Alamat": s.alamat,
      "No Telepon": s.noTelepon,
      "Kelengkapan Data (%)": String(hitungKelengkapan(s).persen),
    }));
    const namaFile =
      cakupan === "semua"
        ? "Data_Siswa_Semua.xlsx"
        : cakupan === "kelas"
        ? `Data_Siswa_${kelasDipilih.replaceAll(" ", "_")}.xlsx`
        : `Data_Siswa_${targetSiswa[0]?.namaLengkap.replaceAll(" ", "_")}.xlsx`;
    unduhTemplateExcel(namaFile, headers, rows);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-lg">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div>
            <h2 className="font-bold text-gray-900">Export Data Siswa</h2>
            <p className="text-[11px] text-gray-500 mt-0.5">Pilih data mana yang mau diunduh.</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-400">
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <div className="px-6 py-4 space-y-3">
          <OpsiCakupan
            aktif={cakupan === "semua"}
            onClick={() => setCakupan("semua")}
            icon="fa-solid fa-users"
            judul="Semua Siswa"
            keterangan={`${siswaList.length} siswa`}
          />
          <OpsiCakupan
            aktif={cakupan === "kelas"}
            onClick={() => setCakupan("kelas")}
            icon="fa-solid fa-layer-group"
            judul="Kelas Tertentu"
            keterangan={cakupan === "kelas" ? undefined : "pilih satu kelas"}
          >
            {cakupan === "kelas" && (
              <select
                value={kelasDipilih}
                onChange={(e) => setKelasDipilih(e.target.value)}
                className="mt-2 w-full text-xs border border-gray-300 rounded-md px-2 py-1.5 bg-white"
              >
                {kelasOptions.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            )}
          </OpsiCakupan>
          <OpsiCakupan
            aktif={cakupan === "satu"}
            onClick={() => setCakupan("satu")}
            icon="fa-solid fa-user"
            judul="Satu Siswa"
            keterangan={cakupan === "satu" ? undefined : "cari & pilih nama"}
          >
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
          </OpsiCakupan>
        </div>

        <div className="px-6 py-4 border-t border-gray-200 flex justify-between items-center">
          <p className="text-xs text-gray-500">{targetSiswa.length} siswa akan diekspor</p>
          <button
            onClick={unduh}
            disabled={targetSiswa.length === 0}
            className="bg-[#1e3a8a] hover:bg-blue-900 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-md flex items-center gap-2"
          >
            <i className="fa-solid fa-file-arrow-down" /> Unduh Excel
          </button>
        </div>
      </div>
    </div>
  );
}

function OpsiCakupan({
  aktif,
  onClick,
  icon,
  judul,
  keterangan,
  nonaktif,
  children,
}: {
  aktif: boolean;
  onClick: () => void;
  icon: string;
  judul: string;
  keterangan?: string;
  nonaktif?: boolean;
  children?: React.ReactNode;
}) {
  // Kartu pilihan: hanya bagian judul yang berupa <button>. Isian tambahan (select / input / daftar hasil)
  // diletakkan di luar <button> karena HTML tidak membolehkan <button> bersarang di dalam <button>.
  return (
    <div
      className={`w-full text-left p-3 rounded-lg border transition ${
        aktif ? "border-blue-400 bg-blue-50" : "border-gray-200 hover:border-gray-300"
      } ${nonaktif ? "opacity-40" : ""}`}
    >
      <button type="button" onClick={onClick} disabled={nonaktif} className={`w-full text-left ${nonaktif ? "cursor-not-allowed" : ""}`}>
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
