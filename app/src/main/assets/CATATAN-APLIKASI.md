# CATATAN LENGKAP APLIKASI — TUGAS KPM

> Dokumen ini berisi deskripsi lengkap aplikasi, daftar fitur, alur pemakaian, struktur data,
> dan catatan teknis untuk pemeliharaan. Bersifat pelengkap `README.md`.
>
> Versi dokumen: 1.0 · Aplikasi: **TUGAS KPM — Catat, Pantau, Lapor** · Service Worker: `ehdw-sinar-gading-v13`

---

## 1. Ringkasan Aplikasi

| Aspek | Keterangan |
|---|---|
| Nama | **TUGAS KPM** — *Catat, Pantau, Lapor* |
| Jenis | Aplikasi web (PWA) pencatatan sasaran & pemantauan layanan eHDW |
| Pengguna | Kader Pembangunan Manusia (KPM) di tingkat kampung |
| Sifat | **100% offline**, tanpa server, tanpa login daring, tanpa CDN |
| Penyimpanan | IndexedDB (utama) + localStorage (cadangan otomatis) |
| Cakupan data | 5 kelompok sasaran: Keluarga, Anak 0–59 bulan, Remaja Putri, Calon Pengantin, Ibu Hamil & Nifas |
| Keluaran | Dashboard rekap, grafik tren, laporan Excel (.xlsx), laporan PDF, backup JSON |

**Tujuan:** menggantikan pencatatan manual eHDW (Elektronik Human Development Worker) dengan
aplikasi ringan yang dapat dipakai tanpa koneksi internet, lalu menghasilkan laporan siap cetak
per bulan untuk kampung yang ditangani.

**Identitas wilayah bawaan** (bisa diubah di profil):

```
Kampung    : KAMPUNG SINAR GADING
Kecamatan  : KASUI
Kabupaten  : WAY KANAN
Posyandu   : POSYANDU CEMPAKA
PAUD       : PAUD ANISHA
```

Wilayah sasaran bawaan: dusun **SINAR GADING** (RT 001, 002), **SINAR OGAN** (RT 003),
**SUKA MERINDU** (RT 004) — semuanya dapat diedit.

---

## 2. Teknologi yang Digunakan

| Lapisan | Teknologi | Catatan |
|---|---|---|
| Markup | HTML5 statis (27 halaman) | Setiap halaman hanya kerangka + `<body data-page data-category data-root>` |
| Gaya | CSS kustom + Tailwind (hasil build statis) | `css/style.css`, `css/components.css`, `css/tailwind-output.css` — tanpa build step saat runtime |
| Logika | JavaScript ES5 (IIFE, `var`, `function`) | `js/app.js` (inti), `js/db.js` (basis data), `js/components.js` (UI), `js/umur.js` (usia) |
| Basis data | IndexedDB v2, nama DB `ehdw_sinar_gading` | Fallback transparan ke localStorage bila IndexedDB tidak tersedia |
| Grafik | Chart.js (`libs/chart.umd.min.js`) | Grafik batang kategori & grafik tren 6 bulan |
| PDF | jsPDF + jsPDF-AutoTable | Orientasi landscape, kop laporan, blok tanda tangan |
| Excel | Penulis XLSX mandiri (tanpa library) | `xlsx()`, `zipFiles()`, `crc32()` di `js/app.js` |
| Ikon | Font Awesome lokal (`libs/fontawesome/`) | Ditambah ikon SVG internal (`icon()`) |
| Offline | `manifest.json` + `sw.js` (Service Worker) | Strategi network-first untuk kode, cache-first untuk library/font |

**Tidak ada:** backend, API, autentikasi server, sinkronisasi cloud, framework JS, npm, langkah build.

---

## 3. Struktur Halaman

Aplikasi memakai pola **satu halaman HTML per tampilan**, dengan isi `<main id="app">` diisi
oleh `js/app.js` sesuai atribut `data-page`.

### 3.1 Halaman tingkat atas

