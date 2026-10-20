import type { AkunLogin } from "./auth";
import { kosongkanCache } from "./cache";

const TOKEN_KEY = "buku-induk:token";
const PESAN_KEY = "buku-induk:pesan-login";

export const AKUN_LOKAL: AkunLogin = {
  id: "lokal",
  nama: "Mode Lokal",
  username: "lokal",
  email: null,
  peran: "super_admin",
  jabatan: "Tanpa backend",
  kedaluwarsa: null,
};

export function bacaToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function simpanToken(token: string) {
  kosongkanCache();
  window.localStorage.setItem(TOKEN_KEY, token);
  window.sessionStorage.removeItem(PESAN_KEY);
}

export function hapusToken() {
  kosongkanCache();
  if (typeof window !== "undefined") window.localStorage.removeItem(TOKEN_KEY);
}

/** Dipanggil saat server menjawab 401: bersihkan token, simpan alasan, dan beri tahu AuthProvider. */
export function tandaiSesiBerakhir(pesan: string) {
  if (typeof window === "undefined") return;
  hapusToken();
  window.sessionStorage.setItem(PESAN_KEY, pesan);
  window.dispatchEvent(new Event("auth:sesi-berakhir"));
}

/** Ambil (dan hapus) pesan alasan kenapa user dikeluarkan, untuk ditampilkan di halaman login. */
export function ambilPesanLogin(): string | null {
  if (typeof window === "undefined") return null;
  const p = window.sessionStorage.getItem(PESAN_KEY);
  if (p) window.sessionStorage.removeItem(PESAN_KEY);
  return p;
}
