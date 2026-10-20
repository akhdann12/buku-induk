"use client";

import { useEffect, useMemo, useState } from "react";
import { Siswa, emptySiswa } from "@/types/siswa";
import { saveSiswa, listTahunMasuk, TahunMasukItem } from "@/lib/api";
import { tahunAjaranSekarang } from "@/lib/tahunAjaran";

const INPUT = "w-full text-sm border border-gray-300 rounded-md px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-blue-500";

export default function TambahSiswaModal({
  siswa,
  onClose,
  onSelesai,
}: {
  siswa: Siswa[];
  onClose: () => void;
  onSelesai: (idBaru: string) => void;
}) {
  const [tahunList, setTahunList] = useState<TahunMasukItem[]>([]);
  const [nama, setNama] = useState("");
  const [jk, setJk] = useState<"Laki-laki" | "Perempuan" | "">("");
  const [nisn, setNisn] = useState("");
  const [tempatLahir, setTempatLahir] = useState("");
  const [tanggalLahir, setTanggalLahir] = useState("");
  const [tahunMasuk, setTahunMasuk] = useState<number | "">("");
  const [jurusan, setJurusan] = useState("");
  const [proses, setProses] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listTahunMasuk()
      .then((l) => {
        setTahunList(l);
        const sekarang = tahunAjaranSekarang().tahunMulai;
        setTahunMasuk((cur) => (cur !== "" ? cur : (l.find((t) => t.tahunMulai === sekarang) ?? l[0])?.tahunMulai ?? ""));
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  const jurusanTersedia = useMemo(() => Array.from(new Set(siswa.map((s) => s.jurusan).filter(Boolean))).sort(), [siswa]);

  async function kirim(e: React.SyntheticEvent) {
    e.preventDefault();
    setError(null);
    const nisnBersih = nisn.trim();
    if (nisnBersih && siswa.some((s) => s.nisn === nisnBersih)) {
      setError("NISN ini sudah dipakai siswa lain.");
      return;
    }
    if (tahunMasuk === "") {
      setError("Pilih tahun masuk.");
      return;
    }
    setProses(true);
    try {
      const baru = emptySiswa({
        namaLengkap: nama.trim(),
        jenisKelamin: jk,
        nisn: nisnBersih,
        tempatLahir: tempatLahir.trim(),
        tanggalLahir,
        tahunMasuk,
        jurusan: jurusan.trim().toUpperCase(),
        status: "aktif",
        asalData: "manual",
        updatedAt: new Date().toISOString(),
      });
      const tersimpan = await saveSiswa(baru);
      onSelesai(tersimpan.id);
    } catch (err) {
      setError((err as Error).message);
      setProses(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={proses ? undefined : onClose} />
      <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between px-6 py-4 border-b border-gray-200">
          <div>
            <h2 className="font-bold text-gray-900">Tambah Siswa Manual</h2>
            <p className="text-[11px] text-gray-500 mt-0.5">Isi data pokok dulu. Data lengkap buku induk bisa diisi di halaman detail setelah ini.</p>
          </div>
          <button onClick={onClose} disabled={proses} className="w-8 h-8 rounded-full hover:bg-gray-100 text-gray-400">
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <form onSubmit={kirim} className="p-6 space-y-4">
          <div>
            <label className="text-xs font-semibold text-gray-700 block mb-1">Nama Lengkap *</label>
            <input className={INPUT} value={nama} onChange={(e) => setNama(e.target.value)} required autoFocus />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1">Jenis Kelamin *</label>
              <select className={INPUT} value={jk} onChange={(e) => setJk(e.target.value as typeof jk)} required>
                <option value="">Pilih...</option>
                <option value="Laki-laki">Laki-laki</option>
                <option value="Perempuan">Perempuan</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1">NISN</label>
              <input className={INPUT} value={nisn} onChange={(e) => setNisn(e.target.value)} inputMode="numeric" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1">Tempat Lahir</label>
              <input className={INPUT} value={tempatLahir} onChange={(e) => setTempatLahir(e.target.value)} />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1">Tanggal Lahir</label>
              <input type="date" className={INPUT} value={tanggalLahir} onChange={(e) => setTanggalLahir(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1">Tahun Masuk *</label>
              <select className={INPUT} value={tahunMasuk} onChange={(e) => setTahunMasuk(Number(e.target.value))} required>
                {tahunList.length === 0 && <option value="">Memuat...</option>}
                {tahunList.map((t) => (
                  <option key={t.tahunMulai} value={t.tahunMulai}>
                    {t.tahunMulai} (angkatan {t.angkatan})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1">Jurusan *</label>
              <input className={INPUT} list="daftar-jurusan-manual" value={jurusan} onChange={(e) => setJurusan(e.target.value)} placeholder="mis. TKJ" required />
              <datalist id="daftar-jurusan-manual">
                {jurusanTersedia.map((j) => (
                  <option key={j} value={j} />
                ))}
              </datalist>
            </div>
          </div>
          <p className="text-[11px] text-gray-500 bg-blue-50 border border-blue-100 rounded-md p-3">
            Kelas belum diisi di sini. Atur lewat tombol <b>Atur Kelas</b> di halaman Data Siswa. NIS diberikan lewat menu Pengaturan.
          </p>
          {error && <p className="text-xs text-red-600">{error}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} disabled={proses} className="text-xs font-semibold text-gray-500 px-3 py-2">
              Batal
            </button>
            <button
              disabled={proses || !nama.trim() || !jk || !jurusan.trim() || tahunMasuk === ""}
              className="bg-[#1e3a8a] hover:bg-blue-900 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-md flex items-center gap-2"
            >
              {proses && <i className="fa-solid fa-spinner animate-spin" />}
              Simpan &amp; Lengkapi Data
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
