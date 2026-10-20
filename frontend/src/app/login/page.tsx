"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { ambilPesanLogin } from "@/lib/authToken";

type Mode = "staf" | "pengawas";

export default function LoginPage() {
  const router = useRouter();
  const { user, loading, masukStaf, masukPengawas } = useAuth();
  const [mode, setMode] = useState<Mode>("staf");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [kode, setKode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [proses, setProses] = useState(false);

  useEffect(() => {
    // sessionStorage hanya ada di browser, jadi dibaca setelah mount (di luar badan effect agar tidak render ganda)
    const t = setTimeout(() => setInfo(ambilPesanLogin()), 0);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!loading && user) router.replace("/dashboard");
  }, [loading, user, router]);

  async function kirim(e: React.SyntheticEvent) {
    e.preventDefault();
    setError(null);
    setProses(true);
    try {
      if (mode === "staf") await masukStaf(username.trim(), password);
      else await masukPengawas(kode.trim());
      router.replace("/dashboard");
    } catch (err) {
      setError((err as Error).message);
      setProses(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4 text-base text-gray-900">
      <div className="w-full max-w-md bg-white rounded-xl shadow-lg border border-gray-300">
        <div className="px-8 pt-8 pb-4 text-center">
          { }
          <img src="/logo-sekolah.png" alt="Logo" className="w-16 h-16 object-contain mx-auto mb-3" />
          <h1 className="font-extrabold text-gray-900 text-xl">SIM Buku Induk</h1>
          <p className="text-sm font-semibold text-gray-700">SMK KOSGORO</p>
        </div>

        <div className="px-8">
          <div className="grid grid-cols-2 bg-gray-200 rounded-lg p-1 text-sm font-bold">
            {([["staf", "Staf Sekolah"], ["pengawas", "Pengawas (Kode)"]] as const).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => { setMode(k); setError(null); }}
                className={`py-2 rounded-md transition ${mode === k ? "bg-white text-[#1e3a8a] shadow-sm" : "text-gray-800 hover:bg-gray-100"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={kirim} className="px-8 py-6 space-y-4">
          {info && <div className="bg-amber-50 border border-amber-300 text-amber-900 text-sm font-medium rounded-lg p-3">{info}</div>}

          {mode === "staf" ? (
            <>
              <div>
                <label className="text-sm font-bold text-gray-900 block mb-1.5">Username atau Email</label>
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  autoFocus
                  className="w-full border border-gray-400 rounded-md px-3 py-2.5 text-base text-gray-900 bg-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                />
              </div>
              <div>
                <label className="text-sm font-bold text-gray-900 block mb-1.5">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  className="w-full border border-gray-400 rounded-md px-3 py-2.5 text-base text-gray-900 bg-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                />
              </div>
            </>
          ) : (
            <div>
              <label className="text-sm font-bold text-gray-900 block mb-1.5">Kode Pengawas</label>
              <input
                value={kode}
                onChange={(e) => setKode(e.target.value.toUpperCase())}
                placeholder="PGW-XXXX-XXXX"
                autoFocus
                className="w-full border border-gray-400 rounded-md px-3 py-3 text-lg font-mono font-bold tracking-widest text-center text-gray-900 bg-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
              <p className="text-sm text-gray-800 mt-2 leading-relaxed">
                Kode diberikan oleh Super Admin sekolah dan hanya berlaku 24 jam sejak dibuat. Akses pengawas hanya untuk melihat data.
              </p>
            </div>
          )}

          {error && <p className="text-sm font-semibold text-red-700 bg-red-50 border border-red-200 rounded-md p-2">{error}</p>}

          <button
            type="submit"
            disabled={proses || (mode === "staf" ? !username.trim() || !password : !kode.trim())}
            className="w-full bg-[#1e3a8a] hover:bg-blue-900 disabled:opacity-50 text-white text-base font-bold py-3 rounded-md flex items-center justify-center gap-2"
          >
            {proses && <i className="fa-solid fa-spinner animate-spin" />}
            Masuk
          </button>
        </form>
      </div>
    </div>
  );
}
