"use client";

import { useEffect, useState } from "react";
import Shell from "@/components/Shell";
import { getPengaturan, simpanPengaturan } from "@/lib/api";
import { PengaturanSekolah, PENGATURAN_DEFAULT } from "@/lib/pengaturan";
import { tahunAjaranSekarang } from "@/lib/tahunAjaran";

export default function SettingsPage() {
  const [p, setP] = useState<PengaturanSekolah>(PENGATURAN_DEFAULT);
  const [loading, setLoading] = useState(true);
  const [menyimpan, setMenyimpan] = useState(false);
  const [pesan, setPesan] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ta = tahunAjaranSekarang();

  useEffect(() => {
    getPengaturan()
      .then(setP)
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const set = <K extends keyof PengaturanSekolah>(key: K, value: PengaturanSekolah[K]) =>
    setP((prev) => ({ ...prev, [key]: value }));

  async function simpan() {
    setMenyimpan(true);
    try {
      await simpanPengaturan(p);
      setPesan("Pengaturan tersimpan.");
    } catch (e) {
      setPesan((e as Error).message);
    }
    setMenyimpan(false);
    setTimeout(() => setPesan(null), 4000);
  }

  return (
    <Shell crumb="Pengaturan" peranDiizinkan={["super_admin", "admin"]} mainClassName="flex-1 overflow-x-hidden overflow-y-auto bg-gray-50 p-6">
      <div className="max-w-3xl mx-auto space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Pengaturan</h1>
          <p className="text-sm text-gray-500 mt-1">
            Template data sekolah yang dipakai untuk kop surat dan lembar cetak Buku Induk.
          </p>
        </div>

        {error && <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg p-3">{error}</div>}

        <Card icon="fa-solid fa-school" title="Profil Sekolah">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Nama Sekolah" value={p.namaSekolah} onChange={(v) => set("namaSekolah", v)} />
            <Field label="NPSN" value={p.npsn} onChange={(v) => set("npsn", v)} />
            <div className="sm:col-span-2">
              <Field label="Alamat Sekolah" value={p.alamat} onChange={(v) => set("alamat", v)} />
            </div>
            <Field label="Kota / Kabupaten" value={p.kotaKabupaten} onChange={(v) => set("kotaKabupaten", v)} />
            <Field label="Kode Pos" value={p.kodePos} onChange={(v) => set("kodePos", v)} />
            <Field label="Telepon" value={p.telepon} onChange={(v) => set("telepon", v)} />
            <Field label="Email" value={p.email} onChange={(v) => set("email", v)} />
            <div className="sm:col-span-2">
              <Field label="Website" value={p.website} onChange={(v) => set("website", v)} />
            </div>
            <Field label="Nama Kepala Sekolah" value={p.kepalaSekolah} onChange={(v) => set("kepalaSekolah", v)} />
            <Field label="NIP Kepala Sekolah" value={p.nipKepsek} onChange={(v) => set("nipKepsek", v)} />
          </div>
          <div className="flex items-center justify-end gap-3 mt-5 pt-4 border-t border-gray-100">
            {pesan && <span className="text-xs text-green-600 font-medium">{pesan}</span>}
            <button
              onClick={simpan}
              disabled={menyimpan || loading}
              className="bg-[#1e3a8a] hover:bg-blue-900 disabled:opacity-60 text-white text-xs font-semibold px-4 py-2 rounded-md flex items-center gap-2"
            >
              <i className={menyimpan ? "fa-solid fa-spinner animate-spin" : "fa-regular fa-floppy-disk"} />
              {menyimpan ? "Menyimpan..." : "Simpan Profil Sekolah"}
            </button>
          </div>
        </Card>

        <Card icon="fa-regular fa-calendar-check" title="Tahun Ajaran Aktif">
          <p className="text-sm text-gray-800 font-semibold" suppressHydrationWarning>
            {ta.labelLengkap}
          </p>
          <p className="text-[11px] text-gray-500 mt-1">
            Dihitung otomatis dari tanggal hari ini: Juli–Desember Semester Ganjil, Januari–Juni Semester Genap.
          </p>
        </Card>

        <div className="flex items-center justify-end gap-3">
          {pesan && <span className="text-xs text-gray-600">{pesan}</span>}
          <button
            onClick={simpan}
            disabled={menyimpan}
            className="flex items-center gap-2 text-xs font-semibold text-white bg-[#1e3a8a] hover:bg-blue-900 disabled:opacity-60 px-5 py-2.5 rounded-md shadow-sm"
          >
            <i className="fa-regular fa-floppy-disk" /> {menyimpan ? "Menyimpan..." : "Simpan Perubahan"}
          </button>
        </div>
      </div>
    </Shell>
  );
}

function Card({ icon, title, children }: { icon: string; title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-6">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-8 h-8 bg-blue-50 rounded flex items-center justify-center text-blue-600">
          <i className={`${icon} text-xs`} />
        </div>
        <h3 className="font-bold text-gray-900 text-base">{title}</h3>
      </div>
      {children}
    </div>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="text-xs font-medium text-gray-600 block mb-1">{label}</label>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full text-sm border border-gray-300 rounded-md px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500"
      />
    </div>
  );
}
