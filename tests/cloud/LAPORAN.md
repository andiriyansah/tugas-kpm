# Laporan Pengujian Sinkronisasi Cloud (Mock)

Tanggal: 30 Desember 2026
Skrip: `tests/cloud/e2e.mjs` + `tests/cloud/mock-server.mjs`
Perintah: `node tests/cloud/e2e.mjs`

## Lingkungan

- Chrome headless (`C:\Program Files\Google\Chrome\Application\chrome.exe`) dengan IndexedDB asli dan CDP.
- Berkas aplikasi disajikan apa adanya dari `app/src/main/assets`.
- Server tiruan meniru RPC Supabase (`/rest/v1/rpc/sync_ping|sync_push|sync_pull`),
  Apps Script (`/gas`), dan REST kustom (`/custom/sync/*`) dengan aturan LWW,
  tombstone, kursor `server_updated_at`, dan audit log.
- `window.AndroidBridge.httpRequest` ditiru di halaman: memeriksa header
  `apikey`/`Authorization` lalu meneruskan ke `/__mock/proxy` (tanpa CORS).

## Hasil

**53/53 lulus, 0 gagal.**

Cakupan yang diuji:

| Area | Yang diverifikasi |
|---|---|
| IndexedDB v3 | Store `outbox` dan `sync_meta` terbentuk otomatis saat upgrade |
| Outbox | Setiap `put` data sasaran masuk antrean dengan kunci sinkronisasi benar (`pemantauan` memakai `kategori|nik|indikator|bulan`); `preserveTimestamps` (pull) tidak masuk antrean; `profil` tidak masuk antrean |
| Backup JSON | `outbox`, `sync_meta`, `backup` tidak ikut snapshot cadangan |
| Validasi & error | Anon key salah → pesan jelas, outbox tidak hilang, status `error`; cek koneksi Supabase berhasil |
| Sinkron pertama | Full push 4 record ke Supabase tiruan, outbox kosong, status `Tersinkron`, penanda reset dibersihkan |
| Bridge & keamanan | Header `apikey` + `Authorization: Bearer` terkirim ke RPC; tidak memakai `service_role`; audit log mencatat 4 insert KDR-01 |
| Koalesensi outbox | Dua edit sebelum sinkron → 2 entri outbox → 1 perubahan terkirim; server menerima versi terakhir; `updated_by` terisi |
| Tarik perubahan kader lain | 2 data diterima (satu update, satu insert), jejak `updated_by_name` ikut; pull tidak menambah outbox |
| Hapus dari kader lain | Data lokal terhapus, pesan "1 data dihapus", tidak memantul ke outbox |
| Hapus dari lokal | Outbox berisi tombstone `delete`; server menyimpan baris `deleted=true` dengan payload lama; audit log mencatat `delete` |
| Konflik LWW | Push lokal basi ditolak server; versi server lebih baru menggantikan data lokal; outbox bersih |
| Sinkron otomatis | Perubahan lokal terkirim otomatis tanpa klik dalam ±2 dtk |
| Offline/online | Saat `navigator.onLine=false` perubahan tetap di outbox dan status "Offline"; saat `online` event dikirim, data terkirim otomatis |
| Provider Google Sheets | Cek koneksi; full push + pull; `sync_key` pemantauan ikut terkirim |
| Provider REST kustom | Cek koneksi; full push + pull; header `Authorization: Bearer` terkirim |
| UI Pengaturan | Form Koneksi Cloud tampil; pindah provider menampilkan field sesuai (Supabase/GAS/REST); tombol Cek Koneksi & Sinkronkan Sekarang bekerja; kotak status menampilkan pesan |
| UI Beranda | Kartu "SINKRONISASI CLOUD" tampil dengan status "Tersinkron" dan tombol Sinkronkan Sekarang |
| Kestabilan | Tidak ada uncaught JS error dan tidak ada error konsol tak terduga di semua halaman yang diuji |

## Uji di HP fisik (31 Desember 2026)

Perangkat Xiaomi `21121119SG` (Android 13), serial `9ce309910612`, APK debug
`app/build/outputs/apk/debug/app-debug.apk`.

