"use client";

import { useEffect, useMemo, useState } from "react";
import type { Siswa } from "@/types/siswa";
import { Tingkat, templateMapelUntukTingkat } from "@/lib/templateMapel";
import { buatBarisTemplate, mapelSemuaSemester, mapelTersimpan, norm } from "@/lib/nilaiTools";
import { unduhExcelBanyakSheet } from "@/lib/parseExcelFile";
import { getTemplateTersimpan, simpanTemplateTersimpan } from "@/lib/api";
import { kunciTemplate, PetaTemplate, rekomendasiTemplate } from "@/lib/templateTersimpan";

interface Item {
  nama: string;
  aktif: boolean;
  manual: boolean;
}

/**
 * Popup sebelum unduh template: guru memastikan daftar mata pelajaran (centang / hapus / tambah).
 * Template yang diunduh sudah berisi seluruh siswa kelas itu, tinggal isi nilai lalu impor.
 */
export default function TemplateMapelModal({
  angkatan,
  tingkat,
  jurusan,
  semesterNo,
  siswaKelas,
  onClose,
}: {
  angkatan: number;
  tingkat: Tingkat;
  jurusan: string;
  semesterNo: number;
  siswaKelas: Siswa[];
  onClose: () => void;
}) {
  const standar = useMemo(() => templateMapelUntukTingkat(tingkat).flatMap((k) => k.mapel), [tingkat]);
  const tersimpan = useMemo(() => mapelTersimpan(siswaKelas, semesterNo), [siswaKelas, semesterNo]);

  const [items, setItems] = useState<Item[]>(() => (tersimpan.length > 0 ? tersimpan : standar).map((nama) => ({ nama, aktif: true, manual: false })));
  const [baru, setBaru] = useState("");
  const [peta, setPeta] = useState<PetaTemplate>({});
  const [sumberAwal, setSumberAwal] = useState<string>(tersimpan.length > 0 ? "Diambil dari nilai semester ini yang sudah ada di sistem." : "");
  const [disentuh, setDisentuh] = useState(false);

  const kunci = kunciTemplate(angkatan, tingkat, jurusan, semesterNo);
  const rekomendasi = useMemo(() => rekomendasiTemplate(peta, { angkatan, tingkat, jurusan, semester: semesterNo }), [peta, angkatan, tingkat, jurusan, semesterNo]);

  // Template yang pernah disimpan untuk kelas + semester ini dipakai lagi; kalau belum ada, tetap pakai daftar awal
  useEffect(() => {
    let batal = false;
    getTemplateTersimpan().then((semua) => {
      if (batal) return;
      setPeta(semua);
      const sendiri = semua[kunci];
      if (sendiri && !disentuh) {
        setItems(sendiri.mapel.map((nama) => ({ nama, aktif: true, manual: false })));
        setSumberAwal("Memakai susunan mapel yang tersimpan terakhir untuk kelas dan semester ini.");
      }
    });
    return () => {
      batal = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kunci]);

  function pakaiRekomendasi(t: { mapel: string[]; tingkat: string; jurusan: string; semester: number; angkatan: number }) {
    setItems(t.mapel.map((nama) => ({ nama, aktif: true, manual: false })));
    setSumberAwal(`Memakai template ${t.tingkat} ${t.jurusan} · Semester ${t.semester} (Angkatan ${String(t.angkatan).slice(-2)}). Silakan sesuaikan kalau perlu.`);
    setDisentuh(true);
  }

  const sudahAda = useMemo(() => new Set(items.map((i) => norm(i.nama))), [items]);
  const saran = useMemo(() => {
    const kandidat = [...standar, ...mapelSemuaSemester(siswaKelas)];
    const unik = new Map<string, string>();
    for (const k of kandidat) if (!sudahAda.has(norm(k)) && !unik.has(norm(k))) unik.set(norm(k), k);
    return Array.from(unik.values());
  }, [standar, siswaKelas, sudahAda]);

  function tambah(nama: string) {
    const bersih = nama.trim();
    if (!bersih || sudahAda.has(norm(bersih))) return;
    setDisentuh(true);
    setItems((l) => [...l, { nama: bersih, aktif: true, manual: true }]);
    setBaru("");
  }

  const terpilih = items.filter((i) => i.aktif).map((i) => i.nama);

  async function unduh() {
    if (terpilih.length === 0) return;
    // Simpan susunan ini supaya bisa direkomendasikan ke kelas lain di tingkat yang sama
    try {
      await simpanTemplateTersimpan(kunci, { angkatan, tingkat, jurusan, semester: semesterNo, mapel: terpilih });
    } catch {
      /* gagal menyimpan rekomendasi tidak boleh menghalangi unduhan */
    }
    const headers = ["NISN", "Nama Peserta Didik", ...terpilih];
    const rows = buatBarisTemplate(siswaKelas, semesterNo, terpilih);
    const petunjuk = [
      `Template nilai Angkatan ${String(angkatan).slice(-2)} · Kelas ${tingkat} ${jurusan} · Semester ${semesterNo}`,
      "1. Isi nilai di kolom mata pelajaran pada sheet 'Template' (angka 0-100).",
      "2. Jangan ubah kolom NISN dan Nama Peserta Didik, serta jangan mengubah nama kolom.",
      "3. Mapel yang memang tidak ada untuk siswa tertentu boleh dikosongkan.",
      "4. Simpan file, lalu unggah lewat menu Import Nilai (pilih angkatan, kelas, dan semester yang sama).",
    ].map((t) => ({ Petunjuk: t }));
    unduhExcelBanyakSheet(
      `Template_Nilai_Angkatan_${angkatan}_${tingkat}_${jurusan.replaceAll(" ", "_")}_Semester_${semesterNo}.xlsx`,
      [
        { nama: "Template", headers, rows, lebar: [14, 34, ...terpilih.map(() => 16)] },
        { nama: "Petunjuk", headers: ["Petunjuk"], rows: petunjuk, lebar: [100] },
      ]
    );
    onClose();
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 shrink-0">
          <div>
            <h2 className="font-bold text-gray-900">Mata Pelajaran di Template</h2>
            <p className="text-[11px] text-gray-500 mt-0.5">
              Angkatan {String(angkatan).slice(-2)} · Kelas {tingkat} {jurusan} · Semester {semesterNo} · {siswaKelas.length} siswa
            </p>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-400">
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <div className="px-6 py-4 overflow-y-auto flex-1 space-y-4">
          <p className="text-xs text-gray-500">
            Centang mapel yang mau dimasukkan ke template. Mapel kejuruan jurusan {jurusan} bisa ditambah manual di bawah.
          </p>
          {sumberAwal && <p className="text-[11px] text-blue-800 bg-blue-50 border border-blue-100 rounded-md px-3 py-2">{sumberAwal}</p>}

          {rekomendasi.length > 0 && (
            <div className="border border-emerald-200 bg-emerald-50 rounded-lg p-3">
              <p className="text-xs font-bold text-emerald-800 mb-2 flex items-center gap-2">
                <i className="fa-solid fa-wand-magic-sparkles" /> Rekomendasi dari kelas {tingkat} lain
              </p>
              <div className="space-y-1.5">
                {rekomendasi.map((t) => (
                  <button
                    key={`${t.angkatan}|${t.jurusan}|${t.semester}`}
                    type="button"
                    onClick={() => pakaiRekomendasi(t)}
                    className="w-full text-left bg-white hover:bg-emerald-100 border border-emerald-200 rounded-md px-3 py-2"
                  >
                    <span className="block text-xs font-semibold text-gray-800">
                      Pakai template {t.tingkat} {t.jurusan} · Semester {t.semester} · Angkatan {String(t.angkatan).slice(-2)}
                    </span>
                    <span className="block text-[11px] text-gray-500 mt-0.5 truncate">
                      {t.mapel.length} mapel: {t.mapel.slice(0, 4).join(", ")}
                      {t.mapel.length > 4 ? ", ..." : ""}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="border border-gray-100 rounded-lg divide-y divide-gray-100">
            {items.length === 0 && <p className="p-4 text-xs text-gray-400 text-center">Belum ada mata pelajaran.</p>}
            {items.map((it, i) => (
              <label key={it.nama} className="flex items-center gap-3 px-3 py-2 text-sm cursor-pointer hover:bg-gray-50">
                <input
                  type="checkbox"
                  checked={it.aktif}
                  onChange={() => {
                    setDisentuh(true);
                    setItems((l) => l.map((x, j) => (j === i ? { ...x, aktif: !x.aktif } : x)));
                  }}
                />
                <span className={`flex-1 ${it.aktif ? "text-gray-800" : "text-gray-400 line-through"}`}>{it.nama}</span>
                {it.manual && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setDisentuh(true);
                      setItems((l) => l.filter((_, j) => j !== i));
                    }}
                    className="text-gray-300 hover:text-red-500 text-xs"
                    title="Hapus"
                  >
                    <i className="fa-solid fa-trash" />
                  </button>
                )}
              </label>
            ))}
          </div>

          <div>
            <label className="text-[11px] font-medium text-gray-600 block mb-1">Tambah mata pelajaran lain</label>
            <div className="flex gap-2">
              <input
                value={baru}
                onChange={(e) => setBaru(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    tambah(baru);
                  }
                }}
                placeholder="mis. Pemrograman Web dan Perangkat Bergerak"
                className="flex-1 text-sm border border-gray-300 rounded-md px-3 py-2"
              />
              <button
                type="button"
                onClick={() => tambah(baru)}
                disabled={!baru.trim()}
                className="bg-gray-100 hover:bg-gray-200 disabled:opacity-50 text-gray-700 text-xs font-semibold px-4 rounded-md"
              >
                Tambah
              </button>
            </div>
            {saran.length > 0 && (
              <div className="mt-3">
                <p className="text-[11px] text-gray-500 mb-1.5">Saran (klik untuk menambah):</p>
                <div className="flex flex-wrap gap-1.5">
                  {saran.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => tambah(s)}
                      className="text-[11px] text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-100 rounded-full px-2.5 py-1"
                    >
                      + {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="px-6 py-4 border-t border-gray-200 flex justify-between items-center shrink-0">
          <p className="text-xs text-gray-500">
            {terpilih.length} mapel · {siswaKelas.length} siswa
          </p>
          <button
            onClick={unduh}
            disabled={terpilih.length === 0 || siswaKelas.length === 0}
            className="bg-[#1e3a8a] hover:bg-blue-900 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-md flex items-center gap-2"
          >
            <i className="fa-solid fa-file-arrow-down" /> Unduh Template
          </button>
        </div>
      </div>
    </div>
  );
}