| File | `data-page` | Fungsi |
|---|---|---|
| `index.html` | `index` | **Tampilan awal wajib.** Landing: sambutan, nama kampung, tombol *Mulai*, dan pemulihan backup saat start |
| `login.html` | `login` | Memilih profil KPM yang sudah ada, tombol *Lanjutkan* ke dashboard |
| `profile.html` | `profile` | Membuat profil KPM baru (nama, kampung, posyandu, PAUD, wilayah) |
| `edit-profil.html` | `edit-profile` | Mengubah profil + editor wilayah (dusun & RT) |
| `dashboard.html` | `dashboard` | Halaman utama: ringkasan, menu, pencarian cepat, status backup |
| `export.html` | `export` | Ekspor Excel/PDF, impor sasaran, backup/restore, snapshot otomatis |

### 3.2 Folder `tambah-data/`

| File | `data-page` / `data-category` | Fungsi |
|---|---|---|
| `index.html` | `tambah-index` | Memilih kategori sasaran + kartu impor XLSX |
| `keluarga.html` | `tambah-form` / `keluarga` | Formulir data keluarga |
| `anak.html` | `tambah-form` / `anak` | Formulir data anak 0–59 bulan |
| `remaja.html` | `tambah-form` / `remaja` | Formulir data remaja putri |
| `catin.html` | `tambah-form` / `catin` | Formulir data calon pengantin |
| `ibu.html` | `tambah-form` / `ibu` | Formulir data ibu hamil & nifas |

### 3.3 Folder `pemantauan/`

| File | `data-page` / `data-category` | Fungsi |
|---|---|---|
| `index.html` | `monitor-index` | Memilih kategori pemantauan |
| `keluarga.html` | `monitor-list` | Daftar sasaran + status kelengkapan per bulan |
| `anak.html` | `monitor-list` | idem |
| `remaja.html` | `monitor-list` | idem |
| `catin.html` | `monitor-list` | idem |
| `ibu.html` | `monitor-list` | idem (menyembunyikan sasaran lewat HPL + 13 bulan) |

Halaman yang sama juga dipakai sebagai `monitor-form` (`?kategori=…&nik=…`) untuk mengisi
indikator layanan.

### 3.4 Folder `data-sasaran/`

| File | `data-page` / `data-category` | Fungsi |
|---|---|---|
| `index.html` | `data-index` | Rekap bulanan, tren 6 bulan, analisis kerja |
| `keluarga.html` … `ibu.html` | `data-list` | Daftar sasaran per kategori (filter bulan + pencarian) |
| `detail.html` | `detail` | Detail sasaran: relasi keluarga, informasi, status layanan bulan |
| `edit.html` | `tambah-form` (mode edit) | Mengubah data sasaran |
| `hapus.html` | `hapus` | Konfirmasi hapus sasaran (dengan proteksi & cascade) |

---

## 4. Alur Penggunaan

```
Buka aplikasi
   │
   ▼
index.html  ──►  Tekan "Mulai"
   │                 │
   │                 ├── Profil sudah ada  ──► login.html ──► dashboard.html
   │                 └── Belum ada profil  ──► profile.html ──► dashboard.html
   │
   ▼
dashboard.html
   ├── Tambah Data     → tambah-data/index.html → formulir per kategori
   ├── Pemantauan      → pemantauan/index.html  → daftar sasaran → isi indikator
   ├── Data Sasaran    → data-sasaran/index.html → rekap → detail/edit/hapus
   └── Export / Import → export.html            → Excel, PDF, JSON, snapshot
```

### Pengecualian penting: *launch guard*

Setiap peluncuran aplikasi **selalu dimulai dari `index.html`**. Bila pengguna menutup
aplikasi lalu membukanya lagi dari tautan/halaman lain, `start()` memeriksa penanda sesi
(`sessionStorage: ehdw_app_running`). Jika tidak ada sesi aktif, pengguna langsung diarahkan
(`location.replace`) ke `index.html`.

Perilaku terkait:
- Tombol **Keluar** mengarah ke `index.html` dan membersihkan penanda sesi.
- Navigasi antar halaman selama aplikasi masih terbuka tetap normal (tidak dipaksa ke index).

---

## 5. Daftar Fitur Lengkap

### 5.1 Profil KPM & Wilayah

- Formulir profil: **Nama KPM** (min. 3 karakter, hanya huruf), **Nama Kampung**, **Posyandu**, **PAUD** (semua wajib).
- **Editor wilayah dinamis**: tambah/hapus dusun, isi daftar RT per dusun (input angka + koma, otomatis dibersihkan & dinormalisasi menjadi `001, 002`).
- Data profil dipakai otomatis pada kop laporan Excel/PDF (kampung, kecamatan, kabupaten, posyandu, PAUD, nama KPM).
- Profil hanya satu (record pertama pada store `profil`); halaman `login.html` menampilkan pilihan profil untuk melanjutkan.