| No | Skenario | Hasil | Bukti |
|---|---|---|---|
| 1 | Backup data aplikasi sebelum instalasi (`run-as ... tar`, 70 entri, 227.840 byte) | LULUS | `tests/android/backup-sebelum-uji-hybrid/data-aplikasi.tar` |
| 2 | `adb install -r` + buka aplikasi | LULUS, halaman sambutan tampil, data & outbox lama tetap ada (profil, keluarga, 2 antrean) | CDP eval |
| 3 | Upgrade IndexedDB ke v3 di WebView HP | LULUS, store `outbox` dan `sync_meta` terbentuk otomatis, data lama utuh | `EHDWDB.stores` |
| 4 | Buat profil "KADER UJI HYBRID" (KDR-01) lewat UI | LULUS, `profil` tidak masuk outbox | CDP eval |
| 5 | Tambah keluarga & anak secara lokal | LULUS, 2 entri `outbox` (`keluarga`, `anak`) dengan kunci benar | CDP eval |
| 6 | Beranda saat cloud belum diatur | LULUS, kartu "SINKRONISASI CLOUD" → "Cloud belum diatur" + tombol "Atur Koneksi Cloud" | `screenshots/hybrid-03-beranda-sinkron-gagal.png` (setelah diatur) |
| 7 | Halaman Pengaturan → Koneksi Cloud | LULUS, dropdown provider, field Supabase tampil, pindah ke GAS/REST menampilkan field sesuai, tombol "Lihat Skrip Apps Script" ada | `screenshots/hybrid-01-pengaturan-cloud.png`, `hybrid-02-koneksi-cloud.png` |
| 8 | Cek Koneksi dengan URL Supabase palsu (DNS gagal) di HP | LULUS, pesan jelas "Unable to resolve host ...", status `error`, tombol aktif kembali, outbox tetap 2 | CDP eval |
| 9 | Beranda setelah koneksi gagal | LULUS, "Sinkron gagal · 2 menunggu" + detail host + tombol "Sinkronkan Sekarang" | `screenshots/hybrid-03-beranda-sinkron-gagal.png` |
| 10 | Kotak status di Pengaturan setelah gagal | LULUS setelah perbaikan: baris "2 perubahan menunggu dikirim." hanya tampil sekali (sebelumnya ganda karena dua render status berbalapan) | `screenshots/hybrid-04-koneksi-cloud-error.png` |

Catatan: jalur online nyata (Supabase asli) tetap belum bisa diuji dari HP
karena project Supabase belum ada. Transport `AndroidBridge.httpRequest` dengan
5 argumen dan header `apikey`/`Authorization` sudah terkompilasi dan dipanggil
dari WebView HP (permintaan HTTPS ke host Supabase palsu keluar sampai tahap
resolusi DNS).

## Uji integrasi Supabase asli (31 Desember 2026)

Project: `https://<project-anda>.supabase.co` (publishable key
`sb_publishable_...`, dipakai sebagai `apikey` + `Authorization: Bearer`).
Skrip: `tests/cloud/supabase-live.mjs`.

**Hasil akhir: 12/12 lulus.**

Dua bug server ditemukan saat menguji ke Postgres sungguhan (tidak tertangkap
mock) dan sudah diperbaiki di `supabase/schema.sql`:

1. `sync_push` memakai `FOUND` setelah `EXECUTE ... INTO` dinamis. Akibatnya
   hanya baris pertama dari setiap panggilan yang diproses; baris berikutnya
   dianggap `skipped` dengan `row: null`, dan update baris yang sudah ada gagal
   `409 duplicate key`. Perbaikan: baris lama diambil sebagai variabel `jsonb`
   skalar; `NULL` berarti belum ada → insert, selain itu dibandingkan
   `updated_at` → update / skip + kembalikan versi server.
2. SQL dinamis update memakai literal `'{{}}'::jsonb` (format() PostgreSQL tidak
   mengubah `{{}}` menjadi `{}`) sehingga update gagal `22P02 invalid input
   syntax for type json`. Perbaikan: `'{}'::jsonb`.

Cakupan yang lulus: ping; push 3 baris sekaligus → tiga insert; pull penuh;
push baris basi → `skipped` + baris server; push lebih baru → `update`; pull
inkremental; pull berulang dengan kursor baru; tombstone `delete` dengan payload
lama dipertahankan; view `v_sasaran` terbaca anon; tabel mentah `remaja` ditolak
(401); pembersihan baris uji.

## Uji end-to-end 2 kader (HP + Supabase asli, 31 Desember 2026)

HP Xiaomi `21121119SG` sebagai KDR-01 ("KADER UJI HYBRID"); KDR-02
("KADER DUA") disimulasikan lewat RPC langsung ke Supabase asli.

