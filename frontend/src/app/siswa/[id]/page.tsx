"use client";

import { useEffect, useState, use as usePromise } from "react";
import Link from "next/link";
import Shell from "@/components/Shell";
import StatusBadge from "@/components/StatusBadge";
import { TextField, SelectField, TextAreaField, SectionCard } from "@/components/FormField";
import { getSiswaById, saveSiswa } from "@/lib/api";
import {
  Siswa,
  hitungKelengkapan,
  isFieldEmpty,
  RiwayatPenyakit,
  Beasiswa,
  KehadiranSemester,
} from "@/types/siswa";
import { cariFieldBerubah, sectionYangBerubah, labelSection } from "@/lib/dirtyTracking";
import { Printer, GraduationCap, Save, Loader2, Plus, Trash2 } from "lucide-react";

const SECTIONS = [
  { id: "sec-a", label: "A. Pribadi" },
  { id: "sec-b", label: "B. Tempat Tinggal" },
  { id: "sec-c", label: "C. Jasmani & Kesehatan" },
  { id: "sec-d", label: "D. Pendidikan Sebelumnya" },
  { id: "sec-e", label: "E. Orang Tua Kandung" },
  { id: "sec-f", label: "F. Wali" },
  { id: "sec-g", label: "G. Intelegensi & Prestasi" },
  { id: "sec-h", label: "H. Kehadiran" },
  { id: "sec-i", label: "I. Meninggalkan Sekolah" },
  { id: "sec-j", label: "J. Lain-lain" },
];

