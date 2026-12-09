"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { tahunAjaranSekarang } from "@/lib/tahunAjaran";
import { useAuth, Peran } from "@/lib/auth";

const SEMUA: Peran[] = ["super_admin", "admin", "pengawas"];

const MENU: { href: string; label: string; icon: string; peran: Peran[] }[] = [
  { href: "/dashboard", label: "Dashboard", icon: "fa-solid fa-chart-pie", peran: SEMUA },
  { href: "/siswa", label: "Data Siswa", icon: "fa-regular fa-folder-open", peran: SEMUA },
  { href: "/eligibel", label: "Eligibilitas", icon: "fa-solid fa-ranking-star", peran: SEMUA },
  { href: "/users", label: "User Aplikasi", icon: "fa-solid fa-users-gear", peran: ["super_admin"] },
  { href: "/settings", label: "Pengaturan", icon: "fa-solid fa-sliders", peran: ["super_admin", "admin"] },
];

export default function Sidebar({ onNavigate, onClose }: { onNavigate?: () => void; onClose?: () => void }) {
  const pathname = usePathname();
  const ta = tahunAjaranSekarang();
  const { user } = useAuth();

  return (
    <aside className="no-print w-64 h-full bg-white border-r border-gray-200 flex flex-col justify-between shrink-0">
      <div>
        <div className="h-16 flex items-center justify-between px-6 border-b border-gray-200">
          <div className="flex items-center min-w-0">
            <img src="/logo-sekolah.png" alt="Logo SMK Kosgoro" className="w-9 h-9 object-contain mr-3 shrink-0" />
            <div className="min-w-0">
              <h1 className="font-bold text-gray-800 text-xs leading-tight truncate">SIM Buku Induk</h1>
              <p className="text-[10px] text-gray-500 font-semibold truncate">SMK KOSGORO</p>
            </div>
          </div>
          <button onClick={onClose} className="lg:hidden text-gray-400 hover:text-gray-600 shrink-0 ml-2">
            <i className="fa-solid fa-xmark text-lg" />
          </button>
        </div>

        <div className="p-4">
          <p className="text-[10px] font-bold text-gray-400 mb-3 tracking-wider uppercase">Menu Utama</p>
          <nav className="space-y-1">
            {MENU.filter((m) => user && m.peran.includes(user.peran)).map(({ href, label, icon }) => {
              const active = pathname === href || pathname.startsWith(href + "/");
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={onNavigate}
                  className={`flex items-center px-3 py-2 rounded-md font-medium text-sm transition ${
                    active ? "bg-[#1e3a8a] text-white shadow-sm" : "text-gray-600 hover:bg-gray-50"
                  }`}
                >
                  <i className={`${icon} w-6 ${active ? "text-blue-200" : "text-gray-400"}`} />
                  {label}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      <div className="p-4 border-t border-gray-200 bg-gray-50">
        <p className="text-[10px] font-bold text-gray-400 mb-1 tracking-wider uppercase flex items-center">
          Tahun Akademik <span className="w-2 h-2 rounded-full bg-green-500 inline-block ml-2" />
        </p>
        <p className="font-bold text-xs text-gray-700" suppressHydrationWarning>
          {ta.labelLengkap}
        </p>
        <p className="text-[10px] text-gray-500 mt-1 flex items-center gap-1">
          <i className="fa-solid fa-cloud-arrow-down" /> Dapodik: belum sinkron
        </p>
        <div className="mt-4 flex justify-between text-[10px] text-gray-400">
          <span>v0.1.0-preview</span>
          <span>Laravel + Next.js</span>
        </div>
      </div>
    </aside>
  );
}