| No | Skenario | Hasil | Bukti |
|---|---|---|---|
| 1 | HP terhubung ke Supabase asli (Cek Koneksi + sinkron) | LULUS, publishable key diterima bridge HTTPS; tombol Pengaturan & Beranda berfungsi | CDP eval |
| 2 | Sinkron otomatis di HP menarik 7 tombstone `TEST-*` tanpa klik | LULUS, "7 data dihapus mengikuti cloud" | CDP eval |
| 3 | KDR-02 mengubah keluarga + menambah anak di Supabase | LULUS, server `action: update` dan `insert` | RPC |
| 4 | HP menarik perubahan KDR-02 otomatis (tanpa klik, ±10 dtk) | LULUS, "2 data diterima", `updated_by_name = KADER DUA` | CDP eval |
| 5 | Halaman Detail Keluarga di HP menampilkan "Diperbarui oleh KADER DUA (KDR-02)" | LULUS | `tests/android/screenshots/hybrid-05-detail-diperbarui-kader-dua.png` |
| 6 | KDR-01 (HP) mengubah keluarga lalu push | LULUS, "1 perubahan dikirim"; server `updated_by_name = KADER UJI HYBRID (KDR-01)` | RPC |
| 7 | Konflik: lokal HP basi (updated_at −10 mnt) vs KDR-02 lebih baru | LULUS, versi KDR-02 ("KONFLIK KADER DUA") menggantikan data lokal; outbox bersih | CDP eval |
| 8 | KDR-02 menghapus anak baru → HP menarik otomatis (±30 dtk) | LULUS, "1 data dihapus mengikuti cloud", data lokal hilang, outbox 0 | CDP eval |
| 9 | HP menghapus remaja lokal → tombstone terkirim | LULUS, server `deleted=true`, payload lama tetap ada, `updated_by_name = KADER UJI HYBRID` | RPC |

### Pembersihan setelah uji

- Semua baris uji (`TEST-*` dan data "KADER UJI HYBRID") sudah ditandai terhapus
  (tombstone) lewat `sync_push`; `v_sasaran` kosong (0 baris aktif). Tabel masih
  menyimpan 15 baris tombstone + riwayat `audit_log`.
- Untuk mengembalikan database ke kondisi benar-benar kosong, jalankan
  `supabase/bersihkan-data-uji.sql` di SQL Editor (hanya bila belum ada data
  kader sungguhan).
- Data HP sebelum uji round hybrid tersimpan di
  `tests/android/backup-sebelum-uji-hybrid/data-aplikasi.tar` (kondisi kosong
  tanpa profil).

## Penyempurnaan UI untuk interaksi kader (31/12/2026)

Perubahan tampilan (tanpa mengubah alur data maupun ID yang diuji `e2e.mjs`):

- **Beranda**: urutan akhir adalah sapaan & pencarian, **rekap data sasaran**
  (isi inti aplikasi), kartu aksi utama (Tambah Data, Pemantauan, Data Sasaran,
  Ekspor & Impor), lalu kartu status cloud opsional dan pengingat cadangan.
  Kartu status cloud diringkas menjadi satu kartu (ikon status + judul + detail
  + tombol Sinkronkan Sekarang).
- **Pengaturan Umum & pemusatan cadangan**: judul halaman pengaturan menjadi
  "Pengaturan Umum" (termasuk judul dokumen `edit-profil.html`). Seluruh sistem
  cadangan lokal dipindah dari Beranda dan halaman Ekspor & Impor ke kartu
  "Cadangan & Pemulihan Data" di Pengaturan Umum: tombol Simpan Cadangan (JSON),
  Pilih File Cadangan, pilihan Cadangan Otomatis Aktif/Nonaktif, dan Riwayat
  Cadangan Otomatis (pulihkan/hapus). Kartu pengingat cadangan (`.data-health`)
  dihapus dari Beranda; label cadangan di kartu sapaan menjadi "Cadangan
  lokal:". Halaman Ekspor & Impor kini hanya berisi Cetak Laporan dan Impor
  Data Sasaran. Tangkapan: `ui-after-13-pengaturan-umum-atas.png`,
  `ui-after-14-pengaturan-cadangan.png`, `ui-after-11-export.png`.