### 5.2 Pencatatan Sasaran (5 kategori)

| Kategori | Store | Kunci unik | Nama tampil | Warna |
|---|---|---|---|---|
| Keluarga Sasaran | `keluarga` | `nik_kk` | `nama_kk` | `#2e7d32` hijau |
| Anak 0–59 Bulan | `anak` | `nik` | `nama` | `#1565c0` biru |
| Remaja Putri | `remaja` | `nik` | `nama` | `#f59e0b` kuning |
| Calon Pengantin | `catin` | `nik` | `nama` | `#8b5cf6` ungu |
| Ibu Hamil & Nifas | `ibu` | `nik` | `nama` | `#e05d44` oranye |

Fitur formulir:
- **Validasi ketat**: NIK/Nomor KK harus **tepat 16 digit angka**; nama min. 3 karakter & hanya huruf; tanggal lahir tidak boleh masa depan; tanggal pernikahan tidak boleh masa lalu; alamat min. 5 karakter (opsional).
- **Umur otomatis** dihitung dari tanggal lahir (`EHDWUmur`) dan ditampilkan langsung saat mengetik.
- **Lokasi berjenjang**: dropdown *Dusun* → dropdown *RT* yang isinya mengikuti dusun terpilih (dari profil).
- **Field khusus per kategori**:
  - Anak: jenis kelamin, nama ayah, nama ibu.
  - Catin: pernikahan ke-, tanggal pernikahan.
  - Ibu: kehamilan ke-, **TPH** (taksiran persalinan/hari pertama haid terakhir), **TPL** (tanggal perkiraan lahir).
- **Relasi keluarga otomatis** melalui **Nomor KK**: anggota keluarga tertaut ke data `keluarga`, dan detail keluarga menampilkan seluruh anggotanya.
- Field Posyandu & PAUD terbaca-saja (readonly) mengikuti profil.
- **Perlindungan perubahan**: jika ada isian belum disimpan lalu pengguna pindah halaman, muncul konfirmasi (*guard unsaved changes*).
- **Mode edit** memakai formulir yang sama, terisi data lama, dan menyimpan perubahan di kunci yang sama.

### 5.3 Kondisi / Status Sasaran per Bulan

Kondisi disimpan **terpisah per bulan** (store `status_sasaran`, id = `kategori:nik:bulan`),
sehingga riwayat penilaian tidak saling menimpa.

| Kategori | Pilihan kondisi |
|---|---|
| Keluarga | Normal, Rentan |
| Anak | Normal, Gizi Kurang, Gizi Buruk, Stunting |
| Remaja | Normal, Anemia |
| Catin | *tidak ada kondisi* |
| Ibu | Bumil KEK, Bumil RESTI, Nifas (bisa kombinasi KEK + RESTI; **Nifas berdiri sendiri**) |

Warna badge: hijau (Normal), kuning/amber (Rentan, Gizi Kurang, Anemia, KEK/RESTI), merah (Gizi Buruk), khusus (Stunting/Anemia/Nifas memakai warna berbeda di panel kondisi).

### 5.4 Pemantauan Layanan

Inti aplikasi: mencatat **"Mendapat" / "Tidak mendapat"** untuk setiap indikator layanan per sasaran per bulan.

Mekanisme indikator:
- **Indikator dasar** selalu tampil (dengan syarat usia/trimester tertentu).
- **Indikator tambahan** muncul **kondisional** mengikuti kondisi sasaran bulan tersebut.
- **Kumulatif**: imunisasi/trimester yang sudah lewat tetap tampil & dapat dikoreksi; jawaban bulan sebelumnya otomatis diwarisi (carry-forward).
- **Bulanan**: indikator tumbuh kembang & BKB/PAUD dinilai setiap bulan.
- **Periode**: indikator remaja putri direkap per **semester** (Jan–Jun / Jul–Des).
- **Sekali**: indikator calon pengantin dinilai satu kali.
- **Kedaluwarsa otomatis**: sasaran ibu hamil disembunyikan bila bulan pemantauan melewati **HPL + 13 bulan**; anak > 59 bulan tidak lagi menampilkan layanan anak; remaja di luar 10–24 tahun tidak menampilkan layanan remaja.
- Indikator tambahan per kategori:
  - Keluarga *Rentan* → Pendampingan TPK, Bantuan Sosial, Ketahanan Pangan (5 → 8 indikator).
  - Anak *Gizi Kurang/Gizi Buruk/Stunting* → Tambahan Gizi, Konseling Gizi (8 → 10 indikator).
  - Ibu *KEK/RESTI* → TP-PMT (10 → 11 indikator).
  - Ibu *Nifas* → hanya Periksa Nifas & KB Pasca Bersalin (2 indikator).

