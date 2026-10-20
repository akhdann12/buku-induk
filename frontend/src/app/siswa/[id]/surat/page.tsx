"use client";

import { useEffect, useState, use as usePromise } from "react";
import Link from "next/link";
import { ArrowLeft, Printer, FileSpreadsheet } from "lucide-react";
import KopSurat from "@/components/print/KopSurat";
import { getSiswaById, getPengaturan } from "@/lib/api";
import { KOP } from "@/lib/kopSekolah";
import { PengaturanSekolah, PENGATURAN_DEFAULT } from "@/lib/pengaturan";
import { biodataRows, detailKeluar, matriksNilai, namaOrangTuaWali, orangTuaRows, tanggalIndonesia, unduhPaketExcel } from "@/lib/paketSiswa";
import { tahunAjaranSekarang } from "@/lib/tahunAjaran";
import { Siswa } from "@/types/siswa";

/** Alasan disambung ke dalam kalimat, jadi huruf pertamanya dikecilkan ("Alasan keluarga" -> "alasan keluarga"). */
const awalKecil = (t: string) => (t ? t.charAt(0).toLowerCase() + t.slice(1) : t);

const FONT = "'Times New Roman', Times, 'Liberation Serif', serif";

function Baris({ label, nilai }: { label: string; nilai: string }) {
  return (
    <tr>
      <td style={{ width: "46mm", verticalAlign: "top", padding: "1px 0" }}>{label}</td>
      <td style={{ width: "4mm", verticalAlign: "top" }}>:</td>
      <td style={{ verticalAlign: "top", fontWeight: 700 }}>{nilai || "-"}</td>
    </tr>
  );
}

