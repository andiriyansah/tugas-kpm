# Panduan Dashboard Pantau Admin (Aplikasi Desktop)

Dashboard Pantau Admin adalah **aplikasi desktop Windows** pendamping TUGAS KPM untuk **admin desa**. Fungsinya memantau data yang telah disinkronkan kader KPM ke Supabase desa: ringkasan sasaran & pemantauan, sebaran wilayah, kelengkapan pemantauan, kontribusi kader, audit log, dan ekspor laporan.

> Dashboard ini **baca-saja (read-only)** dan **bukan pengganti eHDW**. Data TUGAS KPM tetap menjadi alat bantu lapangan kader; hasil akhirnya diinput admin ke aplikasi resmi **eHDW** (Kemendes PDT).

## 1. Menjalankan aplikasi

Unduh berkas portable dari halaman **GitHub Releases** repo (`TUGAS-KPM-Dashboard-Admin-1.0.0-portable.exe`), atau dari hasil build lokal:

```text
dashboard-admin/dist/TUGAS-KPM-Dashboard-Admin-1.0.0-portable.exe
```

Salin/tempatkan berkas `.exe` itu di folder mana pun di komputer Windows (flashdisk juga bisa), lalu klik dua kali. Tidak perlu instalasi dan tidak perlu koneksi ke server TUGAS KPM — aplikasi hanya terhubung ke project Supabase desa Anda.

Untuk membangun ulang dari kode sumber (butuh Node.js 20+ dan internet saat pertama kali):

```powershell
cd dashboard-admin
npm install
npm run dist
# Hasil: dist\TUGAS-KPM-Dashboard-Admin-1.0.0-portable.exe
```

Mode pengembangan (tanpa build): `npm start` di folder `dashboard-admin`, atau buka `dashboard-admin/src/index.html` di peramban modern.

## 2. Menyiapkan penyedia data (pilih salah satu)

Dashboard mendukung **tiga penyedia**, sama seperti aplikasi kader: **Supabase (disarankan)**, **Google Sheets (Apps Script)**, dan **REST Kustom (eksperimental)**.

### A. Supabase (disarankan)
Aplikasi ini membaca view baru di Supabase: `v_sasaran_pantau` dan `v_audit_log` (ditambahkan di `supabase/schema.sql`).

1. Buka **Dashboard Admin → Koneksi Data → pilih Supabase**, lalu ketuk tombol **"Lihat SQL Dashboard (schema.sql)"** (berada tepat di bawah kolom Anon/Publishable Key).
2. Di jendela yang muncul, tekan **Salin SQL** — isinya **sudah lengkap** (tabel, fungsi sinkron, view `v_sasaran_pantau`, `v_audit_log`, dan hak akses), jadi tidak perlu mencari file apa pun.
3. Buka project Supabase desa Anda → **SQL Editor → New query**, tempel (Ctrl+V), lalu klik **Run**. Skrip aman dijalankan ulang, termasuk bila sebelumnya sudah menjalankan `schema.sql` versi lama — tidak menghapus data.
4. Buka **Project Settings → API**, salin **Project URL** dan **anon public key** (atau publishable key `sb_publishable_...`) ke kolom Koneksi Data.
5. Kembali ke Koneksi Data → **Uji Koneksi** → **Simpan & Muat Data**.

Bagi pengembang, berkas sumber SQL-nya ada di `supabase/schema.sql` (lengkap) atau `supabase/tambahan-dashboard-admin.sql` (hanya tambahan view dashboard untuk project yang sudah pernah memakai schema lama). Setelah mengubah SQL, jalankan `node tools/build-dashboard-schema.mjs` agar isi tombol di dashboard ikut diperbarui. Jangan pernah memakai `service_role key` di dashboard.

### B. Google Sheets (Apps Script)
1. Pastikan spreadsheet desa sudah memakai skrip terbaru: buka **Extensions → Apps Script**, tempel seluruh isi `docs/google-apps-script/Code.gs` (sama dengan tombol *Lihat Skrip Apps Script* di aplikasi kader setelah pembaruan), lalu **Deploy → Manage deployments → Edit → New version → Deploy** (akses: *Anyone*).
2. Skrip terbaru menambahkan aksi `dashboard` (baca-saja, tidak mendaftarkan kader baru) dan penanda `dashboard: true` pada `ping`.
3. Catatan: **audit log Google Sheets** berupa ringkasan aktivitas sinkron dari tab `Log_Sinkron` (`push`/`pull`/`ping`), bukan riwayat per record seperti `audit_log` Supabase.

### C. REST Kustom (eksperimental)
Server harus menyediakan:
- `POST /sync/ping` → `{ "ok": true }`
- `POST /dashboard/data` → `{ "ok": true, "sasaran": [...], "pemantauan": [...], "status_sasaran": [...], "audit_log": [...] }`
- Header autentikasi sesuai mode yang dipilih (Bearer token / header `apikey` / tanpa token).

Bentuk setiap baris mengikuti kolom view Supabase (`v_sasaran_pantau`, `v_pemantauan`, `v_status_sasaran`, `v_audit_log`) — lihat `docs/sinkronisasi-cloud.md`.