Fitur pendukung pemantauan:
- **Panel status** menjelaskan mengapa indikator yang tampil berjumlah sekian (mis. "Usia kehamilan bulan ke-5 …").
- **Penyimpanan semua-atau-tidak**: formulir menolak simpan bila ada indikator belum dijawab (kecuali kategori tanpa indikator).
- **Urungkan (Undo)**: toast "Pemantauan tersimpan" menyediakan aksi **Urungkan** selama 5 detik yang mengembalikan jawaban lama secara transaksional (journal before/after).
- **Pindah otomatis Remaja → Catin**: bila sasaran remaja ditandai *Akan Menikah*, data dipindahkan ke kategori Catin (`asal_kategori: dari_remaja`) lalu formulir Catin dibuka.
- **Daftar pemantauan** punya pencarian nama/NIK, filter bulan, dan chip status **SUDAH / BELUM / SEBAGIAN**.

### 5.5 Dashboard

- **Kartu sambutan**: nama kampung, "Halo, {Nama KPM}", indikator koneksi & status backup.
- **Kartu ringkasan "Rekap sasaran bulanan"**: dropdown bulan, jumlah sasaran per kategori, baris kelengkapan pemantauan, grafik batang per kategori, daftar rincian.
- **Menu utama (4 kartu)**: Tambah Data, Pemantauan, Data Sasaran (dengan jumlah), Export / Import.
- **Pencarian cepat global** (collapsible): pill pencarian yang bisa dibuka/tutup; mencari nama & NIK lintas kategori; navigasi keyboard (Esc membersihkan lalu menutup, Enter membuka hasil pertama); otomatis menutup bila idle.
- **Kartu kesehatan data**: peringatan bila belum pernah backup, status snapshot otomatis.
- **Catatan kaki**: pengingat alur kerja & privasi data.

### 5.6 Data Sasaran

- **Rekap bulanan** ("Periode laporan"): total sasaran terdaftar vs terisi, grafik tren **6 bulan terakhir**, rekap sasaran & kondisi dengan chip per status, serta baris ringkas per kategori.
- **Daftar per kategori**: filter bulan ("Semua bulan" atau bulan tertentu), pencarian nama/NIK, badge kondisi, tombol *Lihat*.
- **Detail sasaran**:
  - Hero sasaran dengan badge kondisi bulan terpilih.
  - **Kartu relasi**: anggota keluarga (untuk data KK) atau keluarga tertaut + saudara (untuk anggota).
  - **Informasi sasaran**: tabel detail semua field.
  - **Analisis layanan**: ring persentase kelengkapan, daftar layanan dengan tanda ✓ (mendapat), ✗ (tidak mendapat), dan status belum dinilai.
  - Tombol **Edit** dan **Hapus**.
- **Hapus data**:
  - Keluarga **tidak boleh dihapus** bila masih memiliki anggota.
  - Penghapusan sasaran ikut menghapus data `pemantauan` dan `status_sasaran` terkait (cascade).
  - Selalu melalui konfirmasi modal.

### 5.7 Ekspor (Excel & PDF)

Pemilih **periode ekspor**:
- Centang "Semua bulan" **atau** pilih satu/beberapa bulan tertentu.

Empat tombol keluaran:
| Tombol | Isi |
|---|---|
| **Excel Data Sasaran** | Sheet data sasaran per kategori (kolom rapi, lebar kolom otomatis, status berwarna) |
| **Excel Hasil Pemantauan** | Sheet hasil pemantauan per sasaran/indikator/bulan |
| **PDF Data Sasaran** | Landscape, kop laporan kampung, tabel per bulan, blok tanda tangan |
| **PDF Hasil Pemantauan** | Sama, ditambah tabel **REKAP** pemantauan |