export default function SuratKeluarPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = usePromise(params);
  const [siswa, setSiswa] = useState<Siswa | null>(null);
  const [pengaturan, setPengaturan] = useState<PengaturanSekolah>(PENGATURAN_DEFAULT);
  const [loading, setLoading] = useState(true);
  const [nomor, setNomor] = useState("");
  const kunciNomor = `buku-induk:nomor-surat:${id}`;

  useEffect(() => {
    Promise.all([getSiswaById(id), getPengaturan()])
      .then(([s, p]) => {
        setSiswa(s);
        setPengaturan(p);
      })
      .finally(() => setLoading(false));
    const t = setTimeout(() => {
      try {
        setNomor(window.localStorage.getItem(kunciNomor) ?? "");
      } catch {
        /* abaikan */
      }
    }, 0);
    return () => clearTimeout(t);
  }, [id, kunciNomor]);

  function ubahNomor(v: string) {
    setNomor(v);
    try {
      window.localStorage.setItem(kunciNomor, v);
    } catch {
      /* abaikan */
    }
  }

  if (loading) return <div className="p-6 text-sm text-gray-400">Memuat...</div>;
  if (!siswa) return <div className="p-6 text-sm text-gray-500">Siswa tidak ditemukan.</div>;
  if (siswa.status !== "pindah" && siswa.status !== "dikeluarkan") {
    return (
      <div className="p-6 text-sm text-gray-600">
        Siswa ini tidak berstatus pindah atau dikeluarkan, jadi tidak ada surat yang bisa dibuat.{" "}
        <Link href="/siswa" className="text-blue-700 underline">
          Kembali
        </Link>
      </div>
    );
  }

  const s = siswa;
  const d = detailKeluar(s);
  const pindah = d.jenis === "pindah";
  const tglSurat = tanggalIndonesia(d.tanggal);
  const ta = tahunAjaranSekarang(d.tanggal ? new Date(d.tanggal) : new Date()).label.replace(/^T\.A\.\s*/, "");
  const nilai = matriksNilai(s);
  const kepsek = pengaturan.kepalaSekolah || "";
  const nomorTampil = nomor || "........../........../........../" + new Date().getFullYear();

  const judul = pindah ? "SURAT KETERANGAN PINDAH SEKOLAH" : "SURAT KETERANGAN PENGELUARAN SISWA";

  return (
    <div className="bg-gray-200 min-h-screen">
      <div className="no-print sticky top-0 bg-white border-b border-gray-200 px-6 py-3 flex flex-wrap items-center justify-between gap-3 z-20">
        <Link href="/siswa" className="flex items-center gap-2 text-xs font-semibold text-gray-600 hover:text-gray-900">
          <ArrowLeft size={14} /> Kembali ke Data Siswa
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-xs text-gray-600 flex items-center gap-2">
            Nomor surat
            <input
              value={nomor}
              onChange={(e) => ubahNomor(e.target.value)}
              placeholder="mis. 421.3/045/SMK-KSG/2026"
              className="border border-gray-300 rounded-md px-2 py-1.5 text-xs w-64 text-gray-900"
            />
          </label>
          <button
            onClick={() => unduhPaketExcel(s, kepsek)}
            className="flex items-center gap-2 text-xs font-semibold text-green-800 bg-green-50 border border-green-300 hover:bg-green-100 px-3 py-2 rounded-md"
          >
            <FileSpreadsheet size={14} /> Unduh Data Siswa (Excel)
          </button>
          <button onClick={() => window.print()} className="flex items-center gap-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 px-4 py-2 rounded-md">
            <Printer size={14} /> Cetak / Simpan PDF
          </button>
        </div>
      </div>

      <style>{`
        @page { size: A4; margin: 0; }
        @media print { html, body { background: white; } .halaman-surat { margin: 0 !important; box-shadow: none !important; } }
        .halaman-surat { page-break-after: always; break-after: page; }
        .halaman-surat:last-of-type { page-break-after: auto; break-after: auto; }
      `}</style>

      {/* ============ HALAMAN 1: SURAT ============ */}
      <div
        className="halaman-surat bg-white text-black mx-auto my-6 shadow-lg print-page"
        style={{ width: "210mm", minHeight: "297mm", padding: "12mm 18mm 14mm", fontFamily: FONT, fontSize: "12pt", lineHeight: 1.45 }}
      >
        <KopSurat />

        <h1 style={{ textAlign: "center", fontWeight: 700, fontSize: "14pt", textDecoration: "underline", marginTop: "6mm", marginBottom: 0 }}>{judul}</h1>
        <p style={{ textAlign: "center", marginTop: "1mm", marginBottom: "6mm" }}>Nomor: {nomorTampil}</p>

        <p style={{ textAlign: "justify", textIndent: "12mm" }}>
          Yang bertanda tangan di bawah ini, Kepala {KOP.sekolah.replace("SMK KOSGORO", "SMK Kosgoro").replace("KOTA BOGOR", "Kota Bogor")}, menerangkan dengan sebenarnya bahwa:
        </p>

        <table style={{ margin: "3mm 0 3mm 12mm", fontSize: "12pt", borderCollapse: "collapse" }}>
          <tbody>
            <Baris label="Nama" nilai={s.namaLengkap} />
            <Baris label="NISN" nilai={s.nisn} />
            <Baris label="Nomor Induk Siswa" nilai={s.nomorInduk} />
            <Baris label="Tempat, Tanggal Lahir" nilai={[s.tempatLahir, tanggalIndonesia(s.tanggalLahir)].filter(Boolean).join(", ")} />
            <Baris label="Jenis Kelamin" nilai={s.jenisKelamin} />
            <Baris label="Jurusan / Kelas" nilai={[s.jurusan, d.kelas].filter(Boolean).join(" / ")} />
            <Baris label="Tahun Masuk" nilai={s.tahunMasuk ? String(s.tahunMasuk) : ""} />
            <Baris label="Nama Orang Tua / Wali" nilai={namaOrangTuaWali(s)} />
            <Baris label="Alamat" nilai={s.alamat} />
          </tbody>
        </table>

        {pindah ? (
          <>
            <p style={{ textAlign: "justify", textIndent: "12mm" }}>
              adalah benar siswa {KOP.sekolah.replace("SMK KOSGORO", "SMK Kosgoro").replace("KOTA BOGOR", "Kota Bogor")} yang terdaftar pada Tahun Pelajaran {ta}, dan dengan ini dinyatakan{" "}
              <b>PINDAH</b> ke <b>{d.tujuan || "........................................"}</b>
              {d.alamatTujuan ? <> yang beralamat di {d.alamatTujuan}</> : null}, terhitung mulai tanggal <b>{tglSurat}</b>, dengan alasan {awalKecil(d.alasan) || "........................................"}.
            </p>
            <p style={{ textAlign: "justify", textIndent: "12mm" }}>
              Data peserta didik beserta riwayat nilai selama bersekolah di sekolah kami terlampir pada surat ini, dan dapat digunakan oleh sekolah tujuan sebagai bahan
              pertimbangan penerimaan.
            </p>
          </>
        ) : (
          <>
            <p style={{ textAlign: "justify", textIndent: "12mm" }}>
              adalah benar siswa {KOP.sekolah.replace("SMK KOSGORO", "SMK Kosgoro").replace("KOTA BOGOR", "Kota Bogor")} yang terdaftar pada Tahun Pelajaran {ta}, dan terhitung mulai tanggal <b>{tglSurat}</b>{" "}
              <b>DIKELUARKAN</b> dari sekolah kami dengan alasan: {awalKecil(d.alasan) || "........................................"}.
            </p>
            <p style={{ textAlign: "justify", textIndent: "12mm" }}>
              Keputusan ini telah diketahui oleh Wakil Kepala Sekolah Bidang Kesiswaan dan disetujui oleh Kepala Sekolah. Data peserta didik beserta riwayat nilai selama
              bersekolah terlampir pada surat ini dan diserahkan kepada orang tua / wali untuk keperluan administrasi pendaftaran di sekolah lain.
            </p>
          </>
        )}

        <p style={{ textAlign: "justify", textIndent: "12mm" }}>Demikian surat keterangan ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya.</p>

        <div style={{ display: "flex", justifyContent: "space-between", marginTop: "10mm", fontSize: "12pt" }}>
          <div style={{ width: "72mm", textAlign: "center" }}>
            <p style={{ margin: 0 }}>&nbsp;</p>
            <p style={{ margin: 0 }}>Mengetahui,</p>
            <p style={{ margin: 0 }}>Wakil Kepala Sekolah</p>
            <p style={{ margin: 0 }}>Bidang Kesiswaan</p>
            <div style={{ height: "24mm" }} />
            <p style={{ margin: 0 }}>(................................................)</p>
          </div>
          <div style={{ width: "72mm", textAlign: "center" }}>
            <p style={{ margin: 0 }}>
              {KOP.kota}, {tglSurat}
            </p>
            <p style={{ margin: 0 }}>Kepala Sekolah,</p>
            <p style={{ margin: 0 }}>&nbsp;</p>
            <div style={{ height: "24mm" }} />
            <p style={{ margin: 0, fontWeight: 700, textDecoration: "underline" }}>{kepsek || "................................................"}</p>
            <p style={{ margin: 0 }}>NIP. {pengaturan.nipKepsek || "........................"}</p>
          </div>
        </div>
      </div>

      {/* ============ HALAMAN 2: LAMPIRAN DATA SISWA ============ */}
      <div
        className="halaman-surat bg-white text-black mx-auto my-6 shadow-lg print-page"
        style={{ width: "210mm", minHeight: "297mm", padding: "12mm 18mm 14mm", fontFamily: FONT, fontSize: "11pt", lineHeight: 1.35 }}
      >
        <KopSurat />
        <h2 style={{ textAlign: "center", fontWeight: 700, fontSize: "13pt", textDecoration: "underline", margin: "5mm 0 1mm" }}>LAMPIRAN DATA PESERTA DIDIK</h2>
        <p style={{ textAlign: "center", marginBottom: "5mm" }}>
          {pindah ? `Untuk keperluan pindah ke ${d.tujuan || "sekolah tujuan"}` : "Untuk keperluan pendaftaran di sekolah lain"} &mdash; Nomor: {nomorTampil}
        </p>

        <h3 style={{ fontWeight: 700, margin: "0 0 1mm" }}>A. Biodata</h3>
        <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: "4mm" }}>
          <tbody>
            {biodataRows(s).map(([k, v]) => (
              <tr key={k}>
                <td style={{ width: "50mm", padding: "1px 0", verticalAlign: "top" }}>{k}</td>
                <td style={{ width: "4mm", verticalAlign: "top" }}>:</td>
                <td style={{ verticalAlign: "top" }}>{v || "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <h3 style={{ fontWeight: 700, margin: "0 0 1mm" }}>B. Orang Tua / Wali</h3>
        <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: "4mm", border: "1px solid #000" }}>
          <thead>
            <tr>
              {["Hubungan", "Nama", "Pekerjaan", "Alamat"].map((h) => (
                <th key={h} style={{ border: "1px solid #000", padding: "2px 4px", textAlign: "left", background: "#f1f1f1" }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {orangTuaRows(s).map((o) => (
              <tr key={o.peran}>
                {[o.peran, o.nama, o.pekerjaan, o.alamat].map((v, i) => (
                  <td key={i} style={{ border: "1px solid #000", padding: "2px 4px", verticalAlign: "top" }}>
                    {v || "-"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>

        <h3 style={{ fontWeight: 700, margin: "0 0 1mm" }}>C. Riwayat Nilai</h3>
        {nilai.mapel.length === 0 ? (
          <p style={{ fontStyle: "italic" }}>Belum ada data nilai yang tercatat di buku induk.</p>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse", border: "1px solid #000", fontSize: "10pt" }}>
            <thead>
              <tr>
                <th style={{ border: "1px solid #000", padding: "2px 4px", textAlign: "left", background: "#f1f1f1" }}>Mata Pelajaran</th>
                {[1, 2, 3, 4, 5, 6].map((k) => (
                  <th key={k} style={{ border: "1px solid #000", padding: "2px 4px", background: "#f1f1f1", width: "13mm" }}>
                    Smt {k}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {nilai.mapel.map((m) => (
                <tr key={m}>
                  <td style={{ border: "1px solid #000", padding: "1px 4px" }}>{m}</td>
                  {[1, 2, 3, 4, 5, 6].map((k) => (
                    <td key={k} style={{ border: "1px solid #000", padding: "1px 4px", textAlign: "center" }}>
                      {nilai.sel[m][k] ?? ""}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <p style={{ fontSize: "9pt", marginTop: "6mm", color: "#444" }}>Dicetak dari SIM Buku Induk {KOP.sekolah.replace("SMK KOSGORO", "SMK Kosgoro").replace("KOTA BOGOR", "Kota Bogor")}.</p>
      </div>
    </div>
  );
}
