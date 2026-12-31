# Galeri Antarmuka TUGAS KPM

Semua tangkapan layar di bawah ini adalah tampilan aplikasi asli (mode gelap, ukuran layar ponsel 459×930) dengan **data uji** (profil `KADER UJI HYBRID`, Kampung Sinar Gading, 2 keluarga, 2 anak, 1 remaja, 1 catin, 1 ibu, beserta pemantauan Desember 2026). Tangkapan layar dibuat ulang secara otomatis oleh:

```bash
node tools/capture-galeri.mjs
```

Skrip tersebut menjalankan aplikasi di Chrome/Edge headless dengan profil sementara + data uji (tidak menyentuh HP maupun cloud) lalu menyimpan PNG ke `docs/images/`. Kredensial cloud pada tangkapan layar memakai nilai contoh (`https://contoh-project.supabase.co`), bukan kredensial nyata.

## 1. Layar awal & profil

| Layar sambutan | Pilih profil | Buat profil |
|---|---|---|
| ![Layar sambutan](images/layar-sambutan.png) | ![Pilih profil](images/pilih-profil.png) | ![Buat profil](images/buat-profil.png) |

- **Layar sambutan**: logo KPM, "Selamat Datang", tagline, kapsul kampung (hanya bila profil sudah diisi), tombol **Mulai** dan **Impor Cadangan**.
- **Pilih profil**: kartu profil kader + tombol Lanjutkan dan tautan Pengaturan.
- **Buat profil**: formulir profil KPM untuk pemasangan pertama (Nama KPM, ID Kader, Nama Kampung, Posyandu, PAUD) dengan kartu Wilayah sasaran.

## 2. Beranda & pencarian

| Beranda (belum ada data) | Beranda (terisi data) | Pencarian global |
|---|---|---|
| ![Beranda kosong](images/beranda.png) | ![Beranda terisi](images/beranda-terisi.png) | ![Pencarian global](images/pencarian-global.png) |

- **Beranda kosong**: kartu sapaan + status cadangan lokal netral, pemilih bulan (mengikuti Tahun Pendataan), tiga angka ringkas, ajakan menambah data, dan grid menu aksi.
- **Beranda terisi**: angka ringkas, kelengkapan pemantauan, grafik batang/garis per kategori (Chart.js lokal), dan menu aksi.
- **Pencarian global**: pencarian nama/NIK/Nomor KK di seluruh kategori, hasil langsung tampil di bawah kotak pencarian.

## 3. Tambah data sasaran

| Pilih kategori | Form Keluarga | Form Anak 0–59 Bulan | Form Remaja Putri |
|---|---|---|---|
| ![Tambah data](images/tambah-data.png) | ![Form keluarga](images/form-keluarga.png) | ![Form anak](images/form-anak.png) | ![Form remaja](images/form-remaja.png) |

| Form Calon Pengantin | Form Ibu Hamil & Nifas |
|---|---|
| ![Form catin](images/form-catin.png) | ![Form ibu](images/form-ibu.png) |

- Semua formulir memakai komponen kustom: dropdown dusun/RT, pemilih tanggal `DD/MM/YYYY`, radio/checkbox, dan tombol Simpan yang menempel di atas navigasi bawah.
- Kolom bertanda `*` wajib diisi; kesalahan tampil sebagai kotak merah lembut (lihat bagian Komponen UI).

## 4. Pemantauan

| Pilih kategori pemantauan | Daftar sasaran & status | Form pemantauan |
|---|---|---|
| ![Pemantauan](images/pemantauan.png) | ![Daftar pemantauan](images/daftar-pemantauan.png) | ![Form pemantauan](images/form-pemantauan.png) |

- **Daftar pemantauan** menampilkan status kelengkapan tiap sasaran.
- **Form pemantauan** menampilkan status/kondisi sasaran bulan terpilih (mis. Gizi Kurang), kartu indikator layanan yang dapat dilipat (Imunisasi, Layanan Lainnya), serta tombol Simpan Pemantauan/Batal.

## 5. Data sasaran