Detail ekspor:
- Nama file otomatis memuat jenis, periode, dan ekstensi.
- Setelah file dibuat, muncul pilihan **Bagikan** (Web Share API bila tersedia) dan **Simpan** (unduh biasa).
- Teks sel dinormalisasi (huruf kapital untuk identitas) agar konsisten dengan format laporan resmi.
- Penulisan XLSX dilakukan sendiri (ZIP + CRC32) sehingga tetap berjalan offline tanpa library tambahan.

### 5.8 Impor Data Sasaran (XLSX)

- Kartu **Impor Data Sasaran** tersedia di `export.html` dan di halaman `tambah-data/index.html`.
- Membaca workbook, mengenali header (fleksibel: nama/`nama`, NIK/`nik`, tanggal lahir, dusun, RT, dll.), lalu memetakan ke kategori.
- **All-or-nothing**: bila satu baris gagal validasi, tidak ada data yang disimpan; kesalahan dilaporkan per baris.
- Baris dengan kunci sama (NIK/KK) diperbarui, bukan diduplikasi.

### 5.9 Backup, Restore & Snapshot

- **Backup Data (JSON)**: membuat `backup-ehdw-sinar-gading.json` berisi seluruh store + metadata (`exported_at`), sekaligus menyimpan salinan ke store `backup`.
- **Restore**: pilih file JSON → konfirmasi → seluruh data diganti → halaman dimuat ulang.
- **Snapshot otomatis**: bila opsi *Auto Backup Aktif*, snapshot dibuat otomatis setiap **24 jam** setelah ada perubahan data (penanda `ehdw_last_auto_backup`).
- **Riwayat Snapshot Otomatis**: daftar snapshot (tanggal & ukuran) dengan aksi **Pulihkan** atau **Hapus**.
- **Toggle Auto Backup**: Aktif / Nonaktif (disimpan di `ehdw_auto_backup`).
- Pemulihan juga bisa dilakukan langsung dari halaman awal (`index.html`) melalui input file backup saat start.

### 5.10 PWA & Offline

- `manifest.json`: nama, ikon, `start_url: ./index.html`, mode `standalone`.
- `sw.js`:
  - `CACHE_NAME = "ehdw-sinar-gading-v13"`.
  - Daftar `ASSETS` di-precache saat `install`; cache lama dihapus saat `activate`.
  - **Network-first** untuk halaman & skrip aplikasi (agar pembaruan langsung terpakai).
  - **Cache-first** untuk library & font (Chart.js, jsPDF, Font Awesome).
  - Fallback ke cache saat offline.
- Service Worker tidak didaftarkan bila aplikasi dibuka lewat protokol `file:`.

### 5.11 Tampilan, Mode Gelap & Responsif

- **Mode gelap otomatis** mengikuti `prefers-color-scheme: dark` — seluruh komponen (form, dropdown, badge, navigasi bawah, kartu menu, panel kondisi, galeri ekspor, snapshot) punya varian gelap dengan kontras terverifikasi.
- Semua 27 halaman memuat `<meta name="color-scheme" content="light dark">` agar kontrol bawaan browser ikut menyesuaikan.
- **Desain responsif** diuji pada lebar 280–430 px:
  - Judul bagian ("Rekap sasaran bulanan") tetap satu baris pada lebar normal dan boleh turun baris (tanpa elipsis/pemotongan) pada layar sangat sempit.
  - Pemilih bulan menyusut bertahap (165 → 100 → 86 px) pada titik henti ≤480 px dan ≤380 px.
  - Grid kategori grafik, editor wilayah, dan padding kartu menyesuaikan pada ≤360 px.
- Transisi dihormati: `prefers-reduced-motion` menonaktifkan animasi.

### 5.12 Aksesibilitas

- `aria-live` pada pesan kesalahan & toast.
- Radio/checkbox kustom tetap memakai input asli (visually-hidden) sehingga terbaca pembaca layar.
- Label eksplisit pada setiap input, termasuk `aria-label` untuk tombol ikon.
- Target sentuh besar, kontras teks memenuhi standar pada kedua mode warna.

---

## 6. Struktur Data

### 6.1 IndexedDB — `ehdw_sinar_gading` (versi 2)

