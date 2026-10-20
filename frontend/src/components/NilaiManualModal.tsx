"use client";

import { useEffect, useState } from "react";
import { Siswa, NilaiMapel } from "@/types/siswa";
import { simpanNilaiUntukSiswa, listTahunAjaranTersedia } from "@/lib/api";
import { templateMapelUntukTingkat, Tingkat } from "@/lib/templateMapel";
import { labelTA } from "@/lib/angkatan";

export default function NilaiManualModal({
  siswa,
  onClose,
  onSelesai,
}: {
  siswa: Siswa;
  onClose: () => void;
  onSelesai: () => void;
}) {
  // Rapor dicatat per tingkat. Kelas pada rapor = tingkat + jurusan, mis. "X TKJ".
  const [tingkatPilih, setTingkatPilih] = useState<Tingkat | "">("");
  const [semester, setSemester] = useState("Semester 1");
  const [tahunAjaran, setTahunAjaran] = useState("");
  const [tahunAjaranOptions, setTahunAjaranOptions] = useState<string[]>([]);
  const [baris, setBaris] = useState<NilaiMapel[]>([]);
  const [menyimpan, setMenyimpan] = useState(false);
  const [selesai, setSelesai] = useState(false);

  useEffect(() => {
    listTahunAjaranTersedia().then((list) => {
      setTahunAjaranOptions(list);
      setTahunAjaran(list[0] ?? "");
    });
  }, []);

  const kelas = tingkatPilih ? `${tingkatPilih} ${siswa.jurusan}`.trim() : "";

  function pilihTingkat(t: Tingkat | "") {
    setTingkatPilih(t);
    if (!t) return;
    const semuaMapel = templateMapelUntukTingkat(t).flatMap((k) => k.mapel);
    setBaris((prev) => {
      const prevMap = new Map(prev.map((b) => [b.mapel, b.nilai]));
      return semuaMapel.map((m) => ({ mapel: m, nilai: prevMap.get(m) ?? "" }));
    });
    // Tahun pelajaran diisi otomatis dari tahun masuk: kelas X = tahun masuk, XI = +1, XII = +2
    if (siswa.tahunMasuk) setTahunAjaran(labelTA(siswa.tahunMasuk + ["X", "XI", "XII"].indexOf(t)));
  }

  function ubahNilaiPadaBaris(index: number, nilai: string) {
    setBaris((prev) => prev.map((row, i) => (i === index ? { ...row, nilai } : row)));
  }

  function tambahBarisKosong() {
    setBaris((prev) => [...prev, { mapel: "", nilai: "" }]);
  }

  function ubahNamaMapelKustom(index: number, namaBaru: string) {
    setBaris((prev) => prev.map((b, i) => (i === index ? { ...b, mapel: namaBaru } : b)));
  }

  function hapusBaris(index: number) {
    setBaris((prev) => prev.filter((_, i) => i !== index));
  }

  const konteksLengkap = Boolean(kelas && semester && tahunAjaran);
  const adaNilaiTerisi = baris.some((b) => b.mapel.trim() && b.nilai.trim());

  async function simpan() {
    if (!konteksLengkap) return;
    setMenyimpan(true);
    const mapelValid = baris.filter((b) => b.mapel.trim());
    await simpanNilaiUntukSiswa(siswa.id, {
      id: crypto.randomUUID(),
      kelas,
      semester,
      tahunAjaran,
      mapel: mapelValid,
      sumberFile: "Input manual",
      cocokOtomatis: false,
    });
    setMenyimpan(false);
    setSelesai(true);
    onSelesai();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={menyimpan ? undefined : onClose} />
      <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 shrink-0">
          <div>
            <h2 className="font-bold text-gray-900">Input Nilai Manual</h2>
            <p className="text-[11px] text-gray-500 mt-0.5">
              {siswa.namaLengkap} &middot; Cocok untuk siswa pindahan yang bawa rapor fisik dari sekolah lama.
            </p>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-400">
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <div className="px-6 py-4 overflow-y-auto flex-1">
          {selesai ? (
            <div className="py-10 text-center">
              <i className="fa-solid fa-circle-check text-green-600 text-4xl mb-3" />
              <h3 className="font-bold text-gray-800 text-lg">Nilai Tersimpan</h3>
              <p className="text-sm text-gray-500 mt-1">
                Rapor {kelas} &middot; {semester} &middot; TA {tahunAjaran} untuk {siswa.namaLengkap} berhasil disimpan.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 grid grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] font-medium text-gray-600 block mb-1">Tingkat</label>
                  <select
                    value={tingkatPilih}
                    onChange={(e) => pilihTingkat(e.target.value as Tingkat | "")}
                    className="w-full text-xs border border-gray-300 rounded-md px-2 py-2 bg-white"
                  >
                    <option value="">Pilih tingkat...</option>
                    <option value="X">Kelas X</option>
                    <option value="XI">Kelas XI</option>
                    <option value="XII">Kelas XII</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-medium text-gray-600 block mb-1">Semester</label>
                  <select
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    className="w-full text-xs border border-gray-300 rounded-md px-2 py-2 bg-white"
                  >
                    <option>Semester 1</option>
                    <option>Semester 2</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-medium text-gray-600 block mb-1">Tahun Ajaran</label>
                  <input
                    list="ta-manual"
                    value={tahunAjaran}
                    onChange={(e) => setTahunAjaran(e.target.value)}
                    placeholder="mis. 2024/2025"
                    className="w-full text-xs border border-gray-300 rounded-md px-2 py-2"
                  />
                  <datalist id="ta-manual">
                    {tahunAjaranOptions.map((t) => (
                      <option key={t} value={t} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-semibold text-gray-600">Nilai per Mata Pelajaran</p>
                  <button onClick={tambahBarisKosong} className="text-[11px] font-semibold text-blue-700 hover:underline flex items-center gap-1">
                    <i className="fa-solid fa-plus" /> Tambah Mapel
                  </button>
                </div>

                {baris.length === 0 && (
                  <p className="text-xs text-gray-400 py-4 text-center border border-dashed border-gray-200 rounded-lg">
                    Pilih tingkat dulu untuk memuat daftar mata pelajaran, atau tambah mapel manual.
                  </p>
                )}

                <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                  {baris.map((b, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input
                        value={b.mapel}
                        onChange={(e) => ubahNamaMapelKustom(i, e.target.value)}
                        placeholder="Nama mata pelajaran"
                        className="flex-1 text-xs border border-gray-300 rounded-md px-2 py-1.5"
                      />
                      <input
                        value={b.nilai}
                        onChange={(e) => ubahNilaiPadaBaris(i, e.target.value)}
                        placeholder="Nilai"
                        className="w-20 text-xs border border-gray-300 rounded-md px-2 py-1.5 text-center"
                      />
                      <button onClick={() => hapusBaris(i)} className="text-red-400 hover:text-red-600 w-6">
                        <i className="fa-solid fa-trash text-xs" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-gray-200 flex justify-end gap-2 shrink-0">
          {selesai ? (
            <button onClick={onClose} className="bg-[#1e3a8a] hover:bg-blue-900 text-white text-xs font-semibold px-4 py-2 rounded-md">
              Tutup
            </button>
          ) : (
            <button
              onClick={simpan}
              disabled={!konteksLengkap || !adaNilaiTerisi || menyimpan}
              className="bg-[#1e3a8a] hover:bg-blue-900 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-md flex items-center gap-2"
            >
              {menyimpan && <i className="fa-solid fa-spinner animate-spin" />}
              Simpan Nilai
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
