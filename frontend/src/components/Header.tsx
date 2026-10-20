"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getSiswaList } from "@/lib/api";
import type { Siswa } from "@/types/siswa";
import { useAuth, LABEL_PERAN, Peran } from "@/lib/auth";

const WARNA_PERAN: Record<Peran, string> = {
  super_admin: "bg-purple-100 text-purple-700",
  admin: "bg-blue-100 text-blue-700",
  pengawas: "bg-amber-100 text-amber-700",
};

function sisaWaktu(iso: string | null): string {
  if (!iso) return "";
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return "kode habis";
  const jam = Math.floor(ms / 3_600_000);
  const menit = Math.floor((ms % 3_600_000) / 60_000);
  return jam > 0 ? `sisa ${jam} jam ${menit} mnt` : `sisa ${menit} mnt`;
}

export default function Header({
  crumb,
  konfirmasiKeluar,
  onToggleSidebar,
}: {
  crumb: string;
  konfirmasiKeluar?: () => boolean;
  onToggleSidebar?: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, bisaUbah, keluar } = useAuth();
  const [cari, setCari] = useState("");
  const [hasilBuka, setHasilBuka] = useState(false);
  const [semuaSiswa, setSemuaSiswa] = useState<Siswa[] | null>(null);
  const inputCariRef = useRef<HTMLInputElement>(null);
  const cariRef = useRef<HTMLDivElement>(null);

  // Ctrl+K / Cmd+K memfokuskan kotak cari
  useEffect(() => {
    function tombol(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputCariRef.current?.focus();
      }
    }
    window.addEventListener("keydown", tombol);
    return () => window.removeEventListener("keydown", tombol);
  }, []);

  useEffect(() => {
    function klikLuar(e: MouseEvent) {
      if (cariRef.current && !cariRef.current.contains(e.target as Node)) setHasilBuka(false);
    }
    document.addEventListener("mousedown", klikLuar);
    return () => document.removeEventListener("mousedown", klikLuar);
  }, []);

  function fokusCari() {
    setHasilBuka(true);
    if (semuaSiswa === null) getSiswaList().then(setSemuaSiswa).catch(() => setSemuaSiswa([]));
  }

  const kata = cari.trim().toLowerCase();
  const hasilCari =
    kata.length < 2 || !semuaSiswa
      ? []
      : semuaSiswa
          .filter((x) => `${x.namaLengkap} ${x.nisn} ${x.nomorInduk}`.toLowerCase().includes(kata))
          .slice(0, 6);

  function submitCari(e: React.SyntheticEvent) {
    e.preventDefault();
    if (!kata) return;
    setHasilBuka(false);
    router.push(`/siswa?q=${encodeURIComponent(cari.trim())}`);
  }

  /** Di halaman Data Siswa, membuka jendela impor langsung; dari halaman lain, pindah dulu. */
  function bukaImport() {
    if (pathname === "/siswa") window.dispatchEvent(new CustomEvent("buka-modal-siswa", { detail: "import" }));
    else router.push("/siswa?buka=import");
  }
  const [menuBuka, setMenuBuka] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function klikLuar(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuBuka(false);
    }
    document.addEventListener("mousedown", klikLuar);
    return () => document.removeEventListener("mousedown", klikLuar);
  }, []);

  function kembali() {
    if (konfirmasiKeluar && !konfirmasiKeluar()) return;
    router.back();
  }

  return (
    <header className="no-print h-16 bg-white border-b border-gray-200 flex items-center justify-between px-3 sm:px-6 z-10 shrink-0 gap-2">
      <div className="flex items-center gap-2 sm:gap-4 min-w-0">
        <button onClick={onToggleSidebar} className="lg:hidden text-gray-500 hover:text-gray-700 shrink-0 p-1">
          <i className="fa-solid fa-bars text-lg" />
        </button>
        <div className="flex items-center text-sm font-medium text-gray-600 min-w-0">
          <button onClick={kembali} className="text-gray-400 hover:text-gray-600 hover:underline hidden sm:inline">
            Buku Induk
          </button>
          <i className="fa-solid fa-chevron-right text-[10px] mx-2 text-gray-400 hidden sm:inline" />
          <span className="text-gray-800 truncate">{crumb}</span>
        </div>
      </div>

      <div className="hidden md:flex flex-1 items-center justify-center max-w-xl px-8">
        <div className="relative w-full" ref={cariRef}>
          <form onSubmit={submitCari}>
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <i className="fa-solid fa-magnifying-glass text-gray-400 text-xs" />
            </div>
            <input
              ref={inputCariRef}
              type="text"
              value={cari}
              onChange={(e) => { setCari(e.target.value); setHasilBuka(true); }}
              onFocus={fokusCari}
              onKeyDown={(e) => e.key === "Escape" && setHasilBuka(false)}
              className="block w-full pl-10 pr-16 py-2 border border-gray-300 rounded-md leading-5 bg-gray-50 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white text-sm"
              placeholder="Cari Siswa (NISN, Nama, No. Induk)..."
            />
            <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
              <span className="text-gray-400 text-xs">Ctrl + K</span>
            </div>
          </form>
          {hasilBuka && kata.length >= 2 && (
            <div className="absolute left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-50 overflow-hidden">
              {semuaSiswa === null && <p className="px-4 py-3 text-xs text-gray-400">Mencari...</p>}
              {semuaSiswa !== null && hasilCari.length === 0 && <p className="px-4 py-3 text-xs text-gray-400">Tidak ada siswa yang cocok.</p>}
              {hasilCari.map((x) => (
                <Link
                  key={x.id}
                  href={`/siswa/${x.id}`}
                  onClick={() => { setHasilBuka(false); setCari(""); }}
                  className="flex items-center justify-between px-4 py-2 hover:bg-blue-50 border-b border-gray-100 last:border-0"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-gray-800 truncate">{x.namaLengkap || "(Tanpa nama)"}</p>
                    <p className="text-[10px] text-gray-500 truncate">
                      NISN {x.nisn || "-"} · NIS {x.nomorInduk || "-"}
                    </p>
                  </div>
                  <span className="text-[10px] text-blue-700 bg-blue-50 border border-blue-100 rounded px-1.5 py-0.5 shrink-0 ml-3">
                    {x.status === "lulus" ? "Lulusan" : x.jurusan || "-"}
                  </span>
                </Link>
              ))}
              {hasilCari.length > 0 && (
                <button onClick={submitCari} className="w-full text-left px-4 py-2 text-[11px] font-semibold text-blue-700 bg-gray-50 hover:bg-blue-50">
                  Lihat semua hasil untuk &quot;{cari.trim()}&quot; di Data Siswa
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-4 shrink-0">
        {bisaUbah && <button onClick={bukaImport}
          className="bg-[#1e3a8a] hover:bg-blue-900 text-white px-2.5 sm:px-4 py-2 rounded-md text-xs font-medium flex items-center gap-2 shadow-sm"
        >
          <i className="fa-solid fa-file-arrow-up" />
          <span className="hidden sm:inline">Impor Siswa (.xlsx)</span>
        </button>}
        <div className="w-px h-6 bg-gray-300 hidden sm:block" />
        {user && (
          <div className="relative" ref={menuRef}>
            <button onClick={() => setMenuBuka((v) => !v)} className="flex items-center gap-2 cursor-pointer">
              { }
              <img
                src={`https://ui-avatars.com/api/?name=${encodeURIComponent(user.nama)}&background=dbeafe&color=1e3a8a`}
                alt="Avatar"
                className="w-8 h-8 rounded-full border border-gray-200"
              />
              <div className="text-right hidden sm:block">
                <p className="text-xs font-bold text-gray-800 leading-none">
                  {user.nama} <span className={`${WARNA_PERAN[user.peran]} text-[9px] px-1 rounded ml-1`}>{LABEL_PERAN[user.peran]}</span>
                </p>
                <p className="text-[10px] text-gray-500 mt-0.5" suppressHydrationWarning>
                  {user.peran === "pengawas" ? `${user.jabatan ?? "Pengawas"} · ${sisaWaktu(user.kedaluwarsa)}` : user.jabatan ?? "-"}
                </p>
              </div>
              <i className="fa-solid fa-chevron-down text-gray-400 text-[10px] ml-1 hidden sm:inline" />
            </button>
            {menuBuka && (
              <div className="absolute right-0 mt-2 w-56 bg-white border border-gray-200 rounded-lg shadow-lg z-50 py-1">
                <div className="px-4 py-2 border-b border-gray-100">
                  <p className="text-xs font-bold text-gray-800 truncate">{user.nama}</p>
                  <p className="text-[10px] text-gray-500 truncate">
                    {user.peran === "pengawas" ? "Login dengan kode pengawas" : user.username ?? user.email}
                  </p>
                </div>
                <button
                  onClick={() => keluar()}
                  className="w-full text-left px-4 py-2 text-xs font-medium text-red-600 hover:bg-red-50 flex items-center gap-2"
                >
                  <i className="fa-solid fa-right-from-bracket" /> Keluar
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