| Store | keyPath | Isi pokok |
|---|---|---|
| `profil` | `id` (auto) | `nama_kpm`, `kampung`, `wilayah[{dusun, rt[]}]`, `posyandu`, `paud` |
| `keluarga` | `nik_kk` | `nama_kk`, `dusun`, `rt`, `alamat`, `created_at` |
| `anak` | `nik` | `nama`, `nik`, `no_kk`, `tgl_lahir`, jenis kelamin, nama ayah/ibu, `dusun`, `rt` |
| `remaja` | `nik` | `nama`, `nik`, `no_kk`, `tgl_lahir`, `status_nikah`, `dusun`, `rt` |
| `catin` | `nik` | + `pernikahan_ke`, `tgl_pernikahan`, `asal_kategori` |
| `ibu` | `nik` | + `kehamilan_ke`, `tph`, `tpl` |
| `pemantauan` | `id` (auto) | `kategori`, `nik_sasaran`, `indikator_id`, `jawaban` (`ya`/`tidak`), `periode`, `bulan_pemantauan` (`YYYY-MM`), `tgl_pemantauan`, `nama_kpm` |
| `status_sasaran` | `id` (`kategori:nik:bulan`) | `kondisi` (string atau array untuk ibu), `bulan_pemantauan`, `nama_kpm` |
| `backup` | `id` (auto) | `timestamp`, `data` (JSON snapshot), `size` |

### 6.2 localStorage

| Kunci | Fungsi |
|---|---|
| `ehdw_auto_backup` | `"true"` / `"false"` — status Auto Backup |
| `ehdw_last_auto_backup` | timestamp snapshot otomatis terakhir |
| `ehdw_last_backup` | timestamp backup manual terakhir |
| `ehdw_sinar_gading:<store>` | cadangan data bila IndexedDB tidak tersedia |
| `ehdw_app_running` (sessionStorage) | penanda sesi untuk *launch guard* |

### 6.3 API `EHDWDB` (`js/db.js`)

```
EHDWDB.all(store)            → Promise<Array>
EHDWDB.get(store, key)       → Promise<Object|null>
EHDWDB.put(store, record)    → Promise<Object>
EHDWDB.remove(store, key)    → Promise<void>
EHDWDB.clear(store)          → Promise<void>
EHDWDB.snapshot()            → Promise<Object>   // seluruh data + exported_at
EHDWDB.restore(snapshot)     → Promise<void>
```

### 6.4 API UI `EHDWUI` (`js/components.js`)

```
EHDWUI.toast(text, type, { actionLabel, duration, onAction })
EHDWUI.modal({ title, message, onConfirm })
EHDWUI.dropdown(host, { items, value, placeholder, onChange }) → { setValue }
EHDWUI.datePicker(host, { value, onChange })
EHDWUI.checkboxGroup(host, name, items, values, onChange) → { setValues }
EHDWUI.radioGroup(host, name, items, value, onChange)
```

### 6.5 API usia `EHDWUmur` (`js/umur.js`)

```
EHDWUmur.hitung(tanggalLahir, acuan)  → { tahun, bulan, hari }
EHDWUmur.totalBulan(tanggalLahir, acuan) → Number
EHDWUmur.format(tahun, bulan)         → String  ("2 tahun 3 bulan")
EHDWUmur.parse(string)                → Date|null
EHDWUmur.tambahHari(date, hari)       → Date
```

---

## 7. Indikator Layanan per Kategori

### 7.1 Keluarga (`keluarga`) — 5 dasar / 8 bila Rentan

| # | Indikator | Sifat |
|---|---|---|
| 1 | Kartu Keluarga | Bulanan |
| 2 | Air Bersih | Bulanan |
| 3 | Jamban Sehat | Bulanan |
| 4 | Sanitasi Layak | Bulanan |
| 5 | Jaminan Kesehatan | Bulanan |
| +6 | Pendampingan TPK | Hanya bila **Rentan** |
| +7 | Bantuan Sosial | Hanya bila **Rentan** |
| +8 | Ketahanan Pangan | Hanya bila **Rentan** |

### 7.2 Anak 0–59 Bulan (`anak`) — 8 dasar / 10 bila bermasalah gizi

