"use client";

import { useEffect, useState, use as usePromise } from "react";
import Link from "next/link";
import { getSiswaById } from "@/lib/api";
import { Siswa } from "@/types/siswa";
import { Printer, ArrowLeft } from "lucide-react";
import { tingkatDariKelas } from "@/lib/templateMapel";

function fmtTanggal(iso: string) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" });
}

// Baris "label : nilai" dengan garis putus-putus seperti formulir fisik.
function Field({ no, label, value, suffix }: { no?: string; label: string; value: string; suffix?: string }) {
  return (
    <div className="flex text-[11px] leading-5 gap-1 mb-0.5">
      {no && <span className="w-4 shrink-0">{no}.</span>}
      <span className="w-[195px] shrink-0">{label}</span>
      <span className="shrink-0">:</span>
      <span className="flex-1 border-b border-dotted border-black px-1 min-h-[16px]">
        {value}
        {suffix}
      </span>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="text-[12px] font-bold mt-3 mb-1.5">{children}</h2>;
}

function PhotoBlock() {
  return (
    <div className="flex flex-col items-center text-center text-[8px] leading-tight px-1">
      <div className="w-[76px] h-[96px] border border-black flex items-center justify-center text-[9px] text-gray-500 mb-1">
        Pas Photo
        <br />
        3 x 4
      </div>
      <p className="mb-2">
        Cap tiga jari tengah tangan kiri di atas pas photo bagian bawah waktu diterima di sekolah
      </p>
      <p className="mb-1">tanda tangan siswa</p>
      <p>(………………………)</p>
    </div>
  );
}

export default function CetakSiswaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = usePromise(params);
  const [siswa, setSiswa] = useState<Siswa | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getSiswaById(id).then((s) => {
      setSiswa(s);
      setLoading(false);
    });
  }, [id]);

  if (loading) return <div className="p-6 text-sm text-gray-400">Memuat...</div>;
  if (!siswa) return <div className="p-6 text-sm text-gray-500">Siswa tidak ditemukan.</div>;

  const s = siswa;
  const waliLakiLaki = /ayah|paman|kakek|om/i.test(s.wali.hubungan) || !s.wali.hubungan;
  const kehadiranPerKelas = groupKehadiranByKelas(s.kehadiran);

  const nilaiUrut = [...s.nilai].sort((a, b) => {
    const rank = (kelas: string) => {
      const t = tingkatDariKelas(kelas);
      return t === "X" ? 0 : t === "XI" ? 1 : t === "XII" ? 2 : 3;
    };
    return a.tahunAjaran.localeCompare(b.tahunAjaran) || rank(a.kelas) - rank(b.kelas) || a.semester.localeCompare(b.semester);
  });

  return (
    <div className="bg-gray-200 min-h-screen">
      <div className="no-print sticky top-0 bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between z-20">
        <Link href={`/siswa/${s.id}`} className="flex items-center gap-2 text-xs font-semibold text-gray-600 hover:text-gray-900">
          <ArrowLeft size={14} /> Kembali ke data siswa
        </Link>
        <button
          onClick={() => window.print()}
          className="flex items-center gap-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 px-4 py-2 rounded-md"
        >
          <Printer size={14} /> Cetak / Simpan PDF
        </button>
      </div>

      <style>{`
        @page { size: A4; margin: 14mm 12mm; }
        @media print {
          html, body { background: white; }
        }
      `}</style>

      {/* ==================== HALAMAN 1 ==================== */}
      <div className="print-page bg-white text-black mx-auto my-6 shadow-lg" style={{ width: "210mm", minHeight: "297mm", padding: "14mm 12mm", fontFamily: "Arial, Helvetica, sans-serif" }}>
        <div className="flex items-start justify-between mb-2">
          <div className="border border-black text-center text-[9px] px-2 py-1 w-20">
            <p className="font-bold">No. Urut</p>
            <p className="mt-1">{s.noUrut || "\u00A0"}</p>
          </div>
          <div className="flex-1 text-center">
            <h1 className="font-bold text-[15px] tracking-wide">LEMBAR BUKU INDUK PESERTA DIDIK SMK</h1>
            <p className="text-[11px] mt-2">
              Nomor Induk / NISN :{" "}
              <span className="border-b border-dotted border-black px-2">
                {s.nomorInduk} {s.nisn && `/ ${s.nisn}`}
              </span>
            </p>
          </div>
          <div className="w-20" />
        </div>

        <div className="flex gap-3 mt-4">
          <div className="w-[90px] shrink-0">
            <PhotoBlock />
          </div>

          <div className="flex-1">
            <SectionTitle>A. KETERANGAN PRIBADI SISWA</SectionTitle>
            <Field no="1" label="Nama lengkap" value={s.namaLengkap} />
            <Field no="2" label="Nama Panggilan" value={s.namaPanggilan} />
            <Field no="3" label="Jenis Kelamin" value={s.jenisKelamin} />
            <Field no="4" label="Tempat dan tanggal lahir" value={[s.tempatLahir, fmtTanggal(s.tanggalLahir)].filter(Boolean).join(", ")} />
            <Field no="5" label="Agama" value={s.agama} />
            <Field no="6" label="Kewarganegaraan" value={s.kewarganegaraan} />
            <Field no="7" label="Anak ke" value={s.anakKe} />
            <Field
              no="8"
              label="Jumlah saudara"
              value={`Kandung ${s.jumlahSaudaraKandung || "….."} orang, Tiri ${s.jumlahSaudaraTiri || "….."} orang, Angkat ${s.jumlahSaudaraAngkat || "….."} orang`}
            />
            <Field no="9" label="Anak yatim/piatu/yatim piatu" value={s.statusYatimPiatu} />
            <Field no="10" label="Bahasa sehari-hari di rumah" value={s.bahasaSehariHari} />
          </div>
        </div>

        <div className="flex gap-3 mt-2">
          <div className="w-[90px] shrink-0">
            <PhotoBlock />
          </div>
          <div className="flex-1">
            <SectionTitle>B. KETERANGAN TEMPAT TINGGAL SISWA</SectionTitle>
            <Field no="11" label="Alamat Peserta Didik" value={s.alamat} />
            <div className="flex text-[11px] leading-5 gap-1 mb-0.5">
              <span className="w-4 shrink-0" />
              <span className="w-[195px] shrink-0" />
              <span className="shrink-0" />
              <span className="flex-1 border-b border-dotted border-black px-1 min-h-[16px] text-right">
                No. Telepon {s.noTelepon}
              </span>
            </div>
            <Field no="12" label="Selama bersekolah tinggal dengan" value={s.tinggalDengan} />
            <Field no="13" label="Jarak dari tempat tinggal ke sekolah" value={s.jarakKeSekolah} />
            <Field no="14" label="Ke sekolah dengan kendaraan / jalan kaki" value={s.transportasi} />

            <SectionTitle>C. KETERANGAN JASMANI DAN KESEHATAN SISWA</SectionTitle>
            <Field
              no="15"
              label="Berat badan diterima/keluar"
              value={`${s.beratBadanMasuk || "….."} kg / ${s.beratBadanKeluar || "….."} kg`}
            />
            <Field
              no="16"
              label="Tinggi badan diterima/keluar"
              value={`${s.tinggiBadanMasuk || "….."} cm / ${s.tinggiBadanKeluar || "….."} cm`}
            />
            <Field no="17" label="Golongan darah" value={s.golonganDarah} />
          </div>
        </div>

        <p className="text-[11px] mt-1 mb-1">18. Penyakit yang pernah diderita (sakit berat yang memerlukan perawatan khusus) :</p>
        <table className="w-full border border-black text-[10px] mb-2">
          <thead>
            <tr className="border-b border-black">
              <th className="border-r border-black py-1 w-8">No.</th>
              <th className="border-r border-black py-1">Jenis Penyakit</th>
              <th className="border-r border-black py-1 w-16">Kelas</th>
              <th className="border-r border-black py-1 w-16">Tahun</th>
              <th className="border-r border-black py-1 w-20">Lama Sakit</th>
              <th className="py-1">Keterangan</th>
            </tr>
          </thead>
          <tbody>
            {(s.riwayatPenyakit.length > 0 ? s.riwayatPenyakit : [null, null]).map((p, i) => (
              <tr key={i} className="border-t border-black">
                <td className="border-r border-black text-center py-1">{i + 1}</td>
                <td className="border-r border-black py-1 px-1">{p?.jenisPenyakit ?? ""}</td>
                <td className="border-r border-black text-center py-1">{p?.kelas ?? ""}</td>
                <td className="border-r border-black text-center py-1">{p?.tahun ?? ""}</td>
                <td className="border-r border-black text-center py-1">{p?.lamaSakit ?? ""}</td>
                <td className="py-1 px-1">{p?.keterangan ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <Field no="19" label="Kelainan jasmaniah / lainnya" value={s.kelainanJasmani} />

        <div className="flex gap-3 mt-2">
          <div className="w-[90px] shrink-0">
            <PhotoBlock />
          </div>
          <div className="flex-1">
            <SectionTitle>D. KETERANGAN TENTANG PENDIDIKAN SEBELUMNYA</SectionTitle>
            <Field no="20" label="Diterima di sekolah ini sebagai siswa baru tanggal" value={fmtTanggal(s.tanggalDiterimaBaru)} />
            <Field label="Asal SMP/MTs" value={s.asalSmp} />
            <Field label="Tanggal dan No. Ijazah" value={s.tanggalNoIjazahSmp} />
            <Field label="Tahun & No. SKHUN" value={s.tahunNoSkhun} />
            <Field
              no="21"
              label="Diterima di sekolah ini sebagai siswa pindahan pada tanggal"
              value={s.diterimaSebagaiPindahan ? fmtTanggal(s.tanggalDiterimaPindahan) : ""}
            />
            <Field label="Di kelas" value={s.diKelasPindahan} />
            <Field label="Dari SMA/MA/SMK" value={s.dariSekolahPindahan} />
            <Field label="Asal SMP/MTs" value={s.asalSmpPindahan} />
            <Field label="Tanggal dan No. Ijazah SMP/MTs" value={s.tanggalNoIjazahSmpPindahan} />
            <Field label="Tahun & No. SKHUN" value={s.tahunNoSkhunPindahan} />
            <Field label="Alasan pindah ke sekolah ini" value={s.alasanPindahMasuk} />
          </div>
        </div>

        <div className="flex gap-3 mt-2">
          <div className="w-[90px] shrink-0">
            <PhotoBlock />
          </div>
          <div className="flex-1">
            <SectionTitle>E. KETERANGAN TENTANG ORANG TUA KANDUNG</SectionTitle>
            <p className="text-[11px] mb-1">22. Data orang tua kandung</p>
            <table className="w-full border border-black text-[10px]">
              <thead>
                <tr className="border-b border-black">
                  <th className="border-r border-black py-1 w-40"></th>
                  <th className="border-r border-black py-1">Ayah</th>
                  <th className="py-1">Ibu</th>
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    ["Nama", "nama"],
                    ["Tempat & tanggal lahir", "ttl"],
                    ["Kewarganegaraan", "kewarganegaraan"],
                    ["Pendidikan tertinggi", "pendidikanTertinggi"],
                    ["Pekerjaan", "pekerjaan"],
                    ["Penghasilan/bulan/tahun", "penghasilan"],
                    ["Alamat", "alamat"],
                  ] as const
                ).map(([label, key]) => (
                  <tr key={key} className="border-t border-black align-top">
                    <td className="border-r border-black py-1 px-1 font-medium">{label}</td>
                    <td className="border-r border-black py-1 px-1">
                      {key === "ttl" ? [s.ayah.tempatLahir, fmtTanggal(s.ayah.tanggalLahir)].filter(Boolean).join(", ") : s.ayah[key as keyof typeof s.ayah]}
                    </td>
                    <td className="py-1 px-1">
                      {key === "ttl" ? [s.ibu.tempatLahir, fmtTanggal(s.ibu.tanggalLahir)].filter(Boolean).join(", ") : s.ibu[key as keyof typeof s.ibu]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <p className="text-center text-[10px] mt-4">1</p>
      </div>

      {/* ==================== HALAMAN 2 ==================== */}
      <div className="print-page bg-white text-black mx-auto my-6 shadow-lg" style={{ width: "210mm", minHeight: "297mm", padding: "14mm 12mm", fontFamily: "Arial, Helvetica, sans-serif" }}>
        <SectionTitle>F. KETERANGAN TENTANG WALI</SectionTitle>
        <p className="text-[11px] mb-1">23. Data Wali</p>
        <table className="w-full border border-black text-[10px] mb-3">
          <thead>
            <tr className="border-b border-black">
              <th className="border-r border-black py-1 w-40"></th>
              <th className="border-r border-black py-1">Laki-laki</th>
              <th className="py-1">Perempuan</th>
            </tr>
          </thead>
          <tbody>
            {(
              [
                ["Nama", "nama"],
                ["Tempat & tanggal lahir", "ttl"],
                ["Kewarganegaraan", "kewarganegaraan"],
                ["Pendidikan tertinggi", "pendidikanTertinggi"],
                ["Pekerjaan", "pekerjaan"],
                ["Penghasilan/bulan/tahun", "penghasilan"],
                ["Alamat", "alamat"],
                ["Hubungan dengan peserta didik", "hubungan"],
              ] as const
            ).map(([label, key]) => {
              const val =
                key === "ttl"
                  ? [s.wali.tempatLahir, fmtTanggal(s.wali.tanggalLahir)].filter(Boolean).join(", ")
                  : (s.wali as unknown as Record<string, string>)[key];
              return (
                <tr key={key} className="border-t border-black align-top">
                  <td className="border-r border-black py-1 px-1 font-medium">{label}</td>
                  <td className="border-r border-black py-1 px-1">{waliLakiLaki ? val : ""}</td>
                  <td className="py-1 px-1">{!waliLakiLaki ? val : ""}</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <SectionTitle>G. KETERANGAN INTELEGENSI, KEPRIBADIAN DAN PRESTASI SISWA</SectionTitle>
        <Field no="24" label="Intelegensi (IQ)" value={s.iq} suffix={s.tanggalTesIq ? ` — berdasarkan tes pada tanggal ${fmtTanggal(s.tanggalTesIq)}` : ""} />

        <p className="text-[11px] mt-2 mb-1">25. Kepribadian</p>
        <table className="w-full border border-black text-[10px] mb-3">
          <thead>
            <tr className="border-b border-black">
              <th className="border-r border-black py-1 w-8">No.</th>
              <th className="border-r border-black py-1">Aspek yang dinilai</th>
              <th className="border-r border-black py-1 w-20">Baik</th>
              <th className="border-r border-black py-1 w-20">Cukup</th>
              <th className="py-1 w-20">Kurang</th>
            </tr>
          </thead>
          <tbody>
            {s.kepribadian.map((k, i) => (
              <tr key={k.aspek} className="border-t border-black">
                <td className="border-r border-black text-center py-1">{i + 1}</td>
                <td className="border-r border-black py-1 px-1">{k.aspek}</td>
                <td className="border-r border-black text-center py-1">{k.nilai === "Baik" ? "✓" : ""}</td>
                <td className="border-r border-black text-center py-1">{k.nilai === "Cukup" ? "✓" : ""}</td>
                <td className="text-center py-1">{k.nilai === "Kurang" ? "✓" : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <p className="text-[11px] mb-1">26. Prestasi yang pernah dicapai dalam bidang :</p>
        <Field label="a. Kesenian" value={s.prestasiKesenian} />
        <Field label="b. Olahraga" value={s.prestasiOlahraga} />
        <Field label="c. Kemasyarakatan/Organisasi" value={s.prestasiKemasyarakatan} />
        <Field label="d. Pramuka" value={s.prestasiPramuka} />
        <Field label="e. Karya Tulis" value={s.prestasiKaryaTulis} />
        <Field label="f. Lainnya" value={s.prestasiLainnya} />

        <p className="text-[11px] mt-2 mb-0.5">27. Penerimaan beasiswa</p>
        {(s.beasiswa.length > 0 ? s.beasiswa : [null, null, null]).slice(0, 3).map((b, i) => (
          <div key={i} className="flex text-[11px] leading-5 gap-1 mb-0.5">
            <span className="w-[100px]">Tahun : {b?.tahun}</span>
            <span className="flex-1 border-b border-dotted border-black px-1">dari : {b?.dari}</span>
          </div>
        ))}

        <SectionTitle>H. KETERANGAN KEHADIRAN</SectionTitle>
        <p className="text-[11px] mb-1">28. Jumlah hari kehadiran tiap semester :</p>
        <table className="w-full border border-black text-[9px] mb-3">
          <thead>
            <tr className="border-b border-black">
              <th rowSpan={2} className="border-r border-black py-1">Kelas / Semester</th>
              <th colSpan={2} className="border-r border-b border-black py-1">Hadir</th>
              <th colSpan={5} className="border-r border-b border-black py-1">Tidak hadir karena</th>
              <th rowSpan={2} className="py-1">Hari Belajar Efektif</th>
            </tr>
            <tr className="border-b border-black">
              <th className="border-r border-black py-1">Jml</th>
              <th className="border-r border-black py-1">%</th>
              <th className="border-r border-black py-1">Sakit</th>
              <th className="border-r border-black py-1">Izin</th>
              <th className="border-r border-black py-1">Alpa</th>
              <th className="border-r border-black py-1">Jml</th>
              <th className="border-r border-black py-1">%</th>
            </tr>
          </thead>
          <tbody>
            {(kehadiranPerKelas.length > 0 ? kehadiranPerKelas : ["", "", "", ""]).map((row, i) =>
              typeof row === "string" ? (
                <tr key={i} className="border-t border-black">
                  <td className="border-r border-black py-1 px-1">Kelas : ……… semester {i % 2 === 0 ? 1 : 2}</td>
                  <td className="border-r border-black py-1" colSpan={7} />
                  <td className="py-1" />
                </tr>
              ) : (
                <tr key={i} className="border-t border-black">
                  <td className="border-r border-black py-1 px-1">
                    Kelas : {row.kelas} semester {row.semester}
                  </td>
                  <td className="border-r border-black text-center py-1">{row.hadirJumlah}</td>
                  <td className="border-r border-black text-center py-1">{row.hadirPersen}</td>
                  <td className="border-r border-black text-center py-1">{row.sakit}</td>
                  <td className="border-r border-black text-center py-1">{row.izin}</td>
                  <td className="border-r border-black text-center py-1">{row.alpa}</td>
                  <td className="border-r border-black text-center py-1">{row.jumlahTidakHadir}</td>
                  <td className="border-r border-black text-center py-1">{row.persenTidakHadir}</td>
                  <td className="text-center py-1">{row.hariEfektif}</td>
                </tr>
              )
            )}
          </tbody>
        </table>

        <SectionTitle>I. MENINGGALKAN SEKOLAH</SectionTitle>
        <Field no="29" label="Tamat Belajar" value={fmtTanggal(s.tamatTanggal)} suffix={s.tamatNoIjazah ? `  No. Ijazah ${s.tamatNoIjazah}` : ""} />
        <Field label="Melanjutkan sekolah ke" value={s.melanjutkanKe} />
        <Field label="Alamat" value={s.alamatLanjut} />
        <Field no="30" label="Pindah sekolah ke" value={s.pindahSekolahKe} />
        <Field label="Tanggal pindah" value={fmtTanggal(s.tanggalPindahKeluar)} suffix={s.dariKelasKeluar ? `  dari kelas ${s.dariKelasKeluar}` : ""} />
        <Field label="Alamat sekolah" value={s.alamatSekolahPindah} />
        <Field label="Alasan pindah" value={s.alasanPindahKeluar} />
        <Field no="31" label="Putus sekolah" value={fmtTanggal(s.putusSekolahTanggal)} suffix={s.putusSekolahAlasan ? `  Alasan ${s.putusSekolahAlasan}` : ""} />

        <SectionTitle>J. LAIN-LAIN</SectionTitle>
        <p className="text-[11px] mb-1">32. Catatan penting selama siswa belajar di sekolah ini</p>
        <div className="border-b border-dotted border-black min-h-[16px] text-[11px] px-1 mb-0.5">{s.catatanPenting}</div>
        <div className="border-b border-dotted border-black min-h-[16px] mb-0.5" />
        <div className="border-b border-dotted border-black min-h-[16px] mb-0.5" />

        <p className="text-center text-[10px] mt-6">2</p>
      </div>

      {/* ==================== HALAMAN RINGKASAN NILAI (satu halaman total, hemat kertas) ==================== */}
      {nilaiUrut.length > 0 && (
        <div
          className="print-page bg-white text-black mx-auto my-6 shadow-lg"
          style={{ width: "210mm", minHeight: "297mm", padding: "14mm 12mm", fontFamily: "Arial, Helvetica, sans-serif" }}
        >
          <h2 className="font-bold text-[13px] text-center mb-1">RINGKASAN NILAI AKHIR</h2>
          <p className="text-center text-[10px] mb-4">{s.namaLengkap} &mdash; NIS/NISN {s.nomorInduk}/{s.nisn}</p>

          <div className="grid grid-cols-2 gap-x-6 gap-y-4">
            {nilaiUrut.map((n) => (
              <div key={n.id}>
                <p className="text-[11px] font-bold bg-gray-100 border border-black px-2 py-1">
                  Kelas {n.kelas} &mdash; {n.semester} &mdash; TA {n.tahunAjaran}
                </p>
                <table className="w-full border border-t-0 border-black text-[9.5px]">
                  <tbody>
                    {n.mapel.length === 0 ? (
                      <tr>
                        <td className="text-center italic text-gray-400 py-2">Belum ada nilai</td>
                      </tr>
                    ) : (
                      n.mapel.map((m, i) => (
                        <tr key={i} className="border-t border-black">
                          <td className="py-0.5 px-1.5">
                            {i + 1}. {m.mapel}
                          </td>
                          <td className="py-0.5 px-1.5 text-right font-semibold w-12">{m.nilai}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            ))}
          </div>

          <p className="text-center text-[10px] mt-6">3</p>
        </div>
      )}
    </div>
  );
}

function groupKehadiranByKelas(kehadiran: Siswa["kehadiran"]) {
  return [...kehadiran].sort((a, b) => a.kelas.localeCompare(b.kelas) || a.semester - b.semester);
}
