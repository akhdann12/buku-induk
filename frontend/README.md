# SIM Buku Induk — Frontend (Next.js)

UI untuk sistem buku induk peserta didik SMK. Dibangun dengan Next.js (App
Router) + TypeScript + Tailwind CSS, mengikuti gaya visual dari mockup yang
sudah dibuat (dashboard, data siswa, user aplikasi, pengaturan).

## Menjalankan secara lokal

```bash
npm install
npm run dev
```

Buka http://localhost:3000 — otomatis redirect ke `/dashboard`.

**Mode demo (tanpa backend):** Secara default, semua data disimpan di
`localStorage` browser (lihat `src/lib/db.ts`) sehingga seluruh alur — import
Dapodik, isi form, cetak, import nilai — bisa langsung dicoba tanpa Laravel
menyala. Ini juga otomatis diisi 3 contoh siswa saat pertama kali dibuka.

## Menyambungkan ke backend Laravel

1. Jalankan backend Laravel (lihat `buku-induk-api/README.md`).
2. Salin `.env.example` menjadi `.env.local`, isi:
   ```
   NEXT_PUBLIC_API_URL=http://localhost:8000/api
   ```
3. Restart `npm run dev`.

Begitu `NEXT_PUBLIC_API_URL` diisi, fungsi CRUD siswa di `src/lib/api.ts`
(`getSiswaList`, `getSiswaById`, `saveSiswa`, `deleteSiswa`, `listKelasTersedia`)
otomatis memanggil Laravel sungguhan lebih dulu, dan baru jatuh ke data lokal
kalau request gagal (mis. backend belum jalan) — jadi aman dicoba bertahap.

Alur **import Dapodik** dan **import nilai** saat ini masih memproses file
sepenuhnya di browser (parsing Excel + pencocokan nama/NISN dengan
`xlsx` + Levenshtein di `src/lib/parseDapodik.ts` / `src/lib/parseNilai.ts`),
lalu memanggil `simpanHasilImportDapodik` / `simpanNilaiUntukSiswa` di
`src/lib/api.ts` untuk persist. Backend Laravel sudah menyediakan endpoint
setara (`/api/import/dapodik/preview|konfirmasi`,
`/api/import/nilai/preview|konfirmasi`) yang melakukan parsing & pencocokan
yang sama di server (lebih aman untuk file besar / banyak pengguna
bersamaan) — silakan alihkan kedua fungsi tersebut untuk memanggil endpoint
itu bila ingin pemrosesan sepenuhnya di server.

## Struktur penting

| Path | Isi |
|---|---|
| `src/types/siswa.ts` | Model data lengkap (section A–J buku induk) + perhitungan kelengkapan |
| `src/lib/parseDapodik.ts` | Deteksi & pemetaan kolom Excel Dapodik, pemisahan siswa baru/lama |
| `src/lib/parseNilai.ts`, `src/lib/nameMatch.ts` | Pencocokan nama/NISN untuk import nilai (Levenshtein) |
| `src/lib/api.ts` | Kontrak API — ganti isi fungsi di sini untuk memakai endpoint lain |
| `src/app/import/page.tsx` | Wizard import Dapodik (upload → cocokkan kolom → tinjau & set kelas → simpan) |
| `src/app/nilai/import/page.tsx` | Wizard import nilai massal dengan pencocokan otomatis |
| `src/app/siswa/[id]/page.tsx` | Form lengkap buku induk (section A–J) dengan indikator kolom kosong |
| `src/app/siswa/[id]/cetak/page.tsx` | Tampilan cetak — tata letak meniru lembar buku induk fisik |

## Cetak / PDF

Buka `/siswa/{id}/cetak`, lalu klik tombol **Cetak / Simpan PDF** (memanggil
`window.print()`). Ukuran halaman sudah diset A4 lewat `@page` di dalam
halaman tersebut. Sesuaikan `src/app/siswa/[id]/cetak/page.tsx` bila kop
sekolah, ukuran font, atau posisi tanda tangan perlu diubah lebih presisi
mengikuti kertas fisik yang dipakai sekolah.

## Yang masih perlu ditambahkan sebelum produksi

- Autentikasi (login, middleware peran) — halaman `/users` masih data contoh statis.
- Menyambungkan `/settings` ke endpoint pengaturan sekolah di backend.
- Validasi form lebih ketat + pesan error per field.
- Upload foto siswa (saat ini `fotoUrl` ada di model tapi belum ada UI upload).
