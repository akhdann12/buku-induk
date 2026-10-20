import { KOP } from "@/lib/kopSekolah";

const FONT = "'Times New Roman', Times, 'Liberation Serif', 'Tinos', serif";

/**
 * Kop surat resmi sekolah, digambar sebagai VEKTOR (SVG), bukan gambar JPEG, jadi tetap tajam di layar
 * maupun saat dicetak/di-zoom. Tata letak, warna, huruf (Times New Roman tebal), dan logo mengikuti kop asli.
 * Lebar mengikuti wadahnya (rasio tetap 940 : 149).
 */
export default function KopSurat() {
  const teks = { fontFamily: FONT, fontWeight: 700 } as const;
  return (
    <div className="mb-3 w-full">
      <svg viewBox="0 0 940 149" width="100%" role="img" aria-label={`Kop surat ${KOP.sekolah}`} style={{ display: "block" }}>
        {/* logo */}
        <image href="/logo-sekolah.png" x="17" y="17.5" width="120" height="120" preserveAspectRatio="xMidYMid meet" />

        {/* identitas lembaga (tengah) */}
        <text x="153" y="37" fill="#0000e0" fontSize="30.7" textLength="554" lengthAdjust="spacingAndGlyphs" style={teks}>
          {KOP.yayasan}
        </text>
        <text x="150" y="60" fill="#e8260e" fontSize="18" textLength="338" lengthAdjust="spacingAndGlyphs" style={teks}>
          {KOP.program}
        </text>
        <text x="150" y="92" fill="#ee0000" fontSize="37.9" textLength="559" lengthAdjust="spacingAndGlyphs" style={teks}>
          {KOP.sekolah}
        </text>
        <text x="148" y="114" fill="#000" fontSize="15.3" textLength="563" lengthAdjust="spacingAndGlyphs" style={teks}>
          {KOP.alamat}
        </text>
        <text x="148" y="131" fill="#000" fontSize="14" textLength="563" lengthAdjust="spacingAndGlyphs" style={teks}>
          {KOP.kontak}
        </text>

        {/* akreditasi (kanan) */}
        <text x="726" y="32" fill="#000" fontSize="18.7" textLength="185" lengthAdjust="spacingAndGlyphs" style={teks}>
          {KOP.akreditasi[0]}
        </text>
        <text x="727" y="60" fill="#000" fontSize="21.4" textLength="145" lengthAdjust="spacingAndGlyphs" style={teks}>
          {KOP.akreditasi[1]}
        </text>
        <text x="727" y="89" fill="#000" fontSize="21" textLength="177" lengthAdjust="spacingAndGlyphs" style={teks}>
          {KOP.nss}
        </text>
        <text x="729" y="117" fill="#000" fontSize="20.2" textLength="145" lengthAdjust="spacingAndGlyphs" style={teks}>
          {KOP.npsn}
        </text>

        {/* garis tebal pemisah kop */}
        <rect x="0" y="141" width="940" height="3.2" fill="#000" />
      </svg>
    </div>
  );
}