| Ringkasan Data Sasaran | Daftar sasaran | Detail sasaran |
|---|---|---|
| ![Data sasaran](images/data-sasaran.png) | ![Daftar sasaran](images/daftar-sasaran.png) | ![Detail sasaran](images/detail-sasaran.png) |

| Edit sasaran | Hapus sasaran |
|---|---|
| ![Edit sasaran](images/edit-sasaran.png) | ![Hapus sasaran](images/hapus-sasaran.png) |

- **Ringkasan Data Sasaran**: periode laporan, jumlah sasaran terdaftar & layanan terisi, grafik tren 6 bulan (Layanan/Sasaran), dan daftar kategori beserta kondisi sasaran.
- **Detail sasaran**: identitas, data keluarga, riwayat pemantauan, dan jejak pembuat/pengubah.
- **Hapus sasaran**: halaman konfirmasi penghapusan data beserta catatan pemantauannya.

## 6. Ekspor & impor

| Ekspor & Impor | Laporan siap (Excel/PDF) |
|---|---|
| ![Ekspor impor](images/ekspor-impor.png) | ![Laporan siap](images/laporan-siap.png) |

- **Ekspor & Impor**: pilih laporan **Data Sasaran** atau **Hasil Pemantauan**, kategori, bulan, lalu **Buat Excel** / **Buat PDF**.
- **Laporan siap**: nama berkas tampil dengan tombol **Bagikan** (share sheet Android) dan **Simpan** (folder Download + notifikasi "Ekspor Berhasil"). Di bawahnya tersedia kartu **Impor Data Sasaran** dari file `.xlsx`.

## 7. Pengaturan Umum

| Pengaturan Umum (tertutup) | Profil KPM | Wilayah sasaran |
|---|---|---|
| ![Pengaturan umum](images/pengaturan-umum.png) | ![Pengaturan profil](images/pengaturan-profil.png) | ![Pengaturan wilayah](images/pengaturan-wilayah.png) |

| Tahun Pendataan | Pengingat Bulanan | Cadangan & Pemulihan Data |
|---|---|---|
| ![Pengaturan tahun](images/pengaturan-tahun.png) | ![Pengaturan pengingat](images/pengaturan-pengingat.png) | ![Pengaturan cadangan](images/pengaturan-cadangan.png) |

| Koneksi Cloud (Opsional) | Modal SQL Supabase | Tentang Aplikasi |
|---|---|---|
| ![Pengaturan cloud](images/pengaturan-cloud.png) | ![Modal SQL Supabase](images/modal-sql-supabase.png) | ![Tentang aplikasi](images/pengaturan-tentang.png) |

- Layout akordeon: semua kartu tertutup dan ringkas; membuka satu kartu menutup yang lain; lencana ringkasan menampilkan ID kader, jumlah dusun, tahun aktif, status pengingat, status cadangan, dan penyedia cloud.
- **Koneksi Cloud**: tombol **Lihat SQL Supabase (schema.sql)** membuka modal berisi salinan skema + tombol Salin SQL. Tangkapan layar memakai URL/key contoh.
- **Tentang Aplikasi**: nama aplikasi, versi, Tahun Pendataan aktif, dan deskripsi posisi aplikasi (alat bantu lapangan offline; hasil dilaporkan ke admin desa untuk diinput ke eHDW).

## 8. Komponen UI kustom

| Dropdown kustom | Toast (notifikasi dalam aplikasi) | Dialog konfirmasi | Pesan validasi |
|---|---|---|---|
| ![Dropdown](images/komponen-dropdown.png) | ![Toast](images/komponen-toast.png) | ![Modal konfirmasi](images/komponen-modal.png) | ![Validasi](images/komponen-validasi.png) |

- **Dropdown**: tanpa chevron dan tanpa ikon centang; pilihan aktif ditandai warna hijau lembut; daftar membulat dengan bayangan dan tidak terpotong kartu lipat.
- **Toast**: tampil di bagian atas layar tepat di bawah header, berikon status (centang hijau / silang merah / segitiga kuning).
- **Dialog konfirmasi**: ikon peringatan, latar diburamkan, tombol Batal/konfirmasi sejajar.
- **Validasi**: kotak merah lembut berikon "!" di bawah kolom yang salah.

