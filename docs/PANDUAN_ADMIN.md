# Panduan Dashboard Pantau Admin (Aplikasi Desktop)

Dashboard Pantau Admin adalah **aplikasi desktop Windows** pendamping TUGAS KPM untuk **admin desa**. Fungsinya memantau data yang telah disinkronkan kader KPM ke Supabase desa: ringkasan sasaran & pemantauan, sebaran wilayah, kelengkapan pemantauan, kontribusi kader, audit log, dan ekspor laporan.

> Dashboard ini **baca-saja (read-only)** dan **bukan pengganti eHDW**. Data TUGAS KPM tetap menjadi alat bantu lapangan kader; hasil akhirnya diinput admin ke aplikasi resmi **eHDW** (Kemendes PDT).

## 1. Menjalankan aplikasi

Dari repo, aplikasi desktop siap pakai (portable, tanpa instalasi) berada di:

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

## 2. Persiapan Supabase (sekali saja)

Aplikasi ini membaca view baru di Supabase: `v_sasaran_pantau` dan `v_audit_log`. View tersebut sudah ditambahkan di `supabase/schema.sql`.

1. Buka project Supabase desa Anda → **SQL Editor**.
2. Jalankan seluruh isi `supabase/schema.sql` (aman dijalankan ulang, termasuk bila sebelumnya sudah pernah menjalankan versi lama — tidak menghapus data).
3. Buka **Project Settings → API**, salin **Project URL** dan **anon public key** (atau publishable key `sb_publishable_...`).

Jangan pernah memakai `service_role key` di dashboard.

## 3. Koneksi manual (setiap admin berbeda)

1. Buka menu **Koneksi Data** di sidebar kiri.
2. Isi **URL Project Supabase** (contoh `https://xxxxx.supabase.co`) dan **Anon / Publishable Key** milik project desa Anda.
3. Klik **Uji Koneksi**.
   - Berhasil: muncul pesan hijau "Terhubung ke Supabase. View dashboard tersedia."
   - Views belum ada: jalankan ulang `supabase/schema.sql`.
   - Kunci ditolak: periksa kembali anon/publishable key.
4. Klik **Simpan & Muat Data**. URL dan kunci disimpan di komputer ini saja (profil aplikasi), tidak dikirim ke mana pun selain project Supabase yang Anda isi.
5. Untuk berganti ke project lain atau menghapus koneksi: tombol **Putuskan Koneksi**.

Karena setiap admin memakai project Supabase desanya masing-masing, data antardesa tidak tercampur. Aplikasi tidak memiliki URL/key bawaan.

## 4. Menggunakan dashboard

### Filter global (di atas konten)
Berlaku untuk semua tab: **Tahun** (termasuk **Semua Tahun**; bawaan tahun berjalan), **Bulan** (aktif bila tahun dipilih; nonaktif pada "Semua Tahun"), **Kategori**, **Dusun**, **RT**, **Posyandu**, dan **Kader**. Tombol **Reset** mengembalikan ke filter awal (tahun berjalan). Tombol **Muat Ulang** menarik data terbaru dari Supabase.

### Ikhtisar
- Kartu KPI: **Total sasaran**, **Layanan terisi** (jumlah jawaban indikator), **Kelengkapan pemantauan** (persentase sasaran yang memiliki minimal satu jawaban indikator atau status kondisi pada periode filter), dan **Kader aktif**.
- Grafik **tren** sasaran baru & layanan per bulan (atau per tahun saat "Semua Tahun"), grafik **sebaran sasaran per dusun**.
- Tabel **ringkasan per kategori** dan **aktivitas kader teratas**.

### Data Sasaran
- Daftar seluruh sasaran sesuai filter; kolom pencarian mencari nama, NIK, No. KK, dusun/RT, posyandu/PAUD, atau nama kader.
- Klik satu baris untuk membuka **detail sasaran**: seluruh isian sasaran, **riwayat pemantauan** (bulan, indikator, jawaban, kader, waktu), dan **status kondisi** per bulan.
- Daftar menampilkan maksimal 250 baris teratas; persempit filter atau gunakan Ekspor untuk daftar lengkap.

