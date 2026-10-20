"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, loginStaf, loginKodePengawas, ambilProfil, keluarServer, pakaiApiSungguhan } from "./api";
import { simpanToken, hapusToken, bacaToken, AKUN_LOKAL, tandaiSesiBerakhir } from "./authToken";

export type Peran = "super_admin" | "admin" | "pengawas";

export interface AkunLogin {
  id: string;
  nama: string;
  username: string | null;
  email: string | null;
  peran: Peran;
  jabatan: string | null;
  /** Hanya untuk pengawas: kapan kodenya kedaluwarsa (ISO). */
  kedaluwarsa: string | null;
}

export const LABEL_PERAN: Record<Peran, string> = {
  super_admin: "SUPER ADMIN",
  admin: "ADMIN",
  pengawas: "PENGAWAS",
};

interface AuthState {
  user: AkunLogin | null;
  loading: boolean;
  /** Super Admin & Admin boleh mengubah data; Pengawas hanya melihat. */
  bisaUbah: boolean;
  superAdmin: boolean;
  masukStaf: (username: string, password: string) => Promise<void>;
  masukPengawas: (kode: string) => Promise<void>;
  keluar: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AkunLogin | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      if (!pakaiApiSungguhan) {
        // Mode lokal tanpa backend: tidak ada login, anggap Super Admin.
        setUser(AKUN_LOKAL);
        setLoading(false);
        return;
      }
      if (!bacaToken()) {
        setLoading(false);
        return;
      }
      try {
        setUser(await ambilProfil());
      } catch (e) {
        // 401 sudah membersihkan token di lapisan API; error jaringan: biarkan user login ulang.
        if (!(e instanceof ApiError)) hapusToken();
        setUser(null);
      }
      setLoading(false);
    })();
  }, []);

  // Sesi habis di tengah jalan (token kedaluwarsa / kode pengawas habis / akun dinonaktifkan)
  useEffect(() => {
    function sesiBerakhir() {
      setUser(null);
      router.replace("/login");
    }
    window.addEventListener("auth:sesi-berakhir", sesiBerakhir);
    return () => window.removeEventListener("auth:sesi-berakhir", sesiBerakhir);
  }, [router]);

  // Pengawas: otomatis dikeluarkan tepat saat kodenya kedaluwarsa, tanpa menunggu klik berikutnya.
  useEffect(() => {
    if (user?.peran !== "pengawas" || !user.kedaluwarsa) return;
    const sisa = new Date(user.kedaluwarsa).getTime() - Date.now();
    const t = setTimeout(() => {
      tandaiSesiBerakhir("Kode pengawas sudah kedaluwarsa (24 jam). Minta kode baru ke Super Admin.");
    }, Math.min(Math.max(sisa, 0), 2_000_000_000));
    return () => clearTimeout(t);
  }, [user]);

  const masukStaf = useCallback(async (username: string, password: string) => {
    const { token, user: u } = await loginStaf(username, password);
    simpanToken(token);
    setUser(u);
  }, []);

  const masukPengawas = useCallback(async (kode: string) => {
    const { token, user: u } = await loginKodePengawas(kode);
    simpanToken(token);
    setUser(u);
  }, []);

  const keluar = useCallback(async () => {
    try {
      await keluarServer();
    } catch {
      /* tetap keluar di sisi browser */
    }
    hapusToken();
    setUser(null);
    router.replace("/login");
  }, [router]);

  const value = useMemo<AuthState>(
    () => ({
      user,
      loading,
      bisaUbah: user?.peran === "super_admin" || user?.peran === "admin",
      superAdmin: user?.peran === "super_admin",
      masukStaf,
      masukPengawas,
      keluar,
    }),
    [user, loading, masukStaf, masukPengawas, keluar]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth harus dipakai di dalam AuthProvider");
  return ctx;
}