| Indikator | Mulai usia (bulan) | Sifat |
|---|---|---|
| HB0 | 1 | Kumulatif |
| BCG & Polio 1 | 2 | Kumulatif |
| DPT-HB 1 & Polio 2 | 3 | Kumulatif |
| DPT-HB 2 & Polio 3 | 4 | Kumulatif |
| DPT-HB 3 & Polio 4 | 5 | Kumulatif |
| Campak | 10 | Kumulatif |
| Tumbuh Kembang | — | Bulanan |
| BKB / PAUD | — | Bulanan |
| + Tambahan Gizi | — | Bila Gizi Kurang / Buruk / Stunting |
| + Konseling Gizi | — | Bila Gizi Kurang / Buruk / Stunting |

### 7.3 Remaja Putri (`remaja`) — 3 indikator, periode semester

| Indikator | Sifat |
|---|---|
| Pemeriksaan Anemia | Periode (Jan–Jun / Jul–Des) |
| Tablet Tambah Darah | Periode |
| Edukasi Gizi & Kehadiran Sekolah | Periode |

Rentang usia layanan: **10–24 tahun**.

### 7.4 Calon Pengantin (`catin`) — 3 indikator, sekali

| Indikator | Sifat |
|---|---|
| Tablet Tambah Darah | Sekali |
| Pemeriksaan Kesehatan / Vaksin Pra-Nikah | Sekali |
| Bimbingan Perkawinan | Sekali |

### 7.5 Ibu Hamil & Nifas (`ibu`) — 10 / 11 / 2 indikator

| Indikator | Mulai trimester | Sifat |
|---|---|---|
| Periksa Trimester I (ANC 1) | 1 | Kumulatif |
| Periksa Trimester I (ANC 2) | 1 | Kumulatif |
| Periksa Trimester II (ANC 3) | 4 | Kumulatif |
| Periksa Trimester II (ANC 4) | 4 | Kumulatif |
| Periksa Trimester III (ANC 5) | 7 | Kumulatif |
| Periksa Trimester III (ANC 6) | 7 | Kumulatif |
| Tablet Tambah Darah | — | Bulanan |
| Konseling Gizi | — | Bulanan |
| Imunisasi TT | — | Kumulatif |
| Kelas Ibu Hamil | — | Bulanan |
| + TP-PMT | — | Bila **Bumil KEK / RESTI** |
| Fase Nifas: Periksa Nifas, KB Pasca Bersalin | — | Menggantikan semua di atas bila kondisi **Nifas** |

---

## 8. Catatan Teknis & Pemeliharaan

### 8.1 Menjalankan aplikasi

```powershell
cd "c:\Users\usER\OneDrive\Desktop\TUGAS KPM - APK"
python -m http.server 8000
```

Buka `http://localhost:8000/index.html`. **Jangan** membuka lewat `file://` bila ingin
Service Worker/PWA aktif.

### 8.2 Aturan penting saat mengubah aset

1. **Selalu naikkan `CACHE_NAME`** di `sw.js` (mis. `v13` → `v14`) setiap kali `style.css`,
   `app.js`, atau HTML diubah — jika tidak, pengguna bisa menerima CSS/JS lama dari cache.
2. Saat menguji setelah perubahan CSS, kosongkan cache: unregister Service Worker + hapus semua
   cache, atau tambahkan query `?nocache=N` pada URL.
3. **Jangan menggelapkan gaya cetak.** Blok berikut harus tetap terang karena dipakai PDF:
   `.report-document`, `.report-table th`, serta `body`/`.app-shell` di dalam `@media print`.
4. Urutan media query responsif berpengaruh — hindari mendefinisikan ulang aturan yang sama di
   blok `max-width: 360px` karena akan membatalkan aturan `max-width: 380px`.
5. Perubahan mode gelap diletakkan **di dalam** `@media (prefers-color-scheme: dark)` pada
   `css/style.css`, memakai variabel `--paper`, `--ink`, `--line`, `--green`, dsb.
6. Audit kontras komponen bergradien harus memeriksa `backgroundImage`, bukan hanya
   `backgroundColor` (gradien membuat `backgroundColor` terbaca transparan).

### 8.3 Konvensi kode

- ES5 konsisten: `var`, `function`, IIFE, `"use strict"` — tidak memakai `let/const/arrow/async`.
- Semua teks yang masuk DOM dilewatkan `esc()` untuk mencegah HTML injection.
- Navigasi selalu lewat helper `link(path, query)` yang memperhitungkan `data-root`
  (agar aplikasi tetap benar saat dipasang di sub-folder).