## 3. Koneksi manual (setiap admin berbeda)

1. Buka menu **Koneksi Data** di sidebar kiri.
2. Pilih **Penyedia Data**: Supabase, Google Sheets (Apps Script), atau REST Kustom.
3. Isi kolom sesuai penyedia:
   - **Supabase**: URL Project Supabase (`https://xxxxx.supabase.co`) + Anon/Publishable Key.
   - **Google Sheets**: URL Web App Apps Script + Kode Desa/Token Keamanan + PIN Kader (opsional).
   - **REST Kustom**: URL dasar server + mode autentikasi + token REST.
4. Klik **Uji Koneksi** lalu **Simpan & Muat Data**. Pengaturan disimpan di komputer ini saja (profil aplikasi), tidak dikirim ke mana pun selain penyedia yang dipilih.
5. Untuk berganti penyedia/project atau menghapus koneksi: pilih penyedia lain lalu simpan, atau tombol **Putuskan Koneksi**.

Karena setiap admin memakai project/spreadsheet desanya masing-masing, data antardesa tidak tercampur. Aplikasi tidak memiliki URL/key bawaan.

## 4. Menggunakan dashboard

### Filter global (di atas konten)
Berlaku untuk semua tab: **Tahun** (termasuk **Semua Tahun**; bawaan tahun berjalan), **Bulan** (aktif bila tahun dipilih; nonaktif pada "Semua Tahun"), **Kategori**, **Dusun**, **RT**, **Posyandu**, dan **Kader** — pilihan "Semua" berarti tanpa penyaringan untuk dropdown tersebut (label di atas menjelaskan bidangnya). Semua filter dan tombol **Reset** tersusun dalam satu baris. Tombol **Reset** mengembalikan ke filter awal (tahun berjalan); **Muat Ulang** menarik data terbaru dari penyedia.

### Ikhtisar
- Kartu KPI: **Total sasaran**, **Layanan terisi** (jumlah jawaban indikator), **Kelengkapan pemantauan** (persentase sasaran yang memiliki minimal satu jawaban indikator atau status kondisi pada periode filter), dan **Kader aktif**.
- Grafik **tren** sasaran baru & layanan per bulan (atau per tahun saat "Semua Tahun"), grafik **sebaran sasaran per dusun**.
- Tabel **ringkasan per kategori** dan **aktivitas kader teratas**.

### Data Sasaran
- Daftar sasaran **dipisah per kategori pada sub-tab berbeda**: **Keluarga Sasaran**, **Anak 0-59 Bulan**, **Remaja Putri**, **Calon Pengantin**, dan **Ibu Hamil & Nifas** — masing-masing dengan jumlah sasaran pada lencananya.
- Kolom tabel menyesuaikan kategori: Keluarga (Nama Kepala Keluarga, Nomor KK, No. HP, Dusun/RT, Posyandu, Kader, Dibuat) dan kategori lainnya (Nama, NIK, No. KK, Dusun/RT, Posyandu/PAUD, Kader, Dibuat).
- Kolom pencarian mencari nama, NIK, No. KK, dusun/RT, posyandu/PAUD, atau nama kader pada kategori yang sedang aktif. Filter global Kategori (bila dipilih) otomatis mengaktifkan sub-tab kategori tersebut.
- Klik satu baris untuk membuka **detail sasaran**: seluruh isian sasaran, **riwayat pemantauan** (bulan, indikator, jawaban, kader, waktu), dan **status kondisi** per bulan.
- Daftar menampilkan maksimal 250 baris teratas per kategori; persempit filter atau gunakan Ekspor untuk daftar lengkap.

### Pemantauan
- **Sub-tab per kategori sasaran** (Keluarga Sasaran, Anak 0-59 Bulan, Remaja Putri, Calon Pengantin, Ibu Hamil & Nifas) beserta jumlah sasarannya; tabel kelengkapan semua kategori tetap tampil di atas.
- **Indikator layanan tiap sasaran** pada kategori terpilih:
  - Kolom ringkas tiap sasaran: Nama, NIK/No. KK, Dusun/RT, Kondisi (dari status sasaran), dan progres **indikator terisi (mis. 6/7)** dengan bilah persentase.
  - Klik baris atau tombol **Lihat indikator** untuk membuka daftar indikator sasaran tersebut: **✓ Ya** (terisi "Ya"), **✕ Tidak** (terisi "Tidak"), dan **○ Belum diisi** — sesuai konfigurasi indikator kategori dan kondisi sasaran (indikator bersyarat seperti Tambahan Gizi ikut tampil bila kondisi sasaran memenuhinya).
  - Pencarian nama/NIK/No. KK/dusun untuk kategori aktif.
- **Rekap indikator layanan** untuk kategori aktif: jumlah sasaran **Ya**, **Tidak**, **Belum diisi**, total sasaran, dan persentase terisi per indikator.