## 9. Dashboard Pantau Admin (aplikasi desktop)

Tangkapan layar aplikasi desktop Electron (`dashboard-admin/`) memakai data uji melalui `tests/admin/e2e.mjs` (`CAPTURE_GALERI=1`). Untuk memuat ulang gambar:

```bash
CAPTURE_GALERI=1 node tests/admin/e2e.mjs     # PowerShell: $env:CAPTURE_GALERI='1'; node tests/admin/e2e.mjs
```

| Aplikasi desktop (belum terhubung) | Koneksi Data (integrasi manual) | Modal SQL Dashboard |
|---|---|---|
| ![Dashboard sambutan](images/admin-01-sambutan.png) | ![Koneksi data admin](images/admin-09-koneksi.png) | ![SQL Dashboard](images/admin-10-sql-dashboard.png) |

| Ikhtisar | Data Sasaran | Detail sasaran |
|---|---|---|
| ![Ikhtisar admin](images/admin-03-ikhtisar.png) | ![Data sasaran admin](images/admin-04-sasaran.png) | ![Detail sasaran admin](images/admin-05-detail.png) |

| Pemantauan | Kader & Audit | Ekspor |
|---|---|---|
| ![Pemantauan admin](images/admin-06-pemantauan.png) | ![Kader dan audit admin](images/admin-07-kader-audit.png) | ![Ekspor admin](images/admin-08-ekspor.png) |

- **Aplikasi desktop**: jendela Electron portable Windows; menu samping berisi Ikhtisar, Data Sasaran, Pemantauan, Kader & Audit, Ekspor, Koneksi Data; status koneksi dan versi di kiri bawah.
- **Ikhtisar**: KPI total sasaran, layanan terisi, kelengkapan pemantauan, kader aktif; grafik tren dan sebaran dusun; ringkasan per kategori & aktivitas kader; filter global tahun/bulan/kategori/dusun/RT/posyandu/kader.
- **Data Sasaran & detail**: sub-tab per kategori sasaran (Keluarga Sasaran, Anak 0-59 Bulan, Remaja Putri, Calon Pengantin, Ibu Hamil & Nifas) dengan lencana jumlah; pencarian dan klik baris untuk detail lengkap + riwayat pemantauan + status kondisi.
- **Pemantauan**: sub-tab per kategori sasaran; tiap sasaran menampilkan progres indikator terisi dan dapat dibuka untuk melihat chip indikator **✓ Ya / ✕ Tidak / ○ Belum diisi**; rekap indikator menampilkan jumlah sasaran Ya, Tidak, Belum diisi, dan persentase terisi.
- **Kader & Audit**: kontribusi kader dan audit log dengan filter jenis data, aksi, serta pencarian.
- **Ekspor**: pilih jenis laporan Data Sasaran / Hasil Pemantauan; Excel berlembar per kategori dan PDF berkop laporan + tanda tangan (format sama dengan ekspor aplikasi kader); berkas disimpan lewat dialog Simpan Windows.
- **Koneksi Data**: admin memilih penyedia (Supabase / Google Sheets / REST kustom), memasukkan kredensial desanya sendiri (nilai contoh pada gambar), dan untuk Supabase tersedia tombol **Lihat SQL Dashboard (schema.sql)** yang membuka modal berisi skema lengkap + **Salin SQL**.

## 10. Notifikasi panel HP

Pengingat Bulanan (bila diaktifkan di Pengaturan Umum) dikirim sebagai notifikasi Android di panel notifikasi HP pada H-5 sebelum pergantian bulan pukul 08.00 dengan judul **"Pengingat Pendataan & Pemantauan"** dan isi:

> 5 hari lagi ganti bulan. Jika pendataan atau pemantauan bulan ini belum selesai, segera lengkapi di aplikasi TUGAS KPM.

Notifikasi panel juga muncul untuk **Ekspor Berhasil** (simpan berkas), **Impor Data Berhasil**, dan **Pemulihan Cadangan Berhasil**. Tangkapan layar panel notifikasi tidak disertakan karena memuat notifikasi pribadi perangkat penguji.
