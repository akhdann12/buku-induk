"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth, Peran } from "@/lib/auth";
import Sidebar from "./Sidebar";
import Header from "./Header";

export default function Shell({
  crumb,
  children,
  mainClassName = "flex-1 overflow-y-auto",
  konfirmasiKeluar,
  peranDiizinkan,
  bacaSaja = false,
}: {
  crumb: string;
  children: React.ReactNode;
  mainClassName?: string;
  konfirmasiKeluar?: () => boolean;
  /** Kalau diisi, hanya peran ini yang boleh membuka halaman. Kosong = semua peran yang sudah login. */
  peranDiizinkan?: Peran[];
  /** Pengawas melihat halaman ini tapi semua input/tombol di dalamnya dinonaktifkan. */
  bacaSaja?: boolean;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const router = useRouter();
  const { user, loading } = useAuth();

  const tidakBoleh = !!user && !!peranDiizinkan && !peranDiizinkan.includes(user.peran);

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace("/login");
    else if (tidakBoleh) router.replace("/dashboard");
  }, [loading, user, tidakBoleh, router]);

  if (loading || !user || tidakBoleh) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-50 text-sm text-gray-400">
        <i className="fa-solid fa-spinner animate-spin mr-2" /> Memuat...
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden text-gray-800 text-sm bg-slate-50">
      {/* Overlay gelap di belakang drawer, cuma muncul di layar kecil */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/50 z-40 lg:hidden no-print" onClick={() => setSidebarOpen(false)} />
      )}

      <div
        className={`fixed lg:static inset-y-0 left-0 z-50 transition-transform duration-200 lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <Sidebar onNavigate={() => setSidebarOpen(false)} onClose={() => setSidebarOpen(false)} />
      </div>

      <div className="flex-1 flex flex-col h-screen overflow-hidden min-w-0">
        <Header crumb={crumb} konfirmasiKeluar={konfirmasiKeluar} onToggleSidebar={() => setSidebarOpen((v) => !v)} />
        <main className={mainClassName}>
          {bacaSaja && user.peran === "pengawas" ? (
            <fieldset disabled style={{ display: "contents" }}>
              <div className="no-print bg-amber-50 border-b border-amber-200 text-amber-800 text-xs px-6 py-2">
                <i className="fa-solid fa-eye mr-2" />
                Anda login sebagai pengawas: halaman ini hanya untuk dilihat, data tidak bisa diubah.
              </div>
              {children}
            </fieldset>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}