### Kader & Audit
- **Kontribusi kader**: jumlah sasaran baru, sasaran diubah (oleh kader selain pembuat awal), pemantauan, status, dan aktivitas terakhir.
- **Riwayat perubahan data (audit log)**: waktu diterima, kader, aksi (`insert`/`update`/`delete`), jenis data (`store`), kunci data, dan waktu data. Bisa difilter per jenis data, aksi, dan pencarian kunci data/nama kader. Dashboard mengambil maksimal 3.000 aktivitas terbaru dari server lalu menampilkan hingga 1.000 sesuai filter.

### Ekspor
Format berkas dashboard **memakai mesin ekspor yang sama dengan aplikasi kader** (`export-data.js`, `pdf.js`, `xlsx.js`) sehingga hasilnya tidak jauh berbeda:
- Pilih **Jenis Laporan**: **Data Sasaran** atau **Hasil Pemantauan**.
- Kategori dan periode mengikuti filter global (filter Kategori untuk satu kategori; filter Tahun/Bulan untuk periode tertentu; pilih **Semua Tahun** untuk seluruh periode).
- **Buat Excel (.xlsx)** — lembar per kategori sasaran (Keluarga Sasaran, Anak 0–59 Bulan, Remaja Putri, Calon Pengantin, Ibu Hamil & Nifas) dengan judul kolom, lebar kolom, dan warna status kondisi seperti ekspor kader. Untuk Hasil Pemantauan: lembar per kategori berisi indikator layanan per sasaran/bulan.
- **Buat PDF (.pdf)** — kop laporan (judul, periode, identitas), tabel per bulan, rekap kondisi, dan blok tanda tangan seperti ekspor kader; nama penanda tangan memakai **ADMIN DESA**.
- Nama berkas mengikuti pola kader: `ADMIN DESA_Data Sasaran_(Semua Bulan).xlsx` atau `ADMIN DESA_Hasil Pemantauan_(Des 2026).pdf`; berkas disimpan lewat dialog **Simpan** Windows.
- Data isian lengkap per kategori diambil dari view Supabase (`v_keluarga`, `v_anak`, `v_remaja`, `v_catin`, `v_ibu`); untuk Google Sheets/REST kolom mengikuti data yang tersedia di dashboard.

### Koneksi Data
Formulir integrasi manual dengan pilihan penyedia **Supabase / Google Sheets / REST Kustom**, tombol Uji Koneksi, Simpan & Muat Data, dan Putuskan Koneksi.

## 5. Keamanan & privasi

- Dashboard hanya membaca data (Supabase: `select` view memakai anon/publishable key; Apps Script: aksi read-only `dashboard`; REST: `POST /dashboard/data`). Tidak ada operasi tulis/hapus ke penyedia data.
- URL dan kunci tersimpan di `localStorage` profil Electron di komputer admin; **Putuskan Koneksi** menghapusnya.
- Siapa pun yang memiliki URL + anon key project dan akses ke dashboard dapat membaca data desa tersebut — karena itu jaga kerahasiaan kunci dan komputer admin.
- Supabase: tabel mentah dan `audit_log` tetap tertutup; dashboard hanya melihat kolom yang tersedia di `v_sasaran_pantau`, `v_pemantauan`, `v_status_sasaran`, dan `v_audit_log` (tanpa payload mentah audit). Google Sheets: hanya membaca tab data & `Log_Sinkron` (ringkasan).
- Data yang tampil adalah data yang sudah disinkronkan kader ke Supabase. Bila ada kader yang belum sinkron, datanya belum terlihat.

## 6. Pemecahan masalah

| Gejala | Penyebab & solusi |
|---|---|
| "View dashboard belum ada" (HTTP 404) | Di Koneksi Data → Supabase, ketuk **Lihat SQL Dashboard (schema.sql) → Salin SQL**, tempel di SQL Editor project Supabase desa, lalu **Run** |
| "Kunci ditolak server" (401/403) | Periksa anon/publishable key; pastikan bukan service_role |
| "Tidak dapat terhubung ke server" | Periksa URL `https://...supabase.co`, koneksi internet, dan status project Supabase (tidak paused) |
| Google Sheets: "skrip belum mendukung dashboard" | Tempel ulang `docs/google-apps-script/Code.gs` terbaru di Apps Script lalu Deploy ulang (New version) |
| Google Sheets: "Kode Desa / Token tidak cocok" | Samakan Kode Desa di skrip dengan kolom Kode Desa/Token di dashboard |
| REST: endpoint tidak ditemukan | Server harus menyediakan `POST /dashboard/data` sesuai kontrak di `docs/sinkronisasi-cloud.md` |
| Data kosong padahal kader sudah mengisi | Pastikan kader menekan sinkron/terhubung ke project yang sama, lalu klik **Muat Ulang**; periksa filter Tahun/Bulan/Kategori |
| Tangkapan layar/dashboard tidak dapat dibuka | Aplikasi desktop membutuhkan Windows 10/11 64-bit; unduh ulang `.exe` atau build ulang dengan `npm run dist` |
| Antrean audit tidak menampilkan kejadian lama | Audit mengambil 3.000 aktivitas terbaru dari server; kejadian lebih lama tidak ditampilkan |

## 7. Tangkapan layar

Lihat bagian **Dashboard Pantau Admin** di [`GALERI.md`](GALERI.md).