- Bulan selalu berformat `YYYY-MM`; label Indonesia memakai `monthLabel()`.

### 8.4 Uji cepat setelah perubahan

1. Buka `index.html` → tekan *Mulai* → pastikan masuk ke `login.html`/`profile.html`.
2. Buka `dashboard.html` langsung tanpa sesi → harus dialihkan ke `index.html`.
3. Tambah satu sasaran tiap kategori, isi pemantauan satu bulan, cek badge status.
4. Buka `export.html`, buat Excel & PDF satu bulan, lalu backup JSON.
5. Ganti tema OS ke gelap dan periksa dashboard, formulir, dan pemantauan.

---

## 9. Batasan yang Diketahui

- **Tanpa backend / sinkronisasi cloud** — data hanya ada di perangkat/browser yang dipakai.
- **Data terikat per browser & origin**; menghapus data situs akan menghapus seluruh data (karena itu backup rutin disarankan).
- **Backup otomatis minimal 24 jam sekali** dan hanya berjalan saat ada perubahan data.
- **Unduhan file selalu butuh aksi pengguna** (tombol *Simpan*); tidak ada unduhan otomatis di latar belakang.
- **Web Share API** hanya tersedia pada browser yang mendukung; jika tidak, hanya opsi Simpan.
- **Impor XLSX** bergantung pada struktur header yang dikenali; format baru perlu pemetaan tambahan.
- **Cetak PDF** mengikuti gaya terang meskipun aplikasi sedang mode gelap (agar hasil cetak hemat tinta & sesuai format resmi).

---

## 10. Ringkasan Fitur dalam Satu Daftar

1. Profil KPM tunggal + editor wilayah (dusun & RT) dinamis.
2. Pencatatan 5 kategori sasaran dengan validasi NIK/KK 16 digit.
3. Perhitungan umur otomatis dan validasi tanggal cerdas.
4. Relasi keluarga otomatis melalui Nomor KK (anggota ↔ kepala keluarga).
5. Formulir khusus per kategori (anak, remaja, catin, ibu hamil).
6. Kondisi/status sasaran tersimpan per bulan (riwayat tidak tertimpa).
7. Pemantauan indikator layanan: dasar, kondisional, kumulatif, bulanan, periode, sekali.
8. Fase nifas khusus dan kedaluwarsa otomatis ibu hamil (HPL + 13 bulan).
9. Penolakan tampilan layanan di luar rentang usia (anak > 59 bulan, remaja 10–24 tahun).
10. Simpan semua-atau-tidak + tombol **Urungkan** transaksional.
11. Pindah otomatis Remaja → Catin saat akan menikah.
12. Daftar pemantauan dengan pencarian, filter bulan, dan chip SUDAH/BELUM/SEBAGIAN.
13. Dashboard rekap bulanan, grafik kategori, kelengkapan pemantauan.
14. Pencarian cepat global collapsible dengan dukungan keyboard.
15. Data Sasaran: rekap bulanan, tren 6 bulan, analisis kondisi, daftar & detail.
16. Detail sasaran lengkap dengan ring persentase dan status per layanan.
17. Edit & hapus dengan proteksi keluarga dan penghapusan turunan (cascade).
18. Ekspor Excel & PDF (Data Sasaran dan Hasil Pemantauan) dengan filter bulan.
19. Kop laporan otomatis (kampung, kecamatan, kabupaten, posyandu, PAUD, nama KPM) + tanda tangan.
20. Impor data sasaran dari XLSX dengan validasi all-or-nothing.
21. Backup JSON, restore, snapshot otomatis 24 jam, riwayat snapshot (pulihkan/hapus), toggle Auto Backup.
22. PWA offline dengan Service Worker (network-first kode, cache-first library).
23. Mode gelap otomatis dan desain responsif 280–430 px tanpa teks terpotong.
24. Guard perubahan belum tersimpan dan *launch guard* yang selalu memulai dari `index.html`.
25. Aksesibilitas: `aria-live`, label eksplisit, dukungan `prefers-reduced-motion`, `color-scheme`.

---

*Dokumen ini dibuat untuk keperluan dokumentasi internal aplikasi TUGAS KPM.*
