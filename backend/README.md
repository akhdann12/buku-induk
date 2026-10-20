# SIM Buku Induk — Backend (Laravel)

Panduan ini asumsinya lu belum punya project Laravel sama sekali. Ikutin
urut dari atas.

## Kenapa foldernya cuma segini (gak ada folder vendor, artisan, dll)?

Paket ini **bukan project Laravel yang utuh** — cuma potongan file (model,
controller, migration) yang harus ditaruh ke dalam project Laravel baru yang
lu buat sendiri pakai Composer. Laravel-nya sendiri (framework inti, folder
`vendor`, file `artisan`) harus di-generate di komputer lu karena butuh
download banyak package dari internet.

## Struktur kode

Sengaja dibikin **flat, tanpa lapisan Service/Repository** — semua logic
untuk satu fitur ada di SATU file controller, dibaca dari atas ke bawah:

```
app/Models/Siswa.php                          -> tabel siswa (data buku induk)
app/Models/Nilai.php                          -> tabel nilai per siswa
app/Models/ImportBatch.php                    -> catatan riwayat import
app/Http/Resources/SiswaResource.php          -> ubah data siswa jadi JSON rapi buat frontend
app/Http/Controllers/Api/SiswaController.php  -> CRUD siswa (lihat, tambah, edit, hapus)
app/Http/Controllers/Api/ImportDapodikController.php -> import Dapodik (pisah siswa baru/lama)
app/Http/Controllers/Api/NilaiImportController.php   -> import nilai (matching otomatis by nama)
app/Http/Controllers/Api/KelasController.php  -> daftar kelas buat dropdown
app/Imports/DapodikImport.php                 -> baca file Excel Dapodik (dipakai ImportDapodikController)
app/Imports/NilaiImport.php                   -> baca file Excel nilai (dipakai NilaiImportController)
database/migrations/*.php                     -> struktur tabel database
routes/api.php                                -> daftar alamat API
config/cors.php                               -> izin akses dari frontend Next.js
```

Kalau mau nambah/ubah fitur, cukup buka SATU controller yang relevan — gak
perlu loncat-loncat ke file lain.

---

## Langkah instalasi (pakai Laragon + MySQL)

### 1. Buat project Laravel baru

Buka Terminal dari Laragon (klik kanan area kosong Laragon > Terminal):

```bash
cd C:\laragon\www
composer create-project laravel/laravel buku-induk-api
cd buku-induk-api
composer require maatwebsite/excel
```

### 2. Aktifkan routing API (kalau Laravel yang terinstall versi 11 ke atas)

```bash
php artisan install:api
```

Cek versi Laravel: buka `composer.json` di project baru, lihat baris
`"laravel/framework"`. Kalau Laravel 10 ke bawah, lewati langkah ini —
`routes/api.php` sudah otomatis aktif.

### 3. Taruh file dari paket ini ke project baru

Extract zip ini, lalu **copy-paste per file** ke lokasi yang SAMA PERSIS di
project Laravel baru (folder tujuan sudah otomatis ada dari `composer
create-project`, kalau belum ada tinggal bikin foldernya):

| File di paket ini | Taruh ke |
|---|---|
| `app/Models/Siswa.php` | `app/Models/Siswa.php` |
| `app/Models/Nilai.php` | `app/Models/Nilai.php` |
| `app/Models/ImportBatch.php` | `app/Models/ImportBatch.php` |
| `app/Http/Resources/SiswaResource.php` | `app/Http/Resources/SiswaResource.php` (folder `Resources` mungkin belum ada, buat dulu) |
| `app/Http/Controllers/Api/SiswaController.php` | `app/Http/Controllers/Api/SiswaController.php` (folder `Api` mungkin belum ada, buat dulu) |
| `app/Http/Controllers/Api/ImportDapodikController.php` | `app/Http/Controllers/Api/ImportDapodikController.php` |
| `app/Http/Controllers/Api/NilaiImportController.php` | `app/Http/Controllers/Api/NilaiImportController.php` |
| `app/Http/Controllers/Api/KelasController.php` | `app/Http/Controllers/Api/KelasController.php` |
| `app/Imports/DapodikImport.php` | `app/Imports/DapodikImport.php` (folder `Imports` belum ada, buat dulu) |
| `app/Imports/NilaiImport.php` | `app/Imports/NilaiImport.php` |
| `database/migrations/2026_01_01_000001_create_siswas_table.php` | `database/migrations/2026_01_01_000001_create_siswas_table.php` |
| `database/migrations/2026_01_01_000002_create_nilais_table.php` | `database/migrations/2026_01_01_000002_create_nilais_table.php` |
| `database/migrations/2026_01_01_000003_create_import_batches_table.php` | `database/migrations/2026_01_01_000003_create_import_batches_table.php` |
| `routes/api.php` | `routes/api.php` (**timpa** file yang sudah ada) |
| `config/cors.php` | `config/cors.php` (**timpa** file yang sudah ada) |

