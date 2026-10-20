"use client";

import { useMemo, useState } from "react";
import { Siswa } from "@/types/siswa";
import { saveSiswa } from "@/lib/api";

type Jenis = "pindah" | "dikeluarkan";
type Langkah = "jenis" | "setuju" | "cari" | "detail";

const INPUT = "w-full text-sm border border-gray-300 rounded-md px-3 py-2 bg-white text-gray-900 focus:outline-none focus:ring-1 focus:ring-blue-500";

const ALASAN_PINDAH = ["Mengikuti orang tua/wali pindah tugas atau domisili", "Alasan keluarga", "Ingin melanjutkan di sekolah/jurusan lain", "Alasan ekonomi"];
const ALASAN_KELUAR = ["Pelanggaran tata tertib sekolah berat", "Ketidakhadiran melebihi batas ketentuan", "Tidak memenuhi ketentuan akademik"];

function hariIni(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Kerangka pop-up: setiap langkah tampil sebagai pop-up sendiri. */
function Popup({ judul, sub, onClose, lebar = "max-w-md", children }: { judul: string; sub?: string; onClose: () => void; lebar?: string; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/55" onClick={onClose} />
      <div className={`relative bg-white rounded-xl shadow-2xl w-full ${lebar} max-h-[92vh] overflow-y-auto`}>
        <div className="flex items-start justify-between px-6 py-4 border-b border-gray-200">
          <div>
            <h2 className="font-bold text-gray-900">{judul}</h2>
            {sub && <p className="text-[11px] text-gray-500 mt-0.5">{sub}</p>}
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full hover:bg-gray-100 text-gray-400" aria-label="Tutup">
            <i className="fa-solid fa-xmark" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export default function KeluarPindahModal({ siswa, onClose, onSelesai }: { siswa: Siswa[]; onClose: () => void; onSelesai: (idSiswa: string) => void }) {
  const [langkah, setLangkah] = useState<Langkah>("jenis");
  const [jenis, setJenis] = useState<Jenis>("pindah");
  const [setuju, setSetuju] = useState(false);
  const [kata, setKata] = useState("");
  const [terpilih, setTerpilih] = useState<Siswa | null>(null);

  const [tanggal, setTanggal] = useState(hariIni);
  const [tujuan, setTujuan] = useState("");
  const [alamatTujuan, setAlamatTujuan] = useState("");
  const [alasan, setAlasan] = useState("");
  const [nomorSurat, setNomorSurat] = useState("");
  const [proses, setProses] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pindah = jenis === "pindah";

  // Hanya siswa yang masih aktif yang bisa dipindahkan / dikeluarkan
  const hasil = useMemo(() => {
    const k = kata.trim().toLowerCase();
    if (k.length < 2) return [];
    return siswa
      .filter((s) => s.status === "aktif" && `${s.namaLengkap} ${s.nomorInduk} ${s.nisn}`.toLowerCase().includes(k))
      .slice(0, 8);
  }, [siswa, kata]);

  async function simpan() {
    if (!terpilih) return;
    setError(null);
    if (pindah && !tujuan.trim()) return setError("Isi nama sekolah tujuan.");
    if (!alasan.trim()) return setError(pindah ? "Isi alasan pindah." : "Isi alasan pengeluaran.");
    setProses(true);
    try {
      const diubah: Siswa = pindah
        ? {
            ...terpilih,
            status: "pindah",
            pindahSekolahKe: tujuan.trim(),
            alamatSekolahPindah: alamatTujuan.trim(),
            tanggalPindahKeluar: tanggal,
            alasanPindahKeluar: alasan.trim(),
            dariKelasKeluar: terpilih.kelas,
          }
        : {
            ...terpilih,
            status: "dikeluarkan",
            putusSekolahTanggal: tanggal,
            putusSekolahAlasan: alasan.trim(),
            dariKelasKeluar: terpilih.kelas,
          };
      await saveSiswa(diubah);
      try {
        if (nomorSurat.trim()) window.localStorage.setItem(`buku-induk:nomor-surat:${terpilih.id}`, nomorSurat.trim());
      } catch {
        /* nomor surat bisa diisi lagi di halaman surat */
      }
      onSelesai(terpilih.id);
    } catch (e) {
      setError((e as Error).message);
      setProses(false);
    }
  }

  // ---------- 1. Pilih jenis ----------
  if (langkah === "jenis") {
    return (
      <Popup judul="Siswa Keluar / Pindah" sub="Siswa ini mau pindah atau dikeluarkan?" onClose={onClose}>
        <div className="grid grid-cols-1 gap-3">
          <button
            type="button"
            onClick={() => { setJenis("pindah"); setLangkah("setuju"); setSetuju(false); }}
            className="text-left border border-gray-300 hover:border-blue-500 hover:bg-blue-50 rounded-lg p-4 transition"
          >
            <p className="font-bold text-gray-900 flex items-center gap-2">
              <i className="fa-solid fa-right-left text-blue-700" /> Siswa Pindah
            </p>
            <p className="text-xs text-gray-600 mt-1">Pindah ke sekolah lain atas permintaan siswa / orang tua. Dibuatkan surat pindah dan data siswa untuk sekolah tujuan.</p>
          </button>
          <button
            type="button"
            onClick={() => { setJenis("dikeluarkan"); setLangkah("setuju"); setSetuju(false); }}
            className="text-left border border-gray-300 hover:border-rose-500 hover:bg-rose-50 rounded-lg p-4 transition"
          >
            <p className="font-bold text-gray-900 flex items-center gap-2">
              <i className="fa-solid fa-person-walking-arrow-right text-rose-700" /> Siswa Dikeluarkan
            </p>
            <p className="text-xs text-gray-600 mt-1">Dikeluarkan dari sekolah oleh pihak sekolah. Dibuatkan surat pengeluaran dan data siswa untuk diserahkan ke orang tua / wali.</p>
          </button>
        </div>
        <div className="flex justify-end mt-4">
          <button onClick={onClose} className="text-xs font-semibold text-gray-500 px-3 py-2">
            Batal
          </button>
        </div>
      </Popup>
    );
  }

  // ---------- 2. Persetujuan ----------
  if (langkah === "setuju") {
    return (
      <Popup judul={pindah ? "Konfirmasi Siswa Pindah" : "Konfirmasi Siswa Dikeluarkan"} onClose={onClose}>
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-900">
          <p className="font-bold flex items-center gap-2 mb-1">
            <i className="fa-solid fa-triangle-exclamation" /> Perhatian
          </p>
          <p className="text-xs leading-relaxed">
            Status siswa akan berubah dari <b>Aktif</b> menjadi <b>{pindah ? "Pindah" : "Dikeluarkan"}</b>, dan surat resmi akan dibuat. Pastikan keputusan ini sudah melalui prosedur sekolah.
          </p>
        </div>
        <label className="flex items-start gap-3 mt-4 cursor-pointer select-none">
          <input type="checkbox" checked={setuju} onChange={(e) => setSetuju(e.target.checked)} className="mt-0.5 w-4 h-4" />
          <span className="text-sm text-gray-900 font-medium">Tindakan ini telah diketahui oleh Kesiswaan dan Kepala Sekolah, dan sudah disetujui.</span>
        </label>
        <div className="flex justify-between mt-5">
          <button onClick={() => setLangkah("jenis")} className="text-xs font-semibold text-gray-500 px-3 py-2">
            &larr; Kembali
          </button>
          <button
            disabled={!setuju}
            onClick={() => setLangkah("cari")}
            className="bg-[#1e3a8a] hover:bg-blue-900 disabled:opacity-40 text-white text-xs font-semibold px-4 py-2 rounded-md"
          >
            Lanjutkan
          </button>
        </div>
      </Popup>
    );
  }

  // ---------- 3. Cari siswa ----------
  if (langkah === "cari") {
    return (
      <Popup judul="Pilih Siswa" sub="Ketik nama atau NIS siswa yang akan dipindahkan / dikeluarkan" onClose={onClose}>
        <input className={INPUT} value={kata} onChange={(e) => setKata(e.target.value)} placeholder="Nama atau NIS (minimal 2 huruf)..." autoFocus />
        <div className="mt-3 border border-gray-200 rounded-lg divide-y divide-gray-100 max-h-72 overflow-y-auto">
          {kata.trim().length < 2 && <p className="px-4 py-6 text-xs text-gray-400 text-center">Hasil pencarian muncul di sini.</p>}
          {kata.trim().length >= 2 && hasil.length === 0 && <p className="px-4 py-6 text-xs text-gray-400 text-center">Tidak ada siswa aktif yang cocok.</p>}
          {hasil.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => { setTerpilih(s); setLangkah("detail"); setError(null); }}
              className="w-full text-left px-4 py-2.5 hover:bg-blue-50 flex items-center justify-between gap-3"
            >
              <span className="min-w-0">
                <span className="block text-sm font-bold text-gray-900 truncate">{s.namaLengkap}</span>
                <span className="block text-[11px] text-gray-500">
                  NIS {s.nomorInduk || "-"} · NISN {s.nisn || "-"}
                </span>
              </span>
              <span className="text-[10px] font-semibold text-blue-800 bg-blue-50 border border-blue-100 rounded px-2 py-0.5 shrink-0">
                {[s.jurusan, s.kelas].filter(Boolean).join(" · ") || "-"}
              </span>
            </button>
          ))}
        </div>
        <div className="flex justify-between mt-4">
          <button onClick={() => setLangkah("setuju")} className="text-xs font-semibold text-gray-500 px-3 py-2">
            &larr; Kembali
          </button>
        </div>
      </Popup>
    );
  }

  // ---------- 4. Rincian + simpan ----------
  const s = terpilih!;
  const chips = pindah ? ALASAN_PINDAH : ALASAN_KELUAR;
  return (
    <Popup judul={pindah ? "Rincian Kepindahan" : "Rincian Pengeluaran"} sub="Data siswa & surat akan disiapkan otomatis setelah disimpan" onClose={proses ? () => undefined : onClose} lebar="max-w-lg">
      <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 mb-4">
        <p className="text-sm font-bold text-gray-900">{s.namaLengkap}</p>
        <p className="text-[11px] text-gray-600">
          NIS {s.nomorInduk || "-"} · NISN {s.nisn || "-"} · {[s.jurusan, s.kelas].filter(Boolean).join(" · ") || "-"}
        </p>
        <p className="text-[11px] text-gray-500 mt-1">
          Status berubah: <b>Aktif</b> &rarr; <b>{pindah ? "Pindah" : "Dikeluarkan"}</b>
        </p>
      </div>

      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-gray-800 block mb-1">{pindah ? "Tanggal pindah" : "Tanggal dikeluarkan"} *</label>
            <input type="date" className={INPUT} value={tanggal} onChange={(e) => setTanggal(e.target.value)} />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-800 block mb-1">Nomor surat (opsional)</label>
            <input className={INPUT} value={nomorSurat} onChange={(e) => setNomorSurat(e.target.value)} placeholder="bisa diisi nanti" />
          </div>
        </div>

        {pindah && (
          <>
            <div>
              <label className="text-xs font-semibold text-gray-800 block mb-1">Sekolah tujuan *</label>
              <input className={INPUT} value={tujuan} onChange={(e) => setTujuan(e.target.value)} placeholder="mis. SMK Negeri 2 Bogor" />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-800 block mb-1">Alamat sekolah tujuan (opsional)</label>
              <input className={INPUT} value={alamatTujuan} onChange={(e) => setAlamatTujuan(e.target.value)} />
            </div>
          </>
        )}

        <div>
          <label className="text-xs font-semibold text-gray-800 block mb-1">{pindah ? "Alasan pindah" : "Alasan pengeluaran"} *</label>
          <textarea className={INPUT} rows={3} value={alasan} onChange={(e) => setAlasan(e.target.value)} />
          <div className="flex flex-wrap gap-1.5 mt-2">
            {chips.map((c) => (
              <button key={c} type="button" onClick={() => setAlasan(c)} className="text-[11px] text-gray-700 bg-gray-100 hover:bg-gray-200 border border-gray-200 rounded-full px-2.5 py-1">
                {c}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-md p-2 mt-3">{error}</p>}

      <div className="flex justify-between mt-5">
        <button onClick={() => setLangkah("cari")} disabled={proses} className="text-xs font-semibold text-gray-500 px-3 py-2">
          &larr; Ganti siswa
        </button>
        <button
          onClick={simpan}
          disabled={proses}
          className="bg-[#1e3a8a] hover:bg-blue-900 disabled:opacity-60 text-white text-xs font-semibold px-4 py-2 rounded-md flex items-center gap-2"
        >
          {proses && <i className="fa-solid fa-spinner animate-spin" />}
          Simpan &amp; Buat Surat
        </button>
      </div>
    </Popup>
  );
}