export default function SiswaDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = usePromise(params);
  const [siswa, setSiswa] = useState<Siswa | null>(null);
  const [siswaAsli, setSiswaAsli] = useState<Siswa | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    (async () => {
      const s = await getSiswaById(id);
      if (!s) setNotFound(true);
      setSiswa(s);
      setSiswaAsli(s);
      setLoading(false);
    })();
  }, [id]);

  // Ingatkan user kalau mau menutup/refresh tab padahal masih ada perubahan belum disimpan
  useEffect(() => {
    const adaPerubahan = siswa && siswaAsli && cariFieldBerubah(siswa, siswaAsli).length > 0;
    if (!adaPerubahan) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [siswa, siswaAsli]);

  async function handleSimpan() {
    if (!siswa) return;
    setSaving(true);
    const updated = await saveSiswa(siswa);
    setSiswa(updated);
    setSiswaAsli(updated);
    setSaving(false);
  }

  function batalkanPerubahan() {
    setSiswa(siswaAsli);
  }

  function set<K extends keyof Siswa>(key: K, value: Siswa[K]) {
    setSiswa((prev) => (prev ? { ...prev, [key]: value } : prev));
  }

  function setOrangTua(who: "ayah" | "ibu" | "wali", key: string, value: string) {
    setSiswa((prev) => (prev ? { ...prev, [who]: { ...prev[who], [key]: value } } : prev));
  }

  if (loading) {
    return (
      <Shell crumb="Data Siswa">
        <div className="p-6 text-sm text-gray-400">Memuat data siswa...</div>
      </Shell>
    );
  }

  if (notFound || !siswa) {
    return (
      <Shell crumb="Data Siswa">
        <div className="p-6 text-sm text-gray-500">
          Siswa tidak ditemukan.{" "}
          <Link href="/siswa" className="text-blue-700 font-semibold hover:underline">
            Kembali ke daftar siswa
          </Link>
        </div>
      </Shell>
    );
  }

  const k = hitungKelengkapan(siswa);
  const kosong = (path: string) => isFieldEmpty(siswa, path);
  const fieldBerubah = siswaAsli ? cariFieldBerubah(siswa, siswaAsli) : [];
  const sectionDirty = sectionYangBerubah(fieldBerubah);
  const dirty = fieldBerubah.length > 0;

  return (
    <Shell
      bacaSaja
      crumb={siswa.namaLengkap || "Detail Siswa"}
      konfirmasiKeluar={() => !dirty || window.confirm("Ada perubahan yang belum disimpan. Yakin ingin keluar tanpa menyimpan?")}
    >
      <div className="p-6 max-w-6xl pb-24">
        <div className="flex items-start justify-between mb-6">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-bold text-gray-900">{siswa.namaLengkap || "(Nama belum diisi)"}</h1>
              <StatusBadge status={siswa.status} />
              {dirty && (
                <span className="text-[10px] font-bold text-amber-700 bg-amber-100 border border-amber-200 px-2 py-0.5 rounded-full uppercase tracking-wide">
                  Belum disimpan
                </span>
              )}
            </div>
            <p className="text-sm text-gray-500 mt-1">
              NISN {siswa.nisn || "-"} &middot; Kelas {siswa.kelas || "-"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={`/siswa/${siswa.id}/nilai`}
              className="flex items-center gap-2 text-xs font-semibold text-gray-600 border border-gray-300 px-3 py-2 rounded-md hover:bg-gray-50"
            >
              <GraduationCap size={14} /> Nilai
            </Link>
            <Link
              href={`/siswa/${siswa.id}/cetak`}
              className="flex items-center gap-2 text-xs font-semibold text-gray-600 border border-gray-300 px-3 py-2 rounded-md hover:bg-gray-50"
            >
              <Printer size={14} /> Cetak
            </Link>
            <button
              onClick={handleSimpan}
              disabled={saving || !dirty}
              className="flex items-center gap-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 px-4 py-2 rounded-md disabled:opacity-60"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              Simpan
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[200px_1fr] gap-6">
          {/* Nav kelengkapan */}
          <div className="no-print space-y-4">
            <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-4 sticky top-6">
              <p className="text-[11px] font-bold text-gray-500 uppercase mb-2">Kelengkapan Data</p>
              <div className="w-full bg-gray-100 rounded-full h-2 mb-1">
                <div
                  className={`h-2 rounded-full ${k.persen === 100 ? "bg-green-500" : k.persen < 50 ? "bg-red-500" : "bg-amber-500"}`}
                  style={{ width: `${k.persen}%` }}
                />
              </div>
              <p className="text-xs font-bold text-gray-700 mb-4">{k.persen}% ({k.terisi}/{k.total})</p>

              <nav className="space-y-1">
                {SECTIONS.map((s) => (
                  <a
                    key={s.id}
                    href={`#${s.id}`}
                    className="block text-[11px] text-gray-600 hover:text-blue-700 py-1"
                  >
                    {s.label}
                  </a>
                ))}
              </nav>
            </div>
          </div>

          {/* Form sections */}
          <div className="space-y-5">
            <SectionCard id="sec-a" disorot={sectionDirty.has("sec-a")} title="A. Keterangan Pribadi Siswa">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <TextField label="Nama Lengkap" value={siswa.namaLengkap} onChange={(v) => set("namaLengkap", v)} kosong={kosong("namaLengkap")} />
                <TextField label="Nama Panggilan" value={siswa.namaPanggilan} onChange={(v) => set("namaPanggilan", v)} />
                <SelectField label="Jenis Kelamin" value={siswa.jenisKelamin} onChange={(v) => set("jenisKelamin", v as Siswa["jenisKelamin"])} options={["Laki-laki", "Perempuan"]} kosong={kosong("jenisKelamin")} />
                <TextField label="Tempat Lahir" value={siswa.tempatLahir} onChange={(v) => set("tempatLahir", v)} kosong={kosong("tempatLahir")} />
                <TextField label="Tanggal Lahir" type="date" value={siswa.tanggalLahir} onChange={(v) => set("tanggalLahir", v)} kosong={kosong("tanggalLahir")} />
                <TextField label="Agama" value={siswa.agama} onChange={(v) => set("agama", v)} kosong={kosong("agama")} />
                <TextField label="Kewarganegaraan" value={siswa.kewarganegaraan} onChange={(v) => set("kewarganegaraan", v)} kosong={kosong("kewarganegaraan")} />
                <TextField label="Anak Ke" value={siswa.anakKe} onChange={(v) => set("anakKe", v)} kosong={kosong("anakKe")} />
                <TextField label="Jumlah Saudara Kandung" value={siswa.jumlahSaudaraKandung} onChange={(v) => set("jumlahSaudaraKandung", v)} />
                <TextField label="Jumlah Saudara Tiri" value={siswa.jumlahSaudaraTiri} onChange={(v) => set("jumlahSaudaraTiri", v)} />
                <TextField label="Jumlah Saudara Angkat" value={siswa.jumlahSaudaraAngkat} onChange={(v) => set("jumlahSaudaraAngkat", v)} />
                <TextField label="Anak Yatim/Piatu/Yatim Piatu" value={siswa.statusYatimPiatu} onChange={(v) => set("statusYatimPiatu", v)} />
                <TextField label="Bahasa Sehari-hari di Rumah" value={siswa.bahasaSehariHari} onChange={(v) => set("bahasaSehariHari", v)} />
                <TextField label="NISN" value={siswa.nisn} onChange={(v) => set("nisn", v)} kosong={kosong("nisn")} />
                <TextField label="Nomor Induk" value={siswa.nomorInduk} onChange={(v) => set("nomorInduk", v)} />
                <TextField label="Kelas" value={siswa.kelas} onChange={(v) => set("kelas", v)} kosong={kosong("kelas")} />
                <TextField label="Jurusan" value={siswa.jurusan} onChange={(v) => set("jurusan", v)} kosong={kosong("jurusan")} />
                <TextField
                  label="Tahun Masuk"
                  type="number"
                  placeholder="mis. 2026"
                  value={siswa.tahunMasuk ? String(siswa.tahunMasuk) : ""}
                  onChange={(v) => set("tahunMasuk", v ? Number(v) : null)}
                />
              </div>
            </SectionCard>

            <SectionCard id="sec-b" disorot={sectionDirty.has("sec-b")} title="B. Keterangan Tempat Tinggal Siswa">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <TextAreaField label="Alamat Peserta Didik" value={siswa.alamat} onChange={(v) => set("alamat", v)} kosong={kosong("alamat")} />
                </div>
                <TextField label="No. Telepon" value={siswa.noTelepon} onChange={(v) => set("noTelepon", v)} />
                <TextField label="Selama Bersekolah Tinggal Dengan" value={siswa.tinggalDengan} onChange={(v) => set("tinggalDengan", v)} kosong={kosong("tinggalDengan")} />
                <TextField label="Jarak dari Tempat Tinggal ke Sekolah" value={siswa.jarakKeSekolah} onChange={(v) => set("jarakKeSekolah", v)} />
                <TextField label="Ke Sekolah dengan Kendaraan / Jalan Kaki" value={siswa.transportasi} onChange={(v) => set("transportasi", v)} />
              </div>
            </SectionCard>

            <SectionCard id="sec-c" disorot={sectionDirty.has("sec-c")} title="C. Keterangan Jasmani dan Kesehatan Siswa">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
                <TextField label="Berat Badan Saat Diterima (kg)" value={siswa.beratBadanMasuk} onChange={(v) => set("beratBadanMasuk", v)} />
                <TextField label="Berat Badan Saat Meninggalkan Sekolah (kg)" value={siswa.beratBadanKeluar} onChange={(v) => set("beratBadanKeluar", v)} />
                <TextField label="Tinggi Badan Saat Diterima (cm)" value={siswa.tinggiBadanMasuk} onChange={(v) => set("tinggiBadanMasuk", v)} />
                <TextField label="Tinggi Badan Saat Meninggalkan Sekolah (cm)" value={siswa.tinggiBadanKeluar} onChange={(v) => set("tinggiBadanKeluar", v)} />
                <TextField label="Golongan Darah" value={siswa.golonganDarah} onChange={(v) => set("golonganDarah", v)} kosong={kosong("golonganDarah")} />
                <TextField label="Kelainan Jasmani / Lainnya" value={siswa.kelainanJasmani} onChange={(v) => set("kelainanJasmani", v)} />
              </div>

              <RiwayatPenyakitEditor
                items={siswa.riwayatPenyakit}
                onChange={(items) => set("riwayatPenyakit", items)}
              />
            </SectionCard>

            <SectionCard id="sec-d" disorot={sectionDirty.has("sec-d")} title="D. Keterangan Pendidikan Sebelumnya">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <TextField label="Diterima Sebagai Siswa Baru Tanggal" type="date" value={siswa.tanggalDiterimaBaru} onChange={(v) => set("tanggalDiterimaBaru", v)} />
                <TextField label="Asal SMP/MTs" value={siswa.asalSmp} onChange={(v) => set("asalSmp", v)} kosong={kosong("asalSmp")} />
                <TextField label="Tanggal dan No. Ijazah" value={siswa.tanggalNoIjazahSmp} onChange={(v) => set("tanggalNoIjazahSmp", v)} kosong={kosong("tanggalNoIjazahSmp")} />
                <TextField label="Tahun & No. SKHUN" value={siswa.tahunNoSkhun} onChange={(v) => set("tahunNoSkhun", v)} />
              </div>

              <label className="flex items-center gap-2 mt-4 mb-3 text-xs font-medium text-gray-600">
                <input
                  type="checkbox"
                  checked={siswa.diterimaSebagaiPindahan}
                  onChange={(e) => set("diterimaSebagaiPindahan", e.target.checked)}
                />
                Diterima sebagai siswa pindahan
              </label>

              {siswa.diterimaSebagaiPindahan && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-gray-100 pt-4">
                  <TextField label="Diterima Pindahan Tanggal" type="date" value={siswa.tanggalDiterimaPindahan} onChange={(v) => set("tanggalDiterimaPindahan", v)} />
                  <TextField label="Di Kelas" value={siswa.diKelasPindahan} onChange={(v) => set("diKelasPindahan", v)} />
                  <TextField label="Dari SMA/MA/SMK" value={siswa.dariSekolahPindahan} onChange={(v) => set("dariSekolahPindahan", v)} />
                  <TextField label="Asal SMP/MTs" value={siswa.asalSmpPindahan} onChange={(v) => set("asalSmpPindahan", v)} />
                  <TextField label="Tanggal dan No. Ijazah SMP/MTs" value={siswa.tanggalNoIjazahSmpPindahan} onChange={(v) => set("tanggalNoIjazahSmpPindahan", v)} />
                  <TextField label="Tahun & No. SKHUN" value={siswa.tahunNoSkhunPindahan} onChange={(v) => set("tahunNoSkhunPindahan", v)} />
                  <div className="sm:col-span-2">
                    <TextAreaField label="Alasan Pindah ke Sekolah Ini" value={siswa.alasanPindahMasuk} onChange={(v) => set("alasanPindahMasuk", v)} />
                  </div>
                </div>
              )}
            </SectionCard>

            <SectionCard id="sec-e" disorot={sectionDirty.has("sec-e")} title="E. Keterangan Tentang Orang Tua Kandung">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <OrangTuaFields title="Ayah" data={siswa.ayah} onChange={(k2, v) => setOrangTua("ayah", k2, v)} kosongNama={kosong("ayah.nama")} kosongKerja={kosong("ayah.pekerjaan")} />
                <OrangTuaFields title="Ibu" data={siswa.ibu} onChange={(k2, v) => setOrangTua("ibu", k2, v)} kosongNama={kosong("ibu.nama")} kosongKerja={kosong("ibu.pekerjaan")} />
              </div>
            </SectionCard>

            <SectionCard id="sec-f" disorot={sectionDirty.has("sec-f")} title="F. Keterangan Tentang Wali" description="Diisi bila peserta didik tinggal bersama wali, bukan orang tua kandung.">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <OrangTuaFields title="Wali" data={siswa.wali} onChange={(k2, v) => setOrangTua("wali", k2, v)} />
                <TextField label="Hubungan dengan Peserta Didik" value={siswa.wali.hubungan} onChange={(v) => setOrangTua("wali", "hubungan", v)} />
              </div>
            </SectionCard>

            <SectionCard id="sec-g" disorot={sectionDirty.has("sec-g")} title="G. Keterangan Intelegensi, Kepribadian, dan Prestasi Siswa">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
                <TextField label="Intelegensi (IQ)" value={siswa.iq} onChange={(v) => set("iq", v)} />
                <TextField label="Berdasarkan Tes Pada Tanggal" type="date" value={siswa.tanggalTesIq} onChange={(v) => set("tanggalTesIq", v)} />
              </div>

              <p className="text-xs font-semibold text-gray-600 mb-2">Kepribadian</p>
              <div className="border border-gray-200 rounded-md overflow-hidden mb-5">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50 text-gray-500">
                    <tr>
                      <th className="p-2 text-left font-medium">Aspek</th>
                      <th className="p-2 text-left font-medium w-40">Penilaian</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {siswa.kepribadian.map((item, i) => (
                      <tr key={item.aspek}>
                        <td className="p-2">{item.aspek}</td>
                        <td className="p-2">
                          <select
                            value={item.nilai}
                            onChange={(e) => {
                              const next = [...siswa.kepribadian];
                              next[i] = { ...next[i], nilai: e.target.value as typeof item.nilai };
                              set("kepribadian", next);
                            }}
                            className="w-full text-xs border border-gray-300 rounded px-2 py-1 bg-white"
                          >
                            <option value="">—</option>
                            <option value="Baik">Baik</option>
                            <option value="Cukup">Cukup</option>
                            <option value="Kurang">Kurang</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p className="text-xs font-semibold text-gray-600 mb-2">Prestasi yang Pernah Dicapai</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
                <TextField label="Kesenian" value={siswa.prestasiKesenian} onChange={(v) => set("prestasiKesenian", v)} />
                <TextField label="Olahraga" value={siswa.prestasiOlahraga} onChange={(v) => set("prestasiOlahraga", v)} />
                <TextField label="Kemasyarakatan / Organisasi" value={siswa.prestasiKemasyarakatan} onChange={(v) => set("prestasiKemasyarakatan", v)} />
                <TextField label="Pramuka" value={siswa.prestasiPramuka} onChange={(v) => set("prestasiPramuka", v)} />
                <TextField label="Karya Tulis" value={siswa.prestasiKaryaTulis} onChange={(v) => set("prestasiKaryaTulis", v)} />
                <TextField label="Lainnya" value={siswa.prestasiLainnya} onChange={(v) => set("prestasiLainnya", v)} />
              </div>

              <BeasiswaEditor items={siswa.beasiswa} onChange={(items) => set("beasiswa", items)} />
            </SectionCard>

            <SectionCard id="sec-h" disorot={sectionDirty.has("sec-h")} title="H. Keterangan Kehadiran">
              <KehadiranEditor items={siswa.kehadiran} onChange={(items) => set("kehadiran", items)} />
            </SectionCard>

            <SectionCard id="sec-i" disorot={sectionDirty.has("sec-i")} title="I. Meninggalkan Sekolah">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <TextField label="Tamat Belajar - Tanggal" type="date" value={siswa.tamatTanggal} onChange={(v) => set("tamatTanggal", v)} />
                <TextField label="No. Ijazah" value={siswa.tamatNoIjazah} onChange={(v) => set("tamatNoIjazah", v)} />
                <TextField label="Melanjutkan Sekolah Ke" value={siswa.melanjutkanKe} onChange={(v) => set("melanjutkanKe", v)} />
                <TextField label="Alamat" value={siswa.alamatLanjut} onChange={(v) => set("alamatLanjut", v)} />
                <TextField label="Pindah Sekolah Ke" value={siswa.pindahSekolahKe} onChange={(v) => set("pindahSekolahKe", v)} />
                <TextField label="Tanggal Pindah" type="date" value={siswa.tanggalPindahKeluar} onChange={(v) => set("tanggalPindahKeluar", v)} />
                <TextField label="Dari Kelas" value={siswa.dariKelasKeluar} onChange={(v) => set("dariKelasKeluar", v)} />
                <TextField label="Alamat Sekolah" value={siswa.alamatSekolahPindah} onChange={(v) => set("alamatSekolahPindah", v)} />
                <div className="sm:col-span-2">
                  <TextAreaField label="Alasan Pindah" value={siswa.alasanPindahKeluar} onChange={(v) => set("alasanPindahKeluar", v)} />
                </div>
                <TextField label="Putus Sekolah - Tanggal" type="date" value={siswa.putusSekolahTanggal} onChange={(v) => set("putusSekolahTanggal", v)} />
                <TextField label="Alasan Putus Sekolah" value={siswa.putusSekolahAlasan} onChange={(v) => set("putusSekolahAlasan", v)} />
              </div>
            </SectionCard>

            <SectionCard id="sec-j" disorot={sectionDirty.has("sec-j")} title="J. Lain-lain">
              <TextAreaField label="Catatan Penting Selama Siswa Belajar di Sekolah Ini" value={siswa.catatanPenting} onChange={(v) => set("catatanPenting", v)} />
            </SectionCard>

            <div className="h-6" />
          </div>
        </div>
      </div>

      {dirty && (
        <div className="no-print fixed bottom-0 left-0 lg:left-64 right-0 bg-white border-t border-amber-200 shadow-[0_-4px_12px_rgba(0,0,0,0.08)] p-4 flex flex-wrap items-center justify-between gap-3 z-30">
          <div className="flex items-center gap-3">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse" />
            <div>
              <p className="text-sm font-bold text-gray-800">Ada perubahan yang belum disimpan</p>
              <p className="text-[11px] text-gray-500">
                Bagian yang berubah: <span className="font-semibold text-blue-700">{labelSection(sectionDirty).join(", ")}</span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={batalkanPerubahan} className="text-xs font-semibold text-gray-500 hover:text-gray-700 px-3 py-2">
              Buang Perubahan
            </button>
            <button
              onClick={handleSimpan}
              disabled={saving}
              className="flex items-center gap-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 px-5 py-2.5 rounded-md disabled:opacity-60"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              Simpan Sekarang
            </button>
          </div>
        </div>
      )}
    </Shell>
  );
}

function OrangTuaFields({
  title,
  data,
  onChange,
  kosongNama,
  kosongKerja,
}: {
  title: string;
  data: { nama: string; tempatLahir: string; tanggalLahir: string; kewarganegaraan: string; pendidikanTertinggi: string; pekerjaan: string; penghasilan: string; alamat: string };
  onChange: (key: string, value: string) => void;
  kosongNama?: boolean;
  kosongKerja?: boolean;
}) {
  return (
    <div className="space-y-3">
      <p className="text-xs font-bold text-gray-700">{title}</p>
      <TextField label="Nama" value={data.nama} onChange={(v) => onChange("nama", v)} kosong={kosongNama} />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Tempat Lahir" value={data.tempatLahir} onChange={(v) => onChange("tempatLahir", v)} />
        <TextField label="Tanggal Lahir" type="date" value={data.tanggalLahir} onChange={(v) => onChange("tanggalLahir", v)} />
      </div>
      <TextField label="Kewarganegaraan" value={data.kewarganegaraan} onChange={(v) => onChange("kewarganegaraan", v)} />
      <TextField label="Pendidikan Tertinggi" value={data.pendidikanTertinggi} onChange={(v) => onChange("pendidikanTertinggi", v)} />
      <TextField label="Pekerjaan" value={data.pekerjaan} onChange={(v) => onChange("pekerjaan", v)} kosong={kosongKerja} />
      <TextField label="Penghasilan/Bulan/Tahun" value={data.penghasilan} onChange={(v) => onChange("penghasilan", v)} />
      <TextAreaField label="Alamat" value={data.alamat} onChange={(v) => onChange("alamat", v)} />
    </div>
  );
}

function RiwayatPenyakitEditor({ items, onChange }: { items: RiwayatPenyakit[]; onChange: (items: RiwayatPenyakit[]) => void }) {
  function tambah() {
    onChange([...items, { id: crypto.randomUUID(), jenisPenyakit: "", kelas: "", tahun: "", lamaSakit: "", keterangan: "" }]);
  }
  function ubah(id: string, key: keyof RiwayatPenyakit, value: string) {
    onChange(items.map((it) => (it.id === id ? { ...it, [key]: value } : it)));
  }
  function hapus(id: string) {
    onChange(items.filter((it) => it.id !== id));
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs font-semibold text-gray-600">Riwayat Penyakit Berat</p>
        <button onClick={tambah} className="text-[11px] font-semibold text-blue-700 flex items-center gap-1 hover:underline">
          <Plus size={12} /> Tambah baris
        </button>
      </div>
      {items.length === 0 && <p className="text-xs text-gray-400 mb-2">Belum ada riwayat penyakit tercatat.</p>}
      <div className="space-y-2">
        {items.map((it) => (
          <div key={it.id} className="grid grid-cols-12 gap-2 items-center">
            <input placeholder="Jenis penyakit" value={it.jenisPenyakit} onChange={(e) => ubah(it.id, "jenisPenyakit", e.target.value)} className="col-span-3 text-xs border border-gray-300 rounded px-2 py-1.5" />
            <input placeholder="Kelas" value={it.kelas} onChange={(e) => ubah(it.id, "kelas", e.target.value)} className="col-span-1 text-xs border border-gray-300 rounded px-2 py-1.5" />
            <input placeholder="Tahun" value={it.tahun} onChange={(e) => ubah(it.id, "tahun", e.target.value)} className="col-span-2 text-xs border border-gray-300 rounded px-2 py-1.5" />
            <input placeholder="Lama sakit" value={it.lamaSakit} onChange={(e) => ubah(it.id, "lamaSakit", e.target.value)} className="col-span-2 text-xs border border-gray-300 rounded px-2 py-1.5" />
            <input placeholder="Keterangan" value={it.keterangan} onChange={(e) => ubah(it.id, "keterangan", e.target.value)} className="col-span-3 text-xs border border-gray-300 rounded px-2 py-1.5" />
            <button onClick={() => hapus(it.id)} className="col-span-1 text-red-400 hover:text-red-600 flex justify-center">
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function BeasiswaEditor({ items, onChange }: { items: Beasiswa[]; onChange: (items: Beasiswa[]) => void }) {
  function tambah() {
    onChange([...items, { id: crypto.randomUUID(), tahun: "", dari: "" }]);
  }
  function ubah(id: string, key: keyof Beasiswa, value: string) {
    onChange(items.map((it) => (it.id === id ? { ...it, [key]: value } : it)));
  }
  function hapus(id: string) {
    onChange(items.filter((it) => it.id !== id));
  }
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs font-semibold text-gray-600">Penerimaan Beasiswa</p>
        <button onClick={tambah} className="text-[11px] font-semibold text-blue-700 flex items-center gap-1 hover:underline">
          <Plus size={12} /> Tambah
        </button>
      </div>
      {items.length === 0 && <p className="text-xs text-gray-400">Belum pernah menerima beasiswa.</p>}
      <div className="space-y-2">
        {items.map((it) => (
          <div key={it.id} className="grid grid-cols-12 gap-2">
            <input placeholder="Tahun" value={it.tahun} onChange={(e) => ubah(it.id, "tahun", e.target.value)} className="col-span-3 text-xs border border-gray-300 rounded px-2 py-1.5" />
            <input placeholder="Dari" value={it.dari} onChange={(e) => ubah(it.id, "dari", e.target.value)} className="col-span-8 text-xs border border-gray-300 rounded px-2 py-1.5" />
            <button onClick={() => hapus(it.id)} className="col-span-1 text-red-400 hover:text-red-600 flex justify-center">
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function KehadiranEditor({ items, onChange }: { items: KehadiranSemester[]; onChange: (items: KehadiranSemester[]) => void }) {
  function tambah() {
    onChange([
      ...items,
      { id: crypto.randomUUID(), kelas: "", semester: 1, hadirJumlah: "", hadirPersen: "", sakit: "", izin: "", alpa: "", jumlahTidakHadir: "", persenTidakHadir: "", hariEfektif: "" },
    ]);
  }
  function ubah(id: string, key: keyof KehadiranSemester, value: string) {
    onChange(items.map((it) => (it.id === id ? { ...it, [key]: value } : it)));
  }
  function hapus(id: string) {
    onChange(items.filter((it) => it.id !== id));
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs font-semibold text-gray-600">Jumlah Hari Kehadiran Tiap Semester</p>
        <button onClick={tambah} className="text-[11px] font-semibold text-blue-700 flex items-center gap-1 hover:underline">
          <Plus size={12} /> Tambah baris
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs min-w-[720px]">
          <thead className="bg-gray-50 text-gray-500">
            <tr>
              <th className="p-2 text-left font-medium">Kelas</th>
              <th className="p-2 text-left font-medium">Semester</th>
              <th className="p-2 text-left font-medium">Hadir (Jml)</th>
              <th className="p-2 text-left font-medium">Hadir (%)</th>
              <th className="p-2 text-left font-medium">Sakit</th>
              <th className="p-2 text-left font-medium">Izin</th>
              <th className="p-2 text-left font-medium">Alpa</th>
              <th className="p-2 text-left font-medium">Hari Efektif</th>
              <th></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {items.map((it) => (
              <tr key={it.id}>
                <td className="p-1"><input value={it.kelas} onChange={(e) => ubah(it.id, "kelas", e.target.value)} className="w-20 border border-gray-300 rounded px-2 py-1" /></td>
                <td className="p-1">
                  <select value={it.semester} onChange={(e) => ubah(it.id, "semester", e.target.value)} className="border border-gray-300 rounded px-2 py-1 bg-white">
                    <option value={1}>1</option>
                    <option value={2}>2</option>
                  </select>
                </td>
                <td className="p-1"><input value={it.hadirJumlah} onChange={(e) => ubah(it.id, "hadirJumlah", e.target.value)} className="w-16 border border-gray-300 rounded px-2 py-1" /></td>
                <td className="p-1"><input value={it.hadirPersen} onChange={(e) => ubah(it.id, "hadirPersen", e.target.value)} className="w-16 border border-gray-300 rounded px-2 py-1" /></td>
                <td className="p-1"><input value={it.sakit} onChange={(e) => ubah(it.id, "sakit", e.target.value)} className="w-14 border border-gray-300 rounded px-2 py-1" /></td>
                <td className="p-1"><input value={it.izin} onChange={(e) => ubah(it.id, "izin", e.target.value)} className="w-14 border border-gray-300 rounded px-2 py-1" /></td>
                <td className="p-1"><input value={it.alpa} onChange={(e) => ubah(it.id, "alpa", e.target.value)} className="w-14 border border-gray-300 rounded px-2 py-1" /></td>
                <td className="p-1"><input value={it.hariEfektif} onChange={(e) => ubah(it.id, "hariEfektif", e.target.value)} className="w-16 border border-gray-300 rounded px-2 py-1" /></td>
                <td className="p-1">
                  <button onClick={() => hapus(it.id)} className="text-red-400 hover:text-red-600">
                    <Trash2 size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
