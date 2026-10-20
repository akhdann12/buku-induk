"use client";

import { useCallback, useEffect, useState } from "react";
import Shell from "@/components/Shell";
import { useAuth } from "@/lib/auth";
import {
  UserStaf, InputUserStaf, KodePengawasItem,
  listUserStaf, simpanUserStaf, hapusUserStaf,
  listKodePengawas, buatKodePengawas, cabutKodePengawas, hapusKodePengawas,
} from "@/lib/api";

const LABEL_PERAN = { super_admin: "Super Admin", admin: "Admin" } as const;
const GAYA_PERAN = { super_admin: "bg-purple-100 text-purple-700", admin: "bg-blue-100 text-blue-700" } as const;
const GAYA_STATUS_KODE = {
  aktif: "bg-green-100 text-green-700 border-green-200",
  kedaluwarsa: "bg-gray-100 text-gray-500 border-gray-200",
  dicabut: "bg-red-100 text-red-600 border-red-200",
} as const;
const LABEL_STATUS_KODE = { aktif: "Aktif", kedaluwarsa: "Kedaluwarsa", dicabut: "Dicabut" } as const;

function waktu(iso: string | null): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function sisa(iso: string, sekarang: number): string {
  const ms = new Date(iso).getTime() - sekarang;
  if (ms <= 0) return "habis";
  const jam = Math.floor(ms / 3_600_000);
  const menit = Math.floor((ms % 3_600_000) / 60_000);
  return `${jam} jam ${menit} mnt lagi`;
}

const FORM_KOSONG: InputUserStaf = { nama: "", username: "", email: "", password: "", peran: "admin", jabatan: "", aktif: true };