- **Pengaturan Umum berbentuk akordeon**: seluruh bagian (Profil KPM, Wilayah
  sasaran, Cadangan & Pemulihan Data, Koneksi Cloud Opsional) tampil sebagai
  kartu lipat ringkas dengan lencana ringkasan (ID kader, jumlah dusun, status
  cadangan, penyedia cloud) dan baru terbuka setelah diketuk; membuka satu kartu
  menutup kartu lain. Formulir yang terbuka memiliki tombol Simpan/Batal sendiri;
  pesan validasi otomatis membuka kartu terkait. Tinggi halaman saat semua
  tertutup pas satu layar (930 px). Perbaikan tambahan: pilihan radio di dalam
  `.form-field` kembali sejajar (sebelumnya tertimpa `display: block`), dan
  kotak petunjuk Supabase/Sheets/REST memakai kelas `.cloud-setup-note`
  sehingga terbaca di mode gelap (sebelumnya latar putih dengan teks terang).
  Tangkapan: `ui-after-13-pengaturan-umum-atas.png`,
  `ui-after-14-pengaturan-cadangan.png`, `ui-after-15-pengaturan-cloud.png`.
- **Perbaikan lanjutan Pengaturan Umum**: semua kartu pengaturan (Profil KPM,
  Wilayah sasaran, Cadangan & Pemulihan Data, Koneksi Cloud) kini memakai aksen
  garis atas hijau yang sama seperti kartu Wilayah sasaran; kartu Keluar
  Aplikasi tetap netral. Tombol Simpan Perubahan/Batal di dalam kartu pengaturan
  tidak lagi `sticky` melainkan mengalir di dalam kartu, karena sebelumnya bar
  sticky menutupi tombol "Tambah dusun" sehingga tidak bisa diketuk. Verifikasi
  `elementFromPoint` di titik tengah tombol kini mengembalikan `#add-region`
  dan klik menambah baris dusun (3 → 4, lencana "4 dusun"). Tangkapan:
  `ui-after-13-pengaturan-umum-atas.png`, `ui-after-16-wilayah-open.png`.
- **SQL Supabase tanpa cari file**: petunjuk di kartu Koneksi Cloud kini
  menerangkan langkah awam (buat project → SQL Editor → New query → tempel →
  Run → salin URL & anon key). Tersedia tombol **Lihat SQL Supabase
  (schema.sql)** yang membuka modal berisi salinan lengkap `supabase/schema.sql`
  beserta tombol **Salin SQL**; modal yang sama dipakai untuk "Lihat Skrip Apps
  Script" (kelas `.code-modal-*`, terbaca di mode gelap). Aset
  `js/supabase-schema.js` dihasilkan dari `supabase/schema.sql` oleh
  `tools/build-supabase-schema.mjs` sehingga selalu sinkron. Diverifikasi di HP
  (CDP): `EHDWSupabaseSchema` 15.525 karakter sama dengan berkas asli, modal
  terbuka, textarea 15.525 karakter, tombol salin ada, modal Apps Script tetap
  berfungsi. Tangkapan: `ui-after-17-cloud-sql-modal.png`,
  `ui-after-18-cloud-sql-button.png`.