### Pemantauan
- **Kelengkapan pemantauan per kategori** (total, terpantau, belum, layanan terisi, persentase).
- **Sasaran belum terpantau** pada periode filter.
- **Rekap jawaban indikator layanan** (Ya/Tidak/Sasaran/persentase Ya per indikator).

### Kader & Audit
- **Kontribusi kader**: jumlah sasaran baru, sasaran diubah (oleh kader selain pembuat awal), pemantauan, status, dan aktivitas terakhir.
- **Riwayat perubahan data (audit log)**: waktu diterima, kader, aksi (`insert`/`update`/`delete`), jenis data (`store`), kunci data, dan waktu data. Bisa difilter per jenis data, aksi, dan pencarian kunci data/nama kader. Dashboard mengambil maksimal 3.000 aktivitas terbaru dari server lalu menampilkan hingga 1.000 sesuai filter.

### Ekspor
- **Ekspor Excel (.xlsx)** — lembar: `Ikhtisar`, `Sasaran`, `Pemantauan`, `Kader`, `Audit`, sesuai filter aktif.
- **Ekspor PDF (.pdf)** — ringkasan: KPI, kelengkapan per kategori, sebaran dusun, kontribusi kader.
- Berkas disimpan lewat dialog **Simpan** Windows dengan nama `Dashboard_KPM_<periode>_<tanggal>.xlsx/.pdf`.

### Koneksi Data
Formulir integrasi manual Supabase, tombol Uji Koneksi, Simpan & Muat Data, dan Putuskan Koneksi.

## 5. Keamanan & privasi

- Dashboard hanya membaca view (`select`) memakai anon/publishable key. Tidak ada operasi tulis/hapus ke Supabase.
- URL dan kunci tersimpan di `localStorage` profil Electron di komputer admin; **Putuskan Koneksi** menghapusnya.
- Siapa pun yang memiliki URL + anon key project dan akses ke dashboard dapat membaca data desa tersebut — karena itu jaga kerahasiaan kunci dan komputer admin.
- Tabel mentah dan `audit_log` tetap tertutup; dashboard hanya melihat kolom yang tersedia di `v_sasaran_pantau`, `v_pemantauan`, `v_status_sasaran`, dan `v_audit_log` (tanpa payload mentah audit).
- Data yang tampil adalah data yang sudah disinkronkan kader ke Supabase. Bila ada kader yang belum sinkron, datanya belum terlihat.

## 6. Pemecahan masalah

| Gejala | Penyebab & solusi |
|---|---|
| "View dashboard belum ada" (HTTP 404) | Jalankan ulang `supabase/schema.sql` di SQL Editor project Supabase desa |
| "Kunci ditolak server" (401/403) | Periksa anon/publishable key; pastikan bukan service_role |
| "Tidak dapat terhubung ke server" | Periksa URL `https://...supabase.co`, koneksi internet, dan status project Supabase (tidak paused) |
| Data kosong padahal kader sudah mengisi | Pastikan kader menekan sinkron/terhubung ke project yang sama, lalu klik **Muat Ulang**; periksa filter Tahun/Bulan/Kategori |
| Tangkapan layar/dashboard tidak dapat dibuka | Aplikasi desktop membutuhkan Windows 10/11 64-bit; unduh ulang `.exe` atau build ulang dengan `npm run dist` |
| Antrean audit tidak menampilkan kejadian lama | Audit mengambil 3.000 aktivitas terbaru dari server; kejadian lebih lama tidak ditampilkan |

## 7. Tangkapan layar

Lihat bagian **Dashboard Pantau Admin** di [`GALERI.md`](GALERI.md).