Tips: di File Explorer Windows, tinggal drag-drop folder `app` dari zip ke
folder project Laravel — Windows otomatis nanya "merge folder?", pilih Yes,
lalu kalau ada file bentrok nama pilih "Replace".

### 4. Buat database di MySQL (Laragon)

Buka HeidiSQL dari menu Laragon (klik "Database"), konek pakai user `root`
tanpa password (default Laragon), klik kanan > Create New > Database, kasih
nama `buku_induk`.

### 5. Setting file `.env`

Buka `.env` di root project Laravel, cari bagian `DB_*`, ubah jadi:

```
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=buku_induk
DB_USERNAME=root
DB_PASSWORD=
```

Tambahkan baris ini di bagian bawah `.env` (dipakai `config/cors.php`):

```
FRONTEND_URL=http://localhost:3000
```

### 6. Migrasi database

```bash
php artisan migrate
```

Kalau berhasil, muncul daftar tabel yang dibuat: `siswas`, `nilais`,
`import_batches` (plus tabel bawaan Laravel seperti `users`).

### 7. Jalankan server

Karena project ada di `C:\laragon\www\buku-induk-api`, Laragon otomatis
bikin alamat `http://buku-induk-api.test`. Buka itu di browser untuk cek
(harusnya muncul halaman welcome Laravel).

Buat tes API-nya, buka: `http://buku-induk-api.test/api/siswa` — kalau
muncul teks `{"data":[]}` berarti backend sudah nyambung ke database dengan
benar (masih kosong karena belum ada data).

Alternatif kalau `buku-induk-api.test` gak kebuka, jalankan manual:
```bash
php artisan serve
```
lalu akses `http://localhost:8000/api/siswa`.

### 8. Sambungkan ke frontend

Di project Next.js (`buku-induk-web`), buat file `.env.local`:

```
NEXT_PUBLIC_API_URL=http://buku-induk-api.test/api
```

(atau `http://localhost:8000/api` kalau pakai `php artisan serve`)

Restart `npm run dev` di frontend. Sekarang data siswa yang ditampilkan
diambil dari MySQL, bukan lagi dari localStorage.

---

## Ringkasan alamat API yang tersedia

| Method | Alamat | Fungsi |
|---|---|---|
| GET | `/api/siswa` | Daftar siswa (bisa tambah `?q=`, `?status=`, `?kelas=` di belakang URL untuk filter) |
| GET | `/api/siswa/{id}` | Detail satu siswa + nilainya |
| POST | `/api/siswa` | Tambah siswa baru |
| PUT | `/api/siswa/{id}` | Update data siswa |
| DELETE | `/api/siswa/{id}` | Hapus siswa |
| POST | `/api/import/dapodik/preview` | Upload file Dapodik, lihat hasil pemisahan baru/lama (belum tersimpan) |
| POST | `/api/import/dapodik/konfirmasi` | Simpan hasil import yang sudah ditinjau |
| POST | `/api/import/nilai/preview` | Upload file nilai, lihat hasil pencocokan nama (belum tersimpan) |
| POST | `/api/import/nilai/konfirmasi` | Simpan nilai yang sudah dicocokkan |
| GET | `/api/kelas` | Daftar kelas untuk dropdown |

## Kalau ada error

- **"Class not found"** → biasanya salah taruh file (cek lagi tabel di
  Langkah 3, pastikan nama folder & file persis sama).
- **"SQLSTATE... Connection refused"** → MySQL di Laragon belum aktif, cek
  ikon Laragon (harus hijau/nyala), atau `.env` salah ketik.
- **CORS error di console browser saat buka dari Next.js** → cek
  `config/cors.php` sudah ketimpa dan `FRONTEND_URL` di `.env` benar.
- **Error pas `composer require maatwebsite/excel`** → pastikan komputer
  konek internet (butuh download dari Packagist), coba lagi.

## Belum ada (PR selanjutnya)

- Login / autentikasi (semua endpoint masih bisa diakses siapa saja — jangan
  di-deploy ke internet publik dulu sebelum ini dibereskan).
- Validasi lebih ketat per field.
- Upload foto siswa.