export default function UsersPage() {
  const { user: saya } = useAuth();
  const [staf, setStaf] = useState<UserStaf[]>([]);
  const [kode, setKode] = useState<KodePengawasItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [sekarang, setSekarang] = useState(() => Date.now()); // ms; diperbarui berkala supaya status kode ikut berubah

  const [modalUser, setModalUser] = useState<{ id?: string; form: InputUserStaf } | null>(null);
  const [modalKode, setModalKode] = useState(false);
  const [kodeBaru, setKodeBaru] = useState<KodePengawasItem | null>(null);

  const muat = useCallback(async () => {
    try {
      const [u, k] = await Promise.all([listUserStaf(), listKodePengawas()]);
      setStaf(u);
      setKode(k);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    const awal = setTimeout(muat, 0);
    const t = setInterval(() => setSekarang(Date.now()), 30_000); // segarkan hitung mundur & status kode
    return () => {
      clearTimeout(awal);
      clearInterval(t);
    };
  }, [muat]);

  const totalSuper = staf.filter((u) => u.peran === "super_admin").length;
  const totalAdmin = staf.filter((u) => u.peran === "admin").length;
  const kodeAktif = kode.filter((k) => k.status === "aktif" && new Date(k.kedaluwarsa).getTime() > sekarang).length;

  async function hapusStaf(u: UserStaf) {
    if (!window.confirm(`Hapus akun "${u.nama}"? Tindakan ini tidak bisa dibatalkan.`)) return;
    try {
      await hapusUserStaf(u.id);
      await muat();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function cabut(k: KodePengawasItem) {
    if (!window.confirm(`Cabut kode ${k.kode}? Pengawas yang sedang login akan langsung keluar.`)) return;
    try {
      await cabutKodePengawas(k.id);
      await muat();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function hapusKode(k: KodePengawasItem) {
    if (!window.confirm(`Hapus riwayat kode ${k.kode}?`)) return;
    try {
      await hapusKodePengawas(k.id);
      await muat();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <Shell crumb="User Aplikasi" peranDiizinkan={["super_admin"]} mainClassName="flex-1 overflow-x-hidden overflow-y-auto bg-gray-50 p-6">
      <div className="max-w-[1200px] mx-auto space-y-5">
        <div className="flex flex-wrap justify-between items-start gap-4">
          <div>
            <div className="flex items-center gap-1.5 text-[10px] font-bold text-blue-500 uppercase tracking-wider mb-2">
              <i className="fa-solid fa-shield-halved" />
              <span>OTORITAS &amp; KEAMANAN DATA</span>
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-1">Manajemen Pengguna Aplikasi</h2>
            <p className="text-sm text-gray-500 max-w-lg leading-relaxed">
              Buat akun Super Admin / Admin, atau buat kode login sementara (24 jam) untuk pengawas dari luar sekolah.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <button
              onClick={() => setModalUser({ form: FORM_KOSONG })}
              className="bg-[#1e3a8a] text-white hover:bg-blue-800 px-4 py-2 rounded-md text-xs font-medium flex items-center gap-2 justify-center shadow-sm"
            >
              <i className="fa-solid fa-user-plus" /> Tambah Akun Staf
            </button>
            <button
              onClick={() => setModalKode(true)}
              className="bg-white border border-amber-300 text-amber-800 hover:bg-amber-50 px-4 py-2 rounded-md text-xs font-medium flex items-center gap-2 justify-center"
            >
              <i className="fa-solid fa-key" /> Buat Kode Pengawas
            </button>
          </div>
        </div>

        {error && <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg p-3">{error}</div>}

        <div className="flex flex-wrap gap-4">
          <StatCard label="Total Akun Staf" nilai={staf.length} satuan="Akun" warna="text-gray-900" />
          <StatCard label="Super Admin" nilai={totalSuper} satuan="User" warna="text-purple-600" />
          <StatCard label="Admin" nilai={totalAdmin} satuan="User" warna="text-[#1e3a8a]" />
          <StatCard label="Kode Pengawas Aktif" nilai={kodeAktif} satuan="Kode" warna="text-amber-600" />
        </div>

        {/* AKUN STAF */}
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-x-auto">
          <div className="px-4 py-3 border-b border-gray-100 font-bold text-gray-800 text-sm">Akun Staf</div>
          <table className="w-full text-sm min-w-[700px]">
            <thead className="bg-gray-50 text-left text-[10px] uppercase tracking-wider text-gray-500">
              <tr>
                <th className="p-3 font-semibold">Nama</th>
                <th className="p-3 font-semibold">Username / Email</th>
                <th className="p-3 font-semibold">Peran</th>
                <th className="p-3 font-semibold">Status</th>
                <th className="p-3 font-semibold">Login Terakhir</th>
                <th className="p-3 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {staf.length === 0 && (
                <tr><td colSpan={6} className="p-6 text-center text-xs text-gray-400">Belum ada akun.</td></tr>
              )}
              {staf.map((u) => (
                <tr key={u.id} className="hover:bg-blue-50/40">
                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      { }
                      <img
                        src={`https://ui-avatars.com/api/?name=${encodeURIComponent(u.nama)}&background=dbeafe&color=1e3a8a`}
                        className="w-8 h-8 rounded-full border border-gray-200"
                        alt=""
                      />
                      <div>
                        <p className="font-bold text-gray-800 text-xs">
                          {u.nama} {saya?.id === u.id && <span className="text-[9px] text-gray-400 font-normal">(Anda)</span>}
                        </p>
                        <p className="text-[10px] text-gray-500">{u.jabatan || "-"}</p>
                      </div>
                    </div>
                  </td>
                  <td className="p-3 text-xs text-gray-600">
                    <p className="font-medium">{u.username}</p>
                    <p className="text-[10px] text-gray-400">{u.email || "-"}</p>
                  </td>
                  <td className="p-3">
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded ${GAYA_PERAN[u.peran]}`}>{LABEL_PERAN[u.peran]}</span>
                  </td>
                  <td className="p-3">
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${u.aktif ? "bg-green-100 text-green-700 border-green-200" : "bg-gray-100 text-gray-500 border-gray-200"}`}>
                      {u.aktif ? "Aktif" : "Nonaktif"}
                    </span>
                  </td>
                  <td className="p-3 text-[11px] text-gray-500">{waktu(u.terakhirLogin)}</td>
                  <td className="p-3">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => setModalUser({ id: u.id, form: { nama: u.nama, username: u.username, email: u.email ?? "", password: "", peran: u.peran, jabatan: u.jabatan ?? "", aktif: u.aktif } })}
                        className="p-1.5 rounded hover:bg-gray-100 text-gray-500"
                        title="Ubah"
                      >
                        <i className="fa-solid fa-pen text-xs" />
                      </button>
                      <button
                        onClick={() => hapusStaf(u)}
                        disabled={saya?.id === u.id}
                        className="p-1.5 rounded hover:bg-gray-100 text-red-400 disabled:opacity-30"
                        title="Hapus"
                      >
                        <i className="fa-solid fa-trash text-xs" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* KODE PENGAWAS */}
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-x-auto">
          <div className="px-4 py-3 border-b border-gray-100">
            <p className="font-bold text-gray-800 text-sm">Kode Pengawas (Login Sementara)</p>
            <p className="text-[11px] text-gray-500">Berlaku 24 jam sejak dibuat, hanya bisa melihat data. Setelah itu otomatis tidak bisa dipakai login.</p>
          </div>
          <table className="w-full text-sm min-w-[800px]">
            <thead className="bg-gray-50 text-left text-[10px] uppercase tracking-wider text-gray-500">
              <tr>
                <th className="p-3 font-semibold">Kode</th>
                <th className="p-3 font-semibold">Pengawas</th>
                <th className="p-3 font-semibold">Status</th>
                <th className="p-3 font-semibold">Berlaku Sampai</th>
                <th className="p-3 font-semibold">Dipakai Login</th>
                <th className="p-3 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {kode.length === 0 && (
                <tr><td colSpan={6} className="p-6 text-center text-xs text-gray-400">Belum ada kode pengawas.</td></tr>
              )}
              {kode.map((k) => {
                const habis = new Date(k.kedaluwarsa).getTime() <= sekarang;
                const status = k.status === "aktif" && habis ? "kedaluwarsa" : k.status;
                return (
                  <tr key={k.id} className="hover:bg-amber-50/30">
                    <td className="p-3">
                      <span className={`font-mono text-xs font-bold tracking-wider ${status === "aktif" ? "text-gray-900" : "text-gray-400 line-through"}`}>{k.kode}</span>
                      {status === "aktif" && (
                        <button onClick={() => navigator.clipboard?.writeText(k.kode)} className="ml-2 text-gray-400 hover:text-blue-600" title="Salin kode">
                          <i className="fa-regular fa-copy text-xs" />
                        </button>
                      )}
                    </td>
                    <td className="p-3">
                      <p className="text-xs font-bold text-gray-800">{k.nama}</p>
                      <p className="text-[10px] text-gray-500">{k.keterangan || "-"}</p>
                    </td>
                    <td className="p-3">
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${GAYA_STATUS_KODE[status]}`}>{LABEL_STATUS_KODE[status]}</span>
                    </td>
                    <td className="p-3 text-[11px] text-gray-600">
                      {waktu(k.kedaluwarsa)}
                      {status === "aktif" && <p className="text-[10px] text-amber-600">{sisa(k.kedaluwarsa, sekarang)}</p>}
                    </td>
                    <td className="p-3 text-[11px] text-gray-500">
                      {k.jumlahLogin}x {k.terakhirLogin && <span className="text-gray-400">· {waktu(k.terakhirLogin)}</span>}
                    </td>
                    <td className="p-3">
                      <div className="flex items-center justify-end gap-1">
                        {status === "aktif" && (
                          <button onClick={() => cabut(k)} className="text-[11px] font-semibold text-amber-700 hover:bg-amber-50 px-2 py-1 rounded">
                            Cabut
                          </button>
                        )}
                        <button onClick={() => hapusKode(k)} className="p-1.5 rounded hover:bg-gray-100 text-red-400" title="Hapus">
                          <i className="fa-solid fa-trash text-xs" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {modalUser && (
        <ModalUser
          id={modalUser.id}
          awal={modalUser.form}
          onClose={() => setModalUser(null)}
          onSimpan={async () => {
            setModalUser(null);
            await muat();
          }}
        />
      )}
      {modalKode && (
        <ModalKode
          onClose={() => setModalKode(false)}
          onBuat={async (k) => {
            setModalKode(false);
            setKodeBaru(k);
            await muat();
          }}
        />
      )}
      {kodeBaru && <ModalKodeBaru k={kodeBaru} onClose={() => setKodeBaru(null)} />}
    </Shell>
  );
}

function StatCard({ label, nilai, satuan, warna }: { label: string; nilai: number; satuan: string; warna: string }) {
  return (
    <div className="flex-1 min-w-[180px] bg-white rounded-lg p-4 border border-gray-200 shadow-sm">
      <h3 className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">{label}</h3>
      <div className="flex items-baseline gap-1">
        <span className={`text-3xl font-bold ${warna}`}>{nilai}</span>
        <span className="text-xs text-gray-500">{satuan}</span>
      </div>
    </div>
  );
}

function Modal({ judul, onClose, children }: { judul: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <h3 className="font-bold text-gray-900 text-sm">{judul}</h3>
          <button onClick={onClose} className="w-8 h-8 rounded-full hover:bg-gray-100 text-gray-400"><i className="fa-solid fa-xmark" /></button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

const INPUT = "w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500";

function ModalUser({ id, awal, onClose, onSimpan }: { id?: string; awal: InputUserStaf; onClose: () => void; onSimpan: () => void }) {
  const [form, setForm] = useState(awal);
  const [error, setError] = useState<string | null>(null);
  const [proses, setProses] = useState(false);
  const set = <K extends keyof InputUserStaf>(k: K, v: InputUserStaf[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function kirim(e: React.SyntheticEvent) {
    e.preventDefault();
    setError(null);
    setProses(true);
    try {
      await simpanUserStaf(form, id);
      onSimpan();
    } catch (err) {
      setError((err as Error).message);
      setProses(false);
    }
  }

  return (
    <Modal judul={id ? "Ubah Akun Staf" : "Tambah Akun Staf"} onClose={onClose}>
      <form onSubmit={kirim} className="space-y-3">
        <div>
          <label className="text-xs font-semibold text-gray-700 block mb-1">Nama Lengkap</label>
          <input className={INPUT} value={form.nama} onChange={(e) => set("nama", e.target.value)} required />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-gray-700 block mb-1">Username</label>
            <input className={INPUT} value={form.username} onChange={(e) => set("username", e.target.value)} required />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-700 block mb-1">Peran</label>
            <select className={INPUT} value={form.peran} onChange={(e) => set("peran", e.target.value as InputUserStaf["peran"])}>
              <option value="admin">Admin</option>
              <option value="super_admin">Super Admin</option>
            </select>
          </div>
        </div>
        <div>
          <label className="text-xs font-semibold text-gray-700 block mb-1">Email (opsional)</label>
          <input type="email" className={INPUT} value={form.email} onChange={(e) => set("email", e.target.value)} />
        </div>
        <div>
          <label className="text-xs font-semibold text-gray-700 block mb-1">Jabatan (opsional)</label>
          <input className={INPUT} value={form.jabatan} onChange={(e) => set("jabatan", e.target.value)} placeholder="mis. Tata Usaha" />
        </div>
        <div>
          <label className="text-xs font-semibold text-gray-700 block mb-1">
            Password {id && <span className="font-normal text-gray-400">(kosongkan jika tidak diubah)</span>}
          </label>
          <input type="password" className={INPUT} value={form.password} onChange={(e) => set("password", e.target.value)} required={!id} minLength={id && !form.password ? undefined : 8} autoComplete="new-password" />
          <p className="text-[10px] text-gray-400 mt-1">Minimal 8 karakter.</p>
        </div>
        <label className="flex items-center gap-2 text-xs text-gray-700">
          <input type="checkbox" checked={form.aktif} onChange={(e) => set("aktif", e.target.checked)} /> Akun aktif
        </label>
        {error && <p className="text-xs text-red-600">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="text-xs font-semibold text-gray-500 px-3 py-2">Batal</button>
          <button disabled={proses} className="bg-[#1e3a8a] hover:bg-blue-900 disabled:opacity-60 text-white text-xs font-semibold px-4 py-2 rounded-md">
            {proses ? "Menyimpan..." : "Simpan"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ModalKode({ onClose, onBuat }: { onClose: () => void; onBuat: (k: KodePengawasItem) => void }) {
  const [nama, setNama] = useState("");
  const [keterangan, setKeterangan] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [proses, setProses] = useState(false);

  async function kirim(e: React.SyntheticEvent) {
    e.preventDefault();
    setError(null);
    setProses(true);
    try {
      onBuat(await buatKodePengawas(nama.trim(), keterangan.trim()));
    } catch (err) {
      setError((err as Error).message);
      setProses(false);
    }
  }

  return (
    <Modal judul="Buat Kode Pengawas" onClose={onClose}>
      <form onSubmit={kirim} className="space-y-3">
        <div>
          <label className="text-xs font-semibold text-gray-700 block mb-1">Nama Pengawas</label>
          <input className={INPUT} value={nama} onChange={(e) => setNama(e.target.value)} required autoFocus />
        </div>
        <div>
          <label className="text-xs font-semibold text-gray-700 block mb-1">Instansi / Keperluan (opsional)</label>
          <input className={INPUT} value={keterangan} onChange={(e) => setKeterangan(e.target.value)} placeholder="mis. Pengawas Dinas Pendidikan" />
        </div>
        <p className="text-[11px] text-gray-500 bg-amber-50 border border-amber-200 rounded-md p-3">
          Kode berlaku <b>24 jam</b> sejak dibuat dan hanya bisa melihat data (tidak bisa mengubah).
        </p>
        {error && <p className="text-xs text-red-600">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="text-xs font-semibold text-gray-500 px-3 py-2">Batal</button>
          <button disabled={proses || !nama.trim()} className="bg-[#1e3a8a] hover:bg-blue-900 disabled:opacity-60 text-white text-xs font-semibold px-4 py-2 rounded-md">
            {proses ? "Membuat..." : "Buat Kode"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ModalKodeBaru({ k, onClose }: { k: KodePengawasItem; onClose: () => void }) {
  const [tersalin, setTersalin] = useState(false);
  return (
    <Modal judul="Kode Pengawas Dibuat" onClose={onClose}>
      <p className="text-xs text-gray-600 mb-3">Berikan kode ini kepada <b>{k.nama}</b>. Berlaku sampai {waktu(k.kedaluwarsa)}.</p>
      <div className="bg-gray-50 border-2 border-dashed border-gray-300 rounded-lg py-5 text-center">
        <span className="font-mono text-2xl font-bold tracking-widest text-[#1e3a8a]">{k.kode}</span>
      </div>
      <div className="flex justify-end gap-2 pt-4">
        <button
          onClick={() => { navigator.clipboard?.writeText(k.kode); setTersalin(true); }}
          className="border border-gray-300 text-gray-700 text-xs font-semibold px-4 py-2 rounded-md hover:bg-gray-50"
        >
          {tersalin ? "Tersalin ✓" : "Salin Kode"}
        </button>
        <button onClick={onClose} className="bg-[#1e3a8a] hover:bg-blue-900 text-white text-xs font-semibold px-4 py-2 rounded-md">Selesai</button>
      </div>
    </Modal>
  );
}
