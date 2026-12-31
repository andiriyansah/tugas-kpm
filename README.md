# TUGAS KPM — Alat Bantu Lapangan Kader KPM (Offline)

Aplikasi Android untuk **Kader Pembangunan Manusia (KPM)**: mencatat data sasaran keluarga, anak, remaja putri, calon pengantin, serta ibu hamil/nifas; mengisi pemantauan indikator layanan per bulan; dan membuat laporan Excel/PDF. Aplikasi bekerja **penuh secara offline** di perangkat, dengan **sinkronisasi cloud sebagai fitur tambahan opsional**.

## Tujuan & posisi aplikasi

- **Alat bantu kerja lapangan (field companion)**, bukan aplikasi resmi Kementerian Desa dan Pembangunan Daerah Tertinggal (Kemendes PDT) dan **bukan pengganti aplikasi eHDW**.
- Dibuat untuk mempercepat **pendataan dan pemantauan** program pemerintah terkait **P3S (Percepatan Pencegahan dan Penurunan Stunting)** di lapangan, terutama di wilayah **blank spot** (tanpa sinyal internet), sekaligus menjadi alternatif yang lebih sederhana dibanding aplikasi KPM Android resmi yang dirasa ribet.
- **Alur kerja**: kader KPM mendata/memantau sasaran di lapangan memakai aplikasi ini → hasilnya diekspor (Excel/PDF) atau dibagikan ke **admin desa** → admin desa menginputkan data tersebut ke **aplikasi resmi eHDW (e-Human Development Worker)** milik Kemendes PDT. Aplikasi ini **tidak terintegrasi langsung** ke eHDW.
- **Cloud (Supabase/Google Sheets/REST) tetap fitur tambahan opsional** yang dibutuhkan **admin desa untuk menangkap seluruh data kader di wilayah desanya** (konsolidasi data sebelum diinput ke eHDW), bukan pengganti eHDW.
- Modul pendataan/pemantauan mengikuti kebutuhan lapangan saat ini; bila Kementerian mengubah modul resmi di kemudian hari, penyesuaian akan dilakukan lewat pembaruan aplikasi.

| | |
|---|---|
| **Nama aplikasi** | TUGAS KPM |
| **Package Android** | `com.desa.ehdw.tugaskpm` |
| **Versi** | 1.0 (`versionCode` 1) |
| **Platform** | Android 7.0+ (`minSdk` 24), `targetSdk` 37 |
| **Teknologi** | WebView offline-first (HTML/CSS/JS + IndexedDB) + lapisan native Kotlin (bridge, file, notifikasi, pengingat) |
| **Penyimpanan utama** | IndexedDB perangkat (`EHDWDB`, DB versi 3) |
| **Cloud (opsional)** | Supabase (utama), Google Sheets/Apps Script, REST kustom (eksperimental) — konsolidasi data kader/admin desa |
| **Status pengujian** | `e2e.mjs` 59/59 lulus · `tahun-pendataan.mjs` 9/9 lulus · `tests/admin/e2e.mjs` 21/21 lulus · uji HP fisik & Supabase asli terdokumentasi di `tests/cloud/LAPORAN.md` |

## Rilis & unduhan