- **Penyederhanaan Beranda (tanpa fitur baru)**: tombol "Tambah Data" di dalam
  kotak kosong kartu ringkasan dihapus sehingga CTA tambah data cukup lewat kartu
  menu dan navigasi bawah. Status cadangan di kartu sapaan kini netral
  (`connection-pill neutral`, warna lembut) saat belum pernah mencadangkan, dan
  baru berwarna kuning `warn` bila cadangan sudah lebih dari 2 hari; teks pil
  memakai `health.label` untuk semua kondisi (sebelumnya selalu "Belum ada
  cadangan" bila bukan `good`). Keterangan kartu menu diberi ruang kanan 22px
  agar tidak menumpuk panah (deskripsi "Ekspor & Impor" kini dua baris).
  Tangkapan: `ui-after-01-dashboard-kosong.png`.
- **Tahun Pendataan & versi aplikasi di header Beranda**: sisi kiri header
  Beranda menampilkan kapsul besar berisi tahun saja ("2026", 15px, tinggi 32px,
  gaya kapsul transparan seperti kotak ikon pengaturan di kanan); teks versi
  dihapus dari header agar kapsul sejajar vertikal dengan judul dan ikon
  pengaturan. Judul "Beranda" tetap tepat di tengah (grid `1fr auto 1fr`). Versi
  diambil dari Android melalui `AndroidBridge.appVersion()` lalu diformat "v" +
  versi (fallback "v1.0" untuk peramban/uji) dan hanya ditampilkan di kartu
  Tentang Aplikasi. Kartu **"Tentang Aplikasi"** (eyebrow INFORMASI) ditambahkan di
  Pengaturan Umum sebelum Keluar Aplikasi, berisi Nama aplikasi (TUGAS KPM),
  Versi (mengikuti versi aplikasi), Tahun Pendataan aktif (diperbarui saat
  pilihan tahun diubah), dan penjelasan singkat aplikasi.
  Di **Pengaturan Umum** ditambahkan kartu lipat **Tahun Pendataan** (badge
  "2026 · otomatis"), berisi pilihan Otomatis (mengikuti tahun berjalan,
  berganti sendiri saat tahun baru) atau tahun tertentu (rentang tahun ini
  −2 s.d. +2), dengan keterangan bahwa data tahun lain tetap di cloud dan data
  lokal tidak dihapus. Pilihan disimpan di `localStorage ehdw_tahun_pendataan`.
  Cloud (`cloud-sync.js`): `getTahunPendataan`/`setTahunPendataan`,
  `filterRowsByTahun` menyaring baris pull berdasarkan tahun `created_at`
  (baris tanpa tanggal tetap diambil), kursor pull mencatat `year`; tahun
  berbeda memicu tarik ulang tahun aktif tanpa full push, dan perubahan tahun
  menjadwalkan sinkron otomatis bila aktif. Uji: `node
  tests/cloud/tahun-pendataan.mjs` → 9/9 lulus; `e2e.mjs` 53/53 lulus; di HP
  `AndroidBridge.appVersion()` = "1.0" (tampil "v1.0" di Tentang Aplikasi),
  kapsul "2026" 67×32 px sejajar vertikal dengan judul/gear (tanpa teks versi
  di header), ganti ke 2025 membuat header "2025" dan kembali
  Otomatis menjadi "2026" (sinkron "tidak ada perubahan baru"); kartu Tentang
  Aplikasi menampilkan Versi "v1.0" dan Tahun Pendataan "2026 (otomatis)".
  Tangkapan: `ui-after-01-dashboard-kosong.png`,
  `ui-after-19-pengaturan-tahun.png`, `ui-after-20-header-tahun-2025.png`,
  `ui-after-21-pengaturan-tentang.png`.
- **Perapian teks Pengaturan Umum**: paragraf dan teks penjelasan yang tidak
  penting dipangkas agar halaman tidak penuh tulisan — Profil KPM (hapus "Data
  ini digunakan pada laporan...", helper ID Kader cukup "Contoh: KDR-01"),
  Wilayah sasaran (cukup aturan RT), Tahun Pendataan (penjelasan 2 kalimat),
  Cadangan (penjelasan 1 kalimat, opsi otomatis 1 baris, riwayat tanpa paragraf
  pengantar, teks kosong cukup "Belum ada cadangan tersimpan."), Koneksi Cloud
  (pembuka "Opsional. Aplikasi tetap berfungsi penuh tanpa cloud...", langkah
  Supabase/Sheets/REST dipersingkat, helper SQL 1 kalimat, label sinkron
  otomatis dipendekkan), Tentang Aplikasi (1 kalimat), dan Keluar Aplikasi
  (paragraf pembuka dihapus). Semua paragraf/helper/catatan di dalam kartu
  pengaturan kini rata kanan-kiri (`text-align: justify; text-justify:
  inter-word`), sedangkan label, badge, dan pasangan istilah-nilai Tentang
  Aplikasi tetap rata kiri/kanan. Verifikasi: `e2e` 53/53 lulus; tidak ada
  overflow horizontal; tangkapan: `ui-after-22-pengaturan-cloud-ringkas.png`,
  `ui-after-19-pengaturan-tahun.png`, `ui-after-14-pengaturan-cadangan.png`.
- **Komponen kustom: dropdown, notifikasi, verifikasi**: empat dropdown asli
  (Tahun Pendataan, Penyedia Aktif, Kebijakan Konflik NIK, Mode Autentikasi)
  diganti komponen `EHDWUI.dropdown` sehingga tidak ada lagi `<select>` bawaan
  browser/Android (0 di halaman Pengaturan). Dropdown kini punya panah yang
  berputar saat terbuka, sorotan fokus hijau, daftar membulat dengan bayangan,
  pilihan aktif ditandai warna latar/teks hijau tanpa ikon centang, tanpa panah
  chevron (sesuai permintaan agar lebih bersih; kotak tetap menyorot hijau saat
  daftar terbuka), dan tidak
  terpotong kartu lipat
  (`collapsible-body` memakai `overflow: visible` setelah animasi selesai,
  `overflow: hidden` hanya saat animasi). Toast (`EHDWUI.toast`) kini berikon
  status (centang hijau / silang merah / segitiga kuning), berlatar gelap
  bernuansa sesuai jenis, bersudut 16px, berbayangan, dan tampil di bagian atas
  layar tepat di bawah header (`top: safe-area + 74px`, animasi turun dari atas)
  agar selalu terlihat. Dialog verifikasi (`EHDWUI.modal`) diberi ikon peringatan, latar belakang
  blur, animasi muncul, judul rata kiri, dan tombol Batal/konfirmasi sejajar
  selebar kartu. Pesan validasi isian (`.error-message`) tampil sebagai kotak
  merah lembut berikon "!" (bukan sekadar teks merah). Uji `e2e.mjs` disesuaikan
  untuk memilih opsi lewat komponen dropdown kustom dan tetap 53/53 lulus; di HP
  diverifikasi: 0 `<select>` bawaan, dropdown Tahun & Penyedia terbuka tanpa
  terpotong, pilih 2025 mengubah badge/Tentang Aplikasi lalu kembali Otomatis;
  toast, modal, dan validasi "Nama KPM minimal 3 karakter." tampil sesuai tema.
  Tangkapan: `ui-after-23-dropdown-tahun.png`, `ui-after-24-dropdown-provider.png`,
  `ui-after-25-dropdown-kebijakan.png`, `ui-after-26-toast.png`,
  `ui-after-27-modal-konfirmasi.png`, `ui-after-28-validasi.png`.
- **Dropdown bulan mengikuti Tahun Pendataan**: `monthOptions()` kini hanya
  menghasilkan bulan pada tahun aktif (Tahun Pendataan), bukan tiga tahun
  terakhir. Tahun berjalan dibatasi sampai bulan sekarang (mis. 2026 →
  Jan–Des 2026 pada Desember), tahun lain Jan–Des tahun itu. Bulan bawaan
  otomatis memakai bulan terbaru tahun aktif (2026 → "Des 2026", 2025 →
  "Des 2025"). Berlaku juga untuk pemilih bulan di Data Sasaran, Pemantauan,
  dan Detail. Diverifikasi di HP: saat Otomatis pilihan hanya 2026-01..2026-12
  tanpa 2025/2024; setelah diset 2025 pilihan menjadi 2025-01..2025-12 dan
  terpilih "Des 2025"; kembali Otomatis menjadi "Des 2026". Tangkapan:
  `ui-after-29-rekap-tahun-2025.png`.
- **Pengaturan ikut dalam cadangan JSON**: `EHDWDB.snapshot()` kini menambahkan
  bagian `settings` berisi `tahun_pendataan`, `auto_backup`, dan
  `settings.cloud` (penyedia, URL, anon key Supabase, URL/token/PIN Apps Script,
  URL/token/mode REST, kode desa, kebijakan konflik, `auto_sync`; tanpa status
  sinkron sementara seperti `last_sync_*`/`needs_reset`). `EHDWDB.restore()`
  menerapkan kembali pengaturan tersebut (file cadangan lama tanpa `settings`
  tetap dipulihkan seperti biasa). Sebelum memulihkan, bila koneksi cloud di
  cadangan berbeda dari perangkat, aplikasi menampilkan konfirmasi tambahan
  "Ganti koneksi cloud?" berisi penyedia & alamat tujuan dengan tombol
  "Batal" / "Ganti & Pulihkan"; batal tidak mengubah data maupun pengaturan.
  Pesan konfirmasi pemulihan file/snapshot menyebut pengaturan juga diterapkan.
  Uji `e2e.mjs` bertambah 3 pemeriksaan (total 56/56 lulus): isi `settings`
  cadangan, restore mengembalikan pengaturan, dan konfirmasi cloud berbeda
  muncul lalu batal tidak mengubah konfigurasi. Di HP diverifikasi
  `EHDWDB.snapshot()` memuat `settings` (cloud Supabase, `tahun_pendataan`,
  `auto_backup`) tanpa kunci status sementara; simulasi file cadangan dengan
  cloud REST memunculkan modal konfirmasi dan setelah Batal penyedia tetap
  Supabase. Tangkapan: `ui-after-31-konfirmasi-cloud-restore.png`.
- **Perapian layar sambutan (index)**: nama kampung hanya ditampilkan bila
  profil sudah diisi (pemasangan baru tidak lagi menampilkan "KAMPUNG SINAR
  GADING" bawaan) dan tampil sebagai kapsul hijau lembut tanpa garis bawah
  (tidak lagi terlihat seperti tautan); label eyebrow "TUGAS KPM" dihapus agar
  tidak berulang dengan logo "KPM"; tagline menjadi "Catat, pantau, dan
  laporkan data sasaran."; catatan kaki offline dibuat lebih kontras. Tombol
  "Mulai" dan alur masuk tetap seperti semula. Tangkapan:
  `ui-after-30-landing.png`.
- **Perbaikan pemilih bulan di judul bagian**: setelah panah dropdown
  ditambahkan, pemilih bulan di kartu ringkasan Beranda (juga Data Sasaran dan
  Detail) terpotong menjadi "Des ..." karena lebarnya hanya 104px pada layar
  ≤480px. Lebar dinaikkan menjadi 124px (108px pada layar ≤380px); setelah panah
  chevron dihapus, lebarnya disesuaikan menjadi 116px (100px pada layar ≤380px)
  sehingga "Des 2026" tetap tampil utuh.
- **Verifikasi ekspor & berbagi file (setelah perubahan UI)**: `e2e.mjs` kini
  juga menjalankan halaman Ekspor & Impor di peramban (total 59/59 lulus):
  laporan Data Sasaran & Hasil Pemantauan termuat; tombol Buat Excel
  menghasilkan berkas `.xlsx` (tanda tangan `PK`, MIME spreadsheetml) yang bisa
  disimpan dan dibagikan lewat `AndroidBridge.saveFile`/`shareFile`; tombol Buat
  PDF untuk Hasil Pemantauan menghasilkan `.pdf` (`%PDF`, >1 KB) yang bisa
  disimpan. Di HP: modul `EHDWExportData`, `EHDWPDF`, `EHDWXLSX` dan bridge
  `saveFile`/`shareFile`/`openFile` tersedia; karena data HP kosong, tombol
  ekspor nonaktif dengan keterangan "Belum ada data untuk laporan ini." (perilaku
  yang benar).
- **Pengingat Bulanan di panel notifikasi HP**: kartu lipat baru "Pengingat
  Bulanan" (eyebrow PENGINGAT, lencana Aktif/Nonaktif) di Pengaturan Umum
  dengan pilihan Pengingat Aktif/Nonaktif (bawaan nonaktif) dan keterangan
  tanggal pengingat berikutnya. Pengingat berbunyi di panel notifikasi Android
  pada **H-5 sebelum ganti bulan pukul 08.00** (tanggal 1 bulan berikutnya
  dikurangi 5 hari), hanya bila pendataan/pemantauan bulan berjalan belum
  selesai (status dihitung JS dari `monthCoverage` dan dikirim ke Android;
  bila aplikasi belum dibuka bulan itu, dianggap belum selesai). Native:
  `ReminderScheduler.kt` (AlarmManager `setAndAllowWhileIdle`, jadwal bulan
  berikutnya otomatis, batal saat nonaktif), `ReminderReceiver.kt` (kanal
  `kpm_reminder_channel`, notifikasi judul "Pengingat Pendataan & Pemantauan",
  jadwal ulang setelah reboot/ubah waktu), izin `RECEIVE_BOOT_COMPLETED`, dan
  bridge `setReminder`/`updateReminderState` di `MainActivity.kt`. Diverifikasi
  di HP: kartu tampil urut setelah Tahun Pendataan; memilih Aktif menyimpan
  `ehdw_reminder=true`, badge "Aktif", teks "Pengingat berikutnya: Rabu, 27
  Januari 2027, pukul 08.00"; SharedPreferences berisi `enabled=true`,
  `state_month=2026-12`, `state_incomplete=true`; alarm tercatat RTC_WAKEUP
  27-01-2027 08:00; broadcast uji menampilkan notifikasi di panel (kanal
  importance 4, judul & pesan sesuai); memilih Nonaktif membatalkan alarm
  (`alarm_cancelled`) dan `enabled=false`; notifikasi uji dihapus. `e2e.mjs`
  59/59 lulus. Tangkapan: `ui-after-32-pengingat-bulanan.png`.
- **Cloud sebagai fitur tambahan**: kartu status cloud di Beranda hanya muncul
  bila admin sudah mengatur penyedia (`configured`); tanpa konfigurasi kartu
  disembunyikan. Bagian pengaturan diberi judul "Koneksi Cloud (Opsional)"
  dengan penjelasan bahwa aplikasi tetap berfungsi penuh tanpa cloud.
- **Rekap kosong**: saat total sasaran 0, grafik kosong, pemilih Batang/Garis,
  dan rincian kategori disembunyikan, diganti ajakan berikon "Belum ada sasaran
  bulan ini" + tombol Tambah Data. Saat data terisi, grafik diukur ulang agar
  tetap tergambar (`activeChart.resize()`).
- **Navigasi bawah**: tinggi 68px, target sentuh minimal 56px, ikon di dalam
  pil aktif, label 12px, umpan balik tekan.
- **Formulir**: input/tombol/pilihan minimal 50–52px; tombol Simpan/Batal
  (tambah/edit data, pemantauan, edit/hapus di detail) menempel di atas navigasi
  dalam bilah `.form-actions` berlatar solid agar tidak menutupi isian di
  belakangnya.
- **Daftar sasaran**: baris berbentuk kartu dengan sasaran sentuh lebih besar,
  tombol "Lihat/Isi" 46px, tombol Tambah Sasaran menempel di bawah, keadaan
  kosong berikon (inbox/pencarian) dengan teks panduan.
- **Keterbacaan**: teks bantuan/ringkasan 12–13px, kontras `--muted` dan garis
  dinaikkan pada mode gelap, radius dan jarak kartu dirapikan.
- **Detail & pemantauan**: judul kartu sasaran di detail pemantauan
  diperjelas (nama besar, NIK/dusun/RT sebagai meta), pisahkan identitas dari
  isian; tombol Edit Data menjadi hijau utama.

Verifikasi: `node --check` lolos, `node tests/cloud/e2e.mjs` tetap **53/53
lulus**, APK debug dibangun ulang dan dipasang di HP. Tangkapan sesudah:
`tests/android/screenshots/ui-after-01-dashboard-kosong.png`,
`ui-after-02-list-kosong.png`, `ui-after-03-dashboard-isi.png`,
`ui-after-04-list-isi.png`, `ui-after-05-detail.png`,
`ui-after-06-dashboard-menu-atas.png`, `ui-after-07-list-isi.png`,
`ui-after-08-form-tambah-anak.png`, `ui-after-09-form-pemantauan-anak.png`,
`ui-after-10-tambah-data-index.png`, `ui-after-11-export.png`,
`ui-after-12-pengaturan.png`. Pemeriksaan CDP di HP (459x930): lebar dokumen
= 459 (tidak ada gulir horizontal), bilah `.form-actions` `position: sticky`
berlatar solid. Data contoh untuk tangkapan layar diisi lokal (`silent`) lalu
sudah dihapus kembali; HP tetap 0 data dan outbox 0.

## Penyesuaian posisi aplikasi (31/12/2026)

- TUGAS KPM ditegaskan sebagai **alat bantu lapangan offline untuk kader KPM**
  pada pendataan/pemantauan program **P3S (Percepatan Pencegahan dan Penurunan
  Stunting)** — bukan aplikasi resmi Kemendes PDT, bukan pengganti eHDW, dan
  tidak terintegrasi langsung ke eHDW. Alur: kader → ekspor/bagikan laporan →
  admin desa → input ke aplikasi resmi **eHDW (e-Human Development Worker)**.
- Cloud (Supabase/Sheets/REST) tetap fitur tambahan opsional untuk konsolidasi
  data kader oleh admin desa, bukan pengganti eHDW.
- Diperbarui: `README.md` (bagian "Tujuan & posisi aplikasi"), `docs/PEMBUATAN.md`,
  `docs/PANDUAN_PENGGUNA.md`, `docs/sinkronisasi-cloud.md`, komentar judul
  `supabase/schema.sql` (regenerasi `supabase-schema.js`), dan deskripsi kartu
  **Tentang Aplikasi** di dalam aplikasi (APK dibangun ulang & dipasang).
  Verifikasi: `e2e.mjs` 59/59 lulus, `tahun-pendataan.mjs` lulus; teks Tentang
  Aplikasi di HP memuat "Alat bantu lapangan offline ... diinput ke aplikasi
  eHDW."; header SQL di modal memuat "Skema database cloud opsional Supabase".

## Belum diuji / catatan

- Sinkron latar belakang saat aplikasi ditutup total (WorkManager) belum dibuat;
  sinkron otomatis hanya berjalan selama aplikasi terbuka.
- Login kader asli belum ada; keamanan bergantung pada kerahasiaan URL + key
  project (publishable key dapat dipakai siapa pun yang memilikinya untuk
  memanggil RPC `sync_*`).
