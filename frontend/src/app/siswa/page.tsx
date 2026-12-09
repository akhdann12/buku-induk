"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import TambahSiswaModal from "@/components/TambahSiswaModal";
import KeluarPindahModal from "@/components/KeluarPindahModal";
import Shell from "@/components/Shell";
import ImportSiswaModal from "@/components/ImportSiswaModal";
import ImportNilaiModal from "@/components/ImportNilaiModal";
import ExportSiswaModal from "@/components/ExportSiswaModal";
import ExportNilaiModal from "@/components/ExportNilaiModal";
import { getSiswaList, listKelasTersedia, listTahunMasuk } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Siswa, hitungKelengkapan } from "@/types/siswa";
import { labelAngkatan, duaDigit, tahunMasukUntukTab } from "@/lib/tahunAjaran";
import { angkatanAktif } from "@/lib/angkatan";
import { semesterNilaiKosong, ringkasSemester } from "@/lib/nilaiStatus";

// "semua" | "lulus" | atau tahun masuk 4 digit dalam bentuk string, mis. "2026"
type TabUtama = string;

function hitungUmur(tanggalLahir: string): string {
  if (!tanggalLahir) return "-";
  const lahir = new Date(tanggalLahir);
  if (isNaN(lahir.getTime())) return "-";
  const umur = Math.floor((Date.now() - lahir.getTime()) / (365.25 * 24 * 3600 * 1000));
  return `${umur} Thn`;
}

const STATUS_STYLE: Record<Siswa["status"], string> = {
  aktif: "bg-green-100 text-green-700 border-green-200",
  lulus: "bg-blue-100 text-blue-700 border-blue-200",
  pindah: "bg-purple-100 text-purple-700 border-purple-200",
  putus_sekolah: "bg-red-100 text-red-700 border-red-200",
  dikeluarkan: "bg-rose-100 text-rose-800 border-rose-300",
};
const STATUS_LABEL: Record<Siswa["status"], string> = {
  aktif: "Aktif",
  lulus: "Lulus",
  pindah: "Pindah",
  putus_sekolah: "Putus Sekolah",
  dikeluarkan: "Dikeluarkan",
};
const STATUS_KELUAR: Siswa["status"][] = ["pindah", "dikeluarkan", "putus_sekolah"];

export default function SiswaListPageRoute() {
  return (
    <Suspense fallback={null}>
      <SiswaListPage />
    </Suspense>
  );
}

function SiswaListPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { bisaUbah } = useAuth();
  const [modalTambahOpen, setModalTambahOpen] = useState(false);
  const [modalKeluarOpen, setModalKeluarOpen] = useState(false);
  const [tahunDb, setTahunDb] = useState<number[] | null>(null);
  const [siswa, setSiswa] = useState<Siswa[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<TabUtama>("semua");
  const [jurusanFilter, setJurusanFilter] = useState<string>("semua");
  const [q, setQ] = useState(() => searchParams.get("q") ?? "");
  const [tahunLulusanFilter, setTahunLulusanFilter] = useState<string>("semua");
  const [kelasOptions, setKelasOptions] = useState<string[]>([]);
  const [modalImportOpen, setModalImportOpen] = useState(() => searchParams.get("buka") === "import");
  const [modalKey, setModalKey] = useState(0);
  const [modalNilaiOpen, setModalNilaiOpen] = useState(() => searchParams.get("buka") === "nilai");
  const [modalNilaiKey, setModalNilaiKey] = useState(0);
  const [modalExportOpen, setModalExportOpen] = useState(false);
  const [modalExportNilaiOpen, setModalExportNilaiOpen] = useState(false);

  const [error, setError] = useState<string | null>(null);

  async function muatUlang() {
    try {
      setSiswa(await getSiswaList());
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
    setLoading(false);
  }

  useEffect(() => {
    (async () => {
      await muatUlang();
    })();
    listKelasTersedia().then(setKelasOptions);
    // Tab tahun masuk mengikuti isi database (tahun ajaran yang terdaftar), bukan angka tetap.
    listTahunMasuk().then((l) => setTahunDb(l.map((t) => t.tahunMulai))).catch(() => setTahunDb([]));
  }, []);

  // Tombol "Impor Siswa" di header memanggil jendela ini lewat event (karena halamannya sama, URL tidak berubah)
  useEffect(() => {
    function buka(e: Event) {
      if ((e as CustomEvent).detail === "import") {
        setModalKey((k) => k + 1);
        setModalImportOpen(true);
      }
    }
    window.addEventListener("buka-modal-siswa", buka);
    return () => window.removeEventListener("buka-modal-siswa", buka);
  }, []);

  // Pencarian dari kotak cari di header (?q=...)
  const qDariUrl = searchParams.get("q");
  useEffect(() => {
    if (qDariUrl !== null) {
      const t = setTimeout(() => setQ(qDariUrl), 0);
      return () => clearTimeout(t);
    }
  }, [qDariUrl]);

  // Hanya 3 angkatan terbaru dari database. Angkatan yang lebih lama otomatis masuk tab Lulusan.
  const tahunTab = useMemo(
    () => (tahunDb && tahunDb.length > 0 ? angkatanAktif(tahunDb) : tahunMasukUntukTab()),
    [tahunDb]
  );
  const lulusan = useMemo(() => siswa.filter((s) => s.status === "lulus"), [siswa]);
  // Tab "Semua" dan tab angkatan hanya berisi siswa yang masih aktif; yang pindah / dikeluarkan ada di tab sendiri
  const bukanLulusan = useMemo(() => siswa.filter((s) => s.status === "aktif"), [siswa]);
  const keluar = useMemo(() => siswa.filter((s) => STATUS_KELUAR.includes(s.status)), [siswa]);

  // Jumlah siswa (belum lulus) per tahun masuk, untuk badge di tab
  const jumlahPerTahun = useMemo(() => {
    const map: Record<string, number> = {};
    tahunTab.forEach((t) => (map[String(t)] = bukanLulusan.filter((s) => s.tahunMasuk === t).length));
    return map;
  }, [bukanLulusan, tahunTab]);

  const tabTahunAktif = tab !== "semua" && tab !== "lulus" && tab !== "keluar";

  // Jurusan yang tersedia di tab tahun masuk yang sedang dibuka
  const jurusanUntukTab = useMemo(() => {
    if (!tabTahunAktif) return [];
    const set = new Set<string>();
    bukanLulusan.filter((s) => String(s.tahunMasuk) === tab && s.jurusan).forEach((s) => set.add(s.jurusan));
    return Array.from(set).sort();
  }, [bukanLulusan, tab, tabTahunAktif]);

  // Tahun masuk yang ada di antara para lulusan (untuk dropdown filter tab Lulusan)
  const tahunLulusanTersedia = useMemo(() => {
    const set = new Set<number>();
    lulusan.forEach((s) => s.tahunMasuk && set.add(s.tahunMasuk));
    return Array.from(set).sort((a, b) => b - a);
  }, [lulusan]);

  const filtered = useMemo(() => {
    return siswa
      .filter((s) => {
        if (tab === "semua") return s.status === "aktif";
        if (tab === "keluar") return STATUS_KELUAR.includes(s.status);
        if (tab === "lulus") {
          if (s.status !== "lulus") return false;
          return tahunLulusanFilter === "semua" || String(s.tahunMasuk) === tahunLulusanFilter;
        }
        if (s.status !== "aktif" || String(s.tahunMasuk) !== tab) return false;
        return jurusanFilter === "semua" || s.jurusan === jurusanFilter;
      })
      .filter((s) => (q ? (s.namaLengkap + s.nisn + s.nomorInduk).toLowerCase().includes(q.toLowerCase()) : true))
      .sort((a, b) => (b.tahunMasuk ?? 0) - (a.tahunMasuk ?? 0) || a.jurusan.localeCompare(b.jurusan) || a.namaLengkap.localeCompare(b.namaLengkap));
  }, [siswa, tab, jurusanFilter, tahunLulusanFilter, q]);

  const siswaAktif = useMemo(() => siswa.filter((s) => s.status === "aktif"), [siswa]);
  const rataKelengkapan =
    siswaAktif.length === 0
      ? 0
      : Math.round(siswaAktif.reduce((sum, s) => sum + hitungKelengkapan(s).persen, 0) / siswaAktif.length);
  const jumlahJurusan = useMemo(() => new Set(siswaAktif.filter((s) => s.jurusan).map((s) => s.jurusan)).size, [siswaAktif]);
  const maksPerTahun = Math.max(1, ...tahunTab.map((t) => jumlahPerTahun[String(t)] ?? 0));

  return (
    <Shell crumb="Data Siswa" mainClassName="flex-1 overflow-x-hidden overflow-y-auto bg-gray-50 p-6">
      <div className="max-w-[1400px] mx-auto space-y-4">
        {/* TOP HEADER */}
        <div className="flex flex-wrap justify-between items-start gap-4 mb-2">
          <div>
            <div className="flex items-center gap-2 text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
              <span className="bg-gray-200 text-gray-600 px-1.5 py-0.5 rounded">MODUL KESISWAAN</span>
              <span>&bull;</span>
              <span>Buku Induk SMK</span>
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-1">Buku Induk Siswa</h2>
            <p className="text-sm text-gray-500 max-w-md leading-relaxed">
              Dikelompokkan per tahun masuk (angkatan). Jurusan dan kelas mengikuti data Dapodik, NIS diatur lewat menu Pengaturan.
            </p>
          </div>
          <div className="flex flex-col gap-2 w-full sm:w-auto">
            <div className="flex flex-wrap gap-2">
              {bisaUbah && <button
                onClick={() => {
                  setModalNilaiKey((k) => k + 1);
                  setModalNilaiOpen(true);
                }}
                className="bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 px-4 py-1.5 rounded-md text-xs font-medium transition flex items-center gap-2"
              >
                <i className="fa-solid fa-graduation-cap text-gray-400" /> Import Nilai
              </button>}
              {bisaUbah && <button
                onClick={() => {
                  setModalKey((k) => k + 1);
                  setModalImportOpen(true);
                }}
                className="bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 px-4 py-1.5 rounded-md text-xs font-medium transition flex items-center gap-2"
              >
                <i className="fa-regular fa-file-excel text-green-600" /> Import Siswa
              </button>}
              <button
                onClick={() => setModalExportOpen(true)}
                className="bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 px-4 py-1.5 rounded-md text-xs font-medium transition flex items-center gap-2"
              >
                <i className="fa-solid fa-file-arrow-down text-gray-400" /> Export Data
              </button>
              <button
                onClick={() => setModalExportNilaiOpen(true)}
                className="bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 px-4 py-1.5 rounded-md text-xs font-medium transition flex items-center gap-2"
              >
                <i className="fa-solid fa-table-list text-gray-400" /> Export Nilai
              </button>
              <Link
                href="/eligibel"
                className="bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 px-4 py-1.5 rounded-md text-xs font-medium transition flex items-center gap-2"
              >
                <i className="fa-solid fa-ranking-star text-gray-400" /> Eligibilitas
              </Link>
            </div>
            {bisaUbah && <button onClick={() => setModalTambahOpen(true)} className="bg-[#1e3a8a] text-white hover:bg-blue-800 px-4 py-2 rounded-md text-xs font-medium transition flex items-center gap-2 justify-center shadow-sm">
              <i className="fa-solid fa-user-plus" /> Tambah Siswa Manual
            </button>}
            {bisaUbah && <button onClick={() => setModalKeluarOpen(true)} className="bg-white border border-rose-300 text-rose-700 hover:bg-rose-50 px-4 py-2 rounded-md text-xs font-medium transition flex items-center gap-2 justify-center">
              <i className="fa-solid fa-person-walking-arrow-right" /> Siswa Keluar / Pindah
            </button>}
          </div>
        </div>

        {/* 4 STAT CARDS */}
        <div className="flex flex-wrap gap-4">
          <div className="flex-1 min-w-[200px] bg-white rounded-lg p-4 border border-gray-200 shadow-sm">
            <div className="flex justify-between items-start mb-2">
              <h3 className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Total Siswa</h3>
              <div className="text-blue-500">
                <i className="fa-solid fa-users text-xs" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-gray-900">{loading ? "…" : siswaAktif.length}</span>
              <span className="text-xs text-gray-500">Siswa aktif</span>
            </div>
          </div>

          <div className="flex-1 min-w-[200px] bg-white rounded-lg p-4 border border-gray-200 shadow-sm">
            <div className="flex justify-between items-start mb-2">
              <h3 className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Siswa per Angkatan</h3>
              <div className="text-blue-500">
                <i className="fa-solid fa-layer-group text-xs" />
              </div>
            </div>
            <div className="space-y-1.5">
              {tahunTab
                .slice()
                .reverse()
                .map((t) => {
                  const n = jumlahPerTahun[String(t)] ?? 0;
                  return (
                    <div key={t} className="flex items-center gap-2 text-xs">
                      <span className="w-20 shrink-0 text-gray-600">Angkatan {duaDigit(t)}</span>
                      <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <div className="h-full bg-blue-600 rounded-full" style={{ width: `${(n / maksPerTahun) * 100}%` }} />
                      </div>
                      <span className="w-6 text-right font-bold text-gray-800">{n}</span>
                    </div>
                  );
                })}
            </div>
          </div>

          <div className="flex-1 min-w-[200px] bg-white rounded-lg p-4 border border-gray-200 shadow-sm">
            <div className="flex justify-between items-start mb-2">
              <h3 className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Jurusan Tersedia</h3>
              <div className="text-blue-500">
                <i className="fa-solid fa-building text-xs" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-gray-900">{jumlahJurusan}</span>
              <span className="text-[10px] text-gray-500">Jurusan</span>
            </div>
          </div>

          <div className="flex-1 min-w-[200px] bg-white rounded-lg p-4 border border-gray-200 shadow-sm">
            <div className="flex justify-between items-start mb-2">
              <h3 className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Kelengkapan Data</h3>
              <div className="text-blue-500">
                <i className="fa-solid fa-file-circle-check text-xs" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-gray-900">{rataKelengkapan}%</span>
              <span className="text-[10px] text-gray-500">rata-rata</span>
            </div>
          </div>
        </div>

        {error && <div className="mt-4 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg p-3">{error}</div>}

        {/* TABS: Semua | 3 tahun masuk terakhir | Lulusan */}
        <div className="flex flex-wrap items-center gap-1 border-b border-gray-200 mt-4">
          <TabButton active={tab === "semua"} onClick={() => { setTab("semua"); setJurusanFilter("semua"); }} icon="fa-solid fa-users-line">
            Semua Siswa <Badge active={tab === "semua"}>{bukanLulusan.length}</Badge>
          </TabButton>
          {tahunTab.map((t) => (
            <TabButton key={t} active={tab === String(t)} onClick={() => { setTab(String(t)); setJurusanFilter("semua"); }} icon="fa-solid fa-layer-group">
              Angkatan {duaDigit(t)} <span className="text-gray-400 font-normal">({t})</span>{" "}
              <Badge active={tab === String(t)}>{jumlahPerTahun[String(t)]}</Badge>
            </TabButton>
          ))}
          <TabButton active={tab === "lulus"} onClick={() => { setTab("lulus"); setJurusanFilter("semua"); }} icon="fa-solid fa-graduation-cap">
            Lulusan <Badge active={tab === "lulus"}>{lulusan.length}</Badge>
          </TabButton>
          <TabButton active={tab === "keluar"} onClick={() => { setTab("keluar"); setJurusanFilter("semua"); }} icon="fa-solid fa-person-walking-arrow-right">
            Pindah / Keluar <Badge active={tab === "keluar"}>{keluar.length}</Badge>
          </TabButton>

          {tabTahunAktif && jurusanUntukTab.length > 0 && (
            <select
              value={jurusanFilter}
              onChange={(e) => setJurusanFilter(e.target.value)}
              className="ml-auto mb-1 text-xs border border-gray-300 rounded-md px-2 py-1.5 bg-white"
            >
              <option value="semua">Semua Jurusan</option>
              {jurusanUntukTab.map((j) => (
                <option key={j} value={j}>
                  {j}
                </option>
              ))}
            </select>
          )}

          {tab === "lulus" && (
            <select
              value={tahunLulusanFilter}
              onChange={(e) => setTahunLulusanFilter(e.target.value)}
              className="ml-auto mb-1 text-xs border border-gray-300 rounded-md px-2 py-1.5 bg-white"
            >
              <option value="semua">Semua tahun masuk</option>
              {tahunLulusanTersedia.map((t) => (
                <option key={t} value={String(t)}>
                  Masuk {t} (angkatan {duaDigit(t)})
                </option>
              ))}
            </select>
          )}
        </div>

        {/* FILTER BAR */}
        <div className="bg-white p-3 rounded-lg border border-gray-200 shadow-sm flex items-center justify-between gap-4 mt-4">
          <div className="relative flex-1 max-w-md">
            <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              type="text"
              placeholder="Cari nama, NISN, atau NIS..."
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-gray-300 rounded-md bg-gray-50 focus:bg-white focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {/* TABLE */}
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm mt-4 overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="bg-gray-50 text-[10px] text-gray-500 uppercase tracking-wider border-b border-gray-200">
                <th className="p-3 font-medium">Nama</th>
                <th className="p-3 font-medium">NIS</th>
                <th className="p-3 font-medium">Jurusan</th>
                <th className="p-3 font-medium text-center">Kelengkapan</th>
                <th className="p-3 font-medium text-center">Status</th>
                <th className="p-3 font-medium text-center">Tindakan</th>
              </tr>
            </thead>
            <tbody className="text-xs divide-y divide-gray-100">
              {loading && (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-gray-400">
                    Memuat data...
                  </td>
                </tr>
              )}
              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-gray-400">
                    Tidak ada data siswa.
                  </td>
                </tr>
              )}
              {filtered.map((s) => {
                const k = hitungKelengkapan(s);
                return (
                  <tr key={s.id} className="hover:bg-blue-50/50 transition align-top">
                    <td className="p-4">
                      <div className="flex gap-3">
                        <img
                          src={`https://ui-avatars.com/api/?name=${encodeURIComponent(s.namaLengkap || "?")}&background=${
                            s.jenisKelamin === "Perempuan" ? "fecaca" : "bfdbfe"
                          }&color=${s.jenisKelamin === "Perempuan" ? "991b1b" : "1e3a8a"}`}
                          className="w-10 h-12 object-cover rounded border border-gray-200"
                          alt=""
                        />
                        <div>
                          <Link href={`/siswa/${s.id}`} className="font-bold text-gray-900 text-[13px] leading-tight mb-1 hover:text-blue-700 block">
                            {s.namaLengkap || "(Tanpa nama)"}
                          </Link>
                          <p className="text-[10px] text-gray-500">
                            {s.jenisKelamin || "-"}
                            {s.tanggalLahir ? ` • ${hitungUmur(s.tanggalLahir)}` : ""}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4 font-mono text-gray-700">{s.nomorInduk || "-"}</td>
                    <td className="p-4 text-gray-700">
                      <span className="font-semibold">{s.jurusan || "-"}</span>
                      <span className="ml-2 inline-block text-[10px] font-medium text-blue-700 bg-blue-50 border border-blue-100 rounded px-1.5 py-0.5">
                        {labelAngkatan(s.tahunMasuk, s.jurusan)}
                      </span>
                      {s.kelas && <p className="text-[10px] mt-1 text-gray-500">Kelas {s.kelas}</p>}
                      {(() => {
                        const kosong = semesterNilaiKosong(s);
                        return kosong.length > 0 ? (
                          <p className="text-[10px] mt-1">
                            <span
                              className="inline-block text-amber-700 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5 font-medium"
                              title="Semester yang sudah lewat tapi nilainya belum masuk"
                            >
                              {ringkasSemester(kosong)} masih kosong
                            </span>
                          </p>
                        ) : null;
                      })()}
                    </td>
                    <td className="p-4 text-center">
                      <span
                        className={`inline-block px-2 py-1 rounded text-[10px] font-medium border ${
                          k.persen === 100
                            ? "bg-green-100 text-green-700 border-green-200"
                            : k.persen < 50
                            ? "bg-red-100 text-red-700 border-red-200"
                            : "bg-amber-100 text-amber-700 border-amber-200"
                        }`}
                      >
                        {k.persen}% Lengkap
                      </span>
                    </td>
                    <td className="p-4 text-center">
                      <span className={`inline-block border px-2 py-0.5 rounded text-[10px] font-semibold ${STATUS_STYLE[s.status]}`}>
                        {STATUS_LABEL[s.status]}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center justify-center gap-1">
                        <Link href={`/siswa/${s.id}`} className="p-1.5 rounded hover:bg-gray-100 text-gray-500" title={bisaUbah ? "Edit data" : "Lihat data"}>
                          <i className={`fa-solid ${bisaUbah ? "fa-pen" : "fa-eye"} text-xs`} />
                        </Link>
                        <Link href={`/siswa/${s.id}/nilai`} className="p-1.5 rounded hover:bg-gray-100 text-gray-500" title="Nilai">
                          <i className="fa-solid fa-graduation-cap text-xs" />
                        </Link>
                        <Link href={`/siswa/${s.id}/cetak`} className="p-1.5 rounded hover:bg-gray-100 text-gray-500" title="Cetak">
                          <i className="fa-solid fa-print text-xs" />
                        </Link>
                        {(s.status === "pindah" || s.status === "dikeluarkan") && (
                          <Link href={`/siswa/${s.id}/surat`} className="p-1.5 rounded hover:bg-rose-50 text-rose-600" title={s.status === "pindah" ? "Surat pindah & data siswa" : "Surat pengeluaran & data siswa"}>
                            <i className="fa-solid fa-file-lines text-xs" />
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="p-3 bg-gray-50 border-t border-gray-200 flex justify-between items-center text-[11px] text-gray-500">
            <span>
              Menampilkan {filtered.length} dari <span className="font-bold text-gray-700">{siswa.length} data siswa</span>
            </span>
          </div>
        </div>

        <div className="h-6" />
      </div>

      {modalImportOpen && (
        <ImportSiswaModal
          key={modalKey}
          onClose={() => setModalImportOpen(false)}
          onSelesai={() => {
            muatUlang();
          }}
        />
      )}

      {modalKeluarOpen && (
        <KeluarPindahModal
          siswa={siswa}
          onClose={() => setModalKeluarOpen(false)}
          onSelesai={(id) => {
            setModalKeluarOpen(false);
            router.push(`/siswa/${id}/surat`);
          }}
        />
      )}

      {modalTambahOpen && (
        <TambahSiswaModal
          siswa={siswa}
          onClose={() => setModalTambahOpen(false)}
          onSelesai={(id) => {
            setModalTambahOpen(false);
            router.push(`/siswa/${id}`);
          }}
        />
      )}

      {modalNilaiOpen && (
        <ImportNilaiModal
          key={modalNilaiKey}
          onClose={() => setModalNilaiOpen(false)}
          onSelesai={() => {
            muatUlang();
          }}
        />
      )}

      {modalExportOpen && (
        <ExportSiswaModal siswaList={siswa} kelasOptions={kelasOptions} onClose={() => setModalExportOpen(false)} />
      )}

      {modalExportNilaiOpen && (
        <ExportNilaiModal siswaList={siswa} kelasOptions={kelasOptions} onClose={() => setModalExportNilaiOpen(false)} />
      )}
    </Shell>
  );
}

function TabButton({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: string;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-2 rounded-t-lg text-xs font-medium flex items-center gap-2 transition whitespace-nowrap ${
        active ? "bg-white border border-b-0 border-gray-200 text-[#1e3a8a] shadow-sm" : "text-gray-500 hover:text-gray-700 hover:bg-gray-100"
      }`}
    >
      <i className={`${icon} ${active ? "text-blue-600" : "text-gray-400"}`} />
      {children}
    </button>
  );
}

function Badge({ active, children }: { active: boolean; children: React.ReactNode }) {
  return (
    <span
      className={`text-[10px] px-1.5 rounded-full font-bold ${
        active ? "bg-blue-100 text-blue-700" : "bg-gray-100 text-gray-500 border border-gray-200"
      }`}
    >
      {children}
    </span>
  );
}