Paket siap pakai tersedia di halaman **GitHub Releases** repo ini ([`releases/latest`](https://github.com/andiriyansah/tugas-kpm/releases/latest)):

| Berkas | Untuk | Keterangan |
|---|---|---|
| `TUGAS-KPM-Kader-v1.0.0.apk` | Aplikasi kader (Android 7.0+) | APK debug bertanda tangan debug; izinkan pemasangan dari sumber tidak dikenal saat memasang |
| `TUGAS-KPM-Dashboard-Admin-1.0.0-portable.exe` | Dashboard Pantau Admin (Windows 10/11 64-bit) | Portable, tanpa instalasi; ikon TUGAS KPM; integrasi manual ke Supabase / Google Sheets / REST kustom |

## Tangkapan layar

Semua tampilan UI (35 tangkapan layar: layar awal, beranda kosong/terisi, pencarian, formulir 5 kategori, pemantauan, data sasaran, detail/edit/hapus, ekspor & impor, seluruh kartu Pengaturan Umum, modal, serta komponen dropdown/toast/validasi) tersedia di **[docs/GALERI.md](docs/GALERI.md)**. Galeri dibuat otomatis dengan data uji lewat `node tools/capture-galeri.mjs`.

| Layar sambutan | Beranda (terisi) | Tambah Data | Form Pemantauan |
|---|---|---|---|
| ![Layar sambutan](docs/images/layar-sambutan.png) | ![Beranda terisi](docs/images/beranda-terisi.png) | ![Tambah data](docs/images/tambah-data.png) | ![Form pemantauan](docs/images/form-pemantauan.png) |

| Data Sasaran | Ekspor & Impor (Laporan Siap) | Pengaturan Umum | Tentang Aplikasi |
|---|---|---|---|
| ![Data sasaran](docs/images/data-sasaran.png) | ![Laporan siap](docs/images/laporan-siap.png) | ![Pengaturan umum](docs/images/pengaturan-umum.png) | ![Tentang aplikasi](docs/images/pengaturan-tentang.png) |

## Fitur utama

- **Pendataan sasaran** lima kategori: Keluarga Sasaran, Anak 0–59 Bulan, Remaja Putri, Calon Pengantin, Ibu Hamil & Nifas — termasuk validasi isian, perpindahan Remaja → Calon Pengantin, dan riwayat siapa yang membuat/mengubah.
- **Pemantauan bulanan** indikator layanan per sasaran, kondisi sasaran per bulan, pemantauan pasca salin, dan rekap kelengkapan.
- **Beranda** dengan sapaan, pencarian global (nama/NIK/No. KK), rekap data sasaran (grafik batang/garis), menu aksi, kartu status cloud (hanya bila cloud diatur), dan kapsul **Tahun Pendataan**.
- **Pengaturan Umum** berbentuk akordeon: Profil KPM, Wilayah sasaran (dusun & RT), Tahun Pendataan, Pengingat Bulanan, Cadangan & Pemulihan Data, Koneksi Cloud (Opsional), Tentang Aplikasi, dan Keluar Aplikasi.
- **Tahun Pendataan**: bawaan mengikuti tahun berjalan secara otomatis; dapat dikunci manual. Membatasi data cloud yang ditarik (pull) dan pilihan bulan di rekap/daftar/detail.
- **Cadangan lokal**: tombol simpan cadangan JSON, impor file cadangan, cadangan otomatis harian (maks. 14 snapshot) dengan riwayat pulihkan/hapus. Cadangan JSON menyimpan **data + seluruh pengaturan**, termasuk konfigurasi cloud, dengan konfirmasi tambahan bila koneksi cloud berbeda saat pemulihan.
- **Ekspor & Impor**: laporan **Data Sasaran** dan **Hasil Pemantauan** ke Excel (`.xlsx`) atau PDF, tombol Bagikan/Simpan, serta impor Data Sasaran dari Excel.
- **Sinkronisasi cloud opsional** (untuk konsolidasi data kader oleh admin desa): antrean offline (outbox), debounce ±2 detik, retry bertingkat, tarik berkala 60 detik, konflik *last-write-wins*, tombstone hapus, kursor inkremental, audit log. Tombol **Lihat SQL Supabase** menyediakan salinan `schema.sql` langsung di aplikasi.
- **Pengingat Bulanan**: notifikasi di panel notifikasi Android pada H-5 sebelum ganti bulan pukul 08.00, hanya jika pendataan/pemantauan bulan berjalan belum selesai; bisa diaktifkan/nonaktifkan di Pengaturan Umum.
- **Seluruh aset lokal**: Font Awesome, Chart.js, jsPDF, jsPDF-AutoTable, dan CSS Tailwind terkompilasi — tanpa CDN, tanpa internet.

## Arsitektur singkat

```mermaid
flowchart TD
  subgraph HP["Perangkat Android (offline-first)"]
    UI["Halaman WebView<br/>index, dashboard, tambah-data, pemantauan, data-sasaran, export, edit-profil"]
    APP["js/app.js<br/>alur halaman, formulir, rekap, laporan"]
    CMP["js/components.js<br/>dropdown, date picker, radio/checkbox, toast, modal, akordeon"]
    DB["js/db.js — IndexedDB v3<br/>profil, sasaran, pemantauan, status_sasaran, backup, outbox, sync_meta"]
    CLOUD["js/cloud-sync.js<br/>antrean, push/pull, LWW, kursor, retry, Tahun Pendataan"]
    NATIVE["MainActivity.kt + ReminderScheduler/Receiver<br/>AndroidBridge: file, share, notifikasi, pengingat"]
    UI --> APP --> CMP
    APP --> DB
    APP --> CLOUD --> DB
    APP --> NATIVE
  end
  CLOUD -. HTTPS via AndroidBridge.httpRequest .-> SUPA[(Supabase / PostgREST)]
  CLOUD -. HTTPS .-> GAS[(Google Apps Script + Sheets)]
  CLOUD -. HTTPS .-> REST[(REST kustom — eksperimental)]
  NATIVE --> PANEL[[Panel notifikasi Android / folder Download / aplikasi berbagi]]
```

Prinsip utama:

1. **Data lokal adalah sumber kerja.** Semua fitur berjalan tanpa cloud; data tidak meninggalkan HP kecuali admin mengatur penyedia cloud.
2. **Cloud hanya fitur tambahan.** Tanpa konfigurasi cloud, kartu cloud di Beranda tersembunyi dan tidak ada permintaan jaringan. Cloud dipakai admin desa untuk menangkap seluruh data kader di wilayahnya; hasil akhir tetap diinput ke eHDW resmi.
3. **Satu project Supabase = satu kampung/desa**, untuk 2–20 kader. Semua kader dapat saling mengubah data dengan jejak `created_by_*`, `updated_by_*`, dan `audit_log`.
4. **Tidak ada login asli**: kader memilih/mengisi profil (`kader_id`, `nama_kpm`); `profil` tidak disinkronkan ke cloud.
5. **Tidak ada rahasia di repositori.** URL dan kunci cloud diisi pengguna di aplikasi dan disimpan di perangkat.

## Dashboard Pantau Admin (aplikasi desktop)

Selain aplikasi kader, repo ini menyertakan **Dashboard Pantau Admin** berbentuk **aplikasi desktop Windows portable** (Electron) di folder [`dashboard-admin/`](dashboard-admin/):

- **Integrasi manual, tiga penyedia**: **Supabase** (Project URL + anon/publishable key, disarankan), **Google Sheets** (URL Web App Apps Script + Kode Desa/Token + PIN opsional; skrip terbaru punya aksi baca `dashboard`), dan **REST Kustom** (`/sync/ping` + `/dashboard/data`). Tidak ada URL/key bawaan di aplikasi; konfigurasi tersimpan di komputer admin saja. Read-only, tanpa login.
- **Fitur**: Ikhtisar (KPI, tren bulanan, sebaran dusun, kelengkapan per kategori), Data Sasaran **dipisah per kategori pada sub-tab berbeda** (Keluarga, Anak, Remaja, Catin, Ibu) + detail & riwayat pemantauan, Pemantauan (sub-tab per kategori; tiap sasaran dapat dibuka untuk melihat indikator yang sudah terisi Ya/Tidak dan yang belum diisi; rekap indikator Ya/Tidak/belum), Kader & Audit log, Ekspor Excel/PDF **dengan format yang sama seperti ekspor aplikasi kader** (lembar per kategori, kop laporan & tanda tangan PDF), filter global tahun (termasuk semua tahun)/bulan/kategori/dusun/RT/posyandu/kader.
- **View Supabase baru**: `v_sasaran_pantau` dan `v_audit_log` (tambahan di `supabase/schema.sql`). Di menu **Koneksi Data → Supabase** tersedia tombol **Lihat SQL Dashboard (schema.sql)** berisi salinan lengkap skema + tombol **Salin SQL**, jadi admin tidak perlu mencari file; tinggal tempel di Supabase SQL Editor lalu Run.
- **Berkas portable siap pakai**: `dashboard-admin/dist/TUGAS-KPM-Dashboard-Admin-1.0.0-portable.exe` (dibangun dengan `npm install && npm run dist` di `dashboard-admin/`).
- Panduan lengkap: [`docs/PANDUAN_ADMIN.md`](docs/PANDUAN_ADMIN.md). Tangkapan layar: [`docs/GALERI.md`](docs/GALERI.md) bagian Dashboard Pantau Admin.

| Ikhtisar | Data Sasaran | Pemantauan | Koneksi Data |
|---|---|---|---|
| ![Ikhtisar admin](docs/images/admin-03-ikhtisar.png) | ![Data sasaran admin](docs/images/admin-04-sasaran.png) | ![Pemantauan admin](docs/images/admin-06-pemantauan.png) | ![Koneksi admin](docs/images/admin-09-koneksi.png) |

## Struktur folder

```text
.
├─ app/                                  # Modul aplikasi Android
│  ├─ build.gradle.kts                   # applicationId, versionName, konfigurasi build
│  └─ src/main/
│     ├─ AndroidManifest.xml             # izin, MainActivity, ReminderReceiver
│     ├─ java/com/desa/ehdw/tugaskpm/
│     │  ├─ MainActivity.kt              # WebView + AndroidBridge (file, share, notifikasi, pengingat)
│     │  ├─ ReminderScheduler.kt         # penjadwal AlarmManager pengingat bulanan
│     │  ├─ ReminderReceiver.kt          # penerima alarm → notifikasi panel HP
│     │  └─ ui/theme/                    # tema Compose (kerangka Activity)
│     └─ assets/                         # Aplikasi WebView (inti fitur)
│        ├─ index.html, dashboard.html, edit-profil.html, export.html, login.html, profile.html
│        ├─ tambah-data/, pemantauan/, data-sasaran/   # halaman per kategori
│        ├─ js/                          # app.js, components.js, db.js, cloud-sync.js, export/import, indikator, umur
│        ├─ css/                         # style.css, components.css, tailwind-output.css
│        ├─ libs/                        # Font Awesome, Chart.js, jsPDF, jsPDF-AutoTable + lisensi
│        ├─ icons/, tools/               # ikon & skrip pembantu
│        └─ js/supabase-schema.js        # salinan schema.sql untuk tombol "Lihat SQL Supabase"
├─ dashboard-admin/                      # Aplikasi desktop Electron: Dashboard Pantau Admin
│  ├─ main.js, preload.js                # Proses utama & jembatan HTTP/simpan berkas (https)
│  ├─ package.json                       # electron + electron-builder (target portable)
│  └─ src/                               # index.html, styles.css, app.js, vendor/ (Chart.js, xlsx, jsPDF, indicators)
├─ docs/                                 # Dokumentasi lengkap (lihat daftar di bawah)
├─ supabase/
│  ├─ schema.sql                         # skema tabel, RPC, view, trigger (aman dijalankan ulang)
│  └─ bersihkan-data-uji.sql             # opsional: kosongkan data uji
├─ tests/
│  ├─ cloud/                             # e2e.mjs, mock-server.mjs, supabase-live.mjs, tahun-pendataan.mjs, LAPORAN.md
│  └─ android/                           # helper CDP, laporan uji HP fisik
├─ tools/
│  └─ build-supabase-schema.mjs          # sinkronkan supabase/schema.sql → assets/js/supabase-schema.js
├─ build.gradle.kts, settings.gradle.kts, gradle/libs.versions.toml, gradlew(.bat)
└─ README.md
```

## Mulai cepat

### Prasyarat
- Android Studio (JDK bawaan JBR) atau JDK 17+ dan Android SDK Platform 37.
- Node.js 20+ untuk menjalankan pengujian (tanpa perlu `npm install`).
- Chrome/Edge terpasang untuk `e2e.mjs` (atau atur `CHROME_PATH`).

### Build APK debug
```powershell
# Windows PowerShell
$env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr'
.\gradlew.bat assembleDebug --console=plain
# Hasil: app\build\outputs\apk\debug\app-debug.apk
```
Atau buka folder proyek di Android Studio lalu **Run ▶**.

Pasang ke HP (opsional):
```powershell
adb install -r app\build\outputs\apk\debug\app-debug.apk
```

## Menjalankan pengujian

```bash
node tests/cloud/e2e.mjs            # 59 pemeriksaan: DB/outbox, sinkron 3 provider (mock), UI, backup+pengaturan, ekspor Excel/PDF & berbagi
node tests/cloud/tahun-pendataan.mjs # 9 pemeriksaan logika Tahun Pendataan (tanpa jaringan)
```
- `tests/cloud/supabase-live.mjs` menguji Supabase asli; isi `SUPABASE_URL` dan `SUPABASE_KEY` lewat environment variable (tidak disimpan di repo).
- `tests/cloud/mock-server.mjs` adalah server tiruan PostgREST/Supabase untuk e2e.
- `node tests/admin/e2e.mjs` menguji Dashboard Pantau Admin (**21 pemeriksaan**: ikhtisar & tabel ringkas, filter satu baris, dropdown kustom tanpa scroller, sub-tab kategori, detail sasaran tanpa scroller & tombol X, pemantauan per indikator, kader & audit, ekspor Excel/PDF format kader, pop-up SQL, koneksi manual Supabase + Google Sheets + REST kustom). Set `CAPTURE_GALERI=1` untuk memperbarui tangkapan layar admin di `docs/images/admin-*.png`.
- `tests/android/cdp.mjs` membantu memeriksa aplikasi di HP lewat Chrome DevTools Protocol (lihat `tests/cloud/LAPORAN.md`).

## Konfigurasi cloud (opsional)

1. Buat project gratis di <https://supabase.com/dashboard>.
2. Di aplikasi: **Pengaturan Umum → Koneksi Cloud (Opsional) → Supabase**, ketuk **Lihat SQL Supabase (schema.sql) → Salin SQL**.
3. Buka **SQL Editor → New query**, tempel, lalu **Run** (skrip idempoten; aman dijalankan ulang).
4. Salin **Project URL** dan **anon public key** dari **Project Settings → API** ke kolom aplikasi, lalu **Cek Koneksi** dan **Sinkronkan Sekarang**.
5. Jangan pernah memakai `service_role key` di aplikasi.

Detail lengkap: [`docs/sinkronisasi-cloud.md`](docs/sinkronisasi-cloud.md).

## Dokumentasi

| Dokumen | Isi |
|---|---|
| [`docs/GALERI.md`](docs/GALERI.md) | Galeri lengkap seluruh tampilan UI aplikasi (dengan data uji) |
| [`docs/MODUL.md`](docs/MODUL.md) | Daftar lengkap modul JavaScript, native Kotlin, halaman, skema database, API internal, dan alur data |
| [`docs/PEMBUATAN.md`](docs/PEMBUATAN.md) | Detail pembuatan: keputusan desain, model data, protokol sinkronisasi, cadangan, pengingat native, sistem UI, keamanan, pengujian, riwayat pengembangan, keterbatasan |
| [`docs/PANDUAN_PENGGUNA.md`](docs/PANDUAN_PENGGUNA.md) | Panduan pemakaian untuk kader dan admin desa |
| [`docs/PANDUAN_ADMIN.md`](docs/PANDUAN_ADMIN.md) | Panduan Dashboard Pantau Admin: menjalankan aplikasi desktop portable, persiapan Supabase, koneksi manual, fitur, ekspor, pemecahan masalah |
| [`docs/PANDUAN_PENGEMBANG.md`](docs/PANDUAN_PENGEMBANG.md) | Panduan pengembang: menyiapkan lingkungan, build, menguji, menambah fitur, merilis |
| [`docs/sinkronisasi-cloud.md`](docs/sinkronisasi-cloud.md) | Protokol & langkah pemasangan Supabase / Google Sheets / REST kustom |
| [`tests/cloud/LAPORAN.md`](tests/cloud/LAPORAN.md) | Laporan pengujian otomatis, uji HP fisik, uji Supabase asli, catatan perubahan UI |
| [`tests/android/LAPORAN.md`](tests/android/LAPORAN.md) | Laporan uji coba di HP fisik (skenario kader) |

## Keamanan & privasi

- Data sasaran (NIK, nama, alamat) tersimpan di perangkat. Tanpa konfigurasi cloud, tidak ada data yang dikirim keluar.
- Kunci cloud yang dipakai adalah **anon/publishable key** dengan RLS aktif; tabel mentah hanya bisa diakses lewat RPC `security definer`. Jangan memakai `service_role key`.
- File cadangan JSON memuat data dan pengaturan (termasuk URL/anon key/token/PIN cloud) dalam teks biasa — simpan di tempat aman dan jangan dibagikan sembarangan.
- Semua permintaan jaringan aplikasi wajib `https://` dan melewati `AndroidBridge.httpRequest` dengan daftar header yang dibatasi.

## Atribusi pustaka pihak ketiga

| Pustaka | Lisensi | Berkas |
|---|---|---|
| Font Awesome Free 6.7.2 | SIL OFL 1.1 / MIT / CC BY 4.0 | `app/src/main/assets/libs/fontawesome/` |
| Chart.js 4.4.7 | MIT | `app/src/main/assets/libs/chart.umd.min.js` |
| jsPDF 4.2.1 | MIT | `app/src/main/assets/libs/jspdf.umd.min.js` |
| jsPDF-AutoTable 5.0.9 | MIT | `app/src/main/assets/libs/jspdf-autotable.min.js` |
| Tailwind CSS 3.4.17 (CSS terkompilasi) | MIT | `app/src/main/assets/css/tailwind-output.css` |

Mesin `xlsx.js`, `pdf.js`, `export-data.js`, `import.js`, `cloud-sync.js`, `db.js`, `components.js`, dan `app.js` ditulis khusus untuk aplikasi ini.
