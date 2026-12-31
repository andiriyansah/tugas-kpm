# Laporan Uji Coba Aplikasi di HP Fisik

Tanggal: 30 Desember 2026
Perangkat: Xiaomi `21121119SG` (Redmi), Android 13 (API 33), layar 1080x2400
Aplikasi: `com.desa.ehdw.tugaskpm` (TUGAS KPM), APK debug
Lingkungan: Windows, Android SDK Platform-Tools (`adb`), JDK Android Studio, Node.js v22

## 1. Ringkasan

| Aspek | Hasil |
|---|---|
| Build APK debug (`gradlew assembleDebug`) | LULUS |
| Aplikasi terbuka di HP | LULUS setelah perbaikan bug penghalang |
| Bug penghalang ditemukan | **2 syntax error** membuat layar aplikasi kosong (lihat bagian 2) |
| Profil KPM, tambah keluarga, tambah anak | LULUS |
| Validasi KK duplikat & KK tidak terdaftar | LULUS |
| Pemantauan anak (indikator bersyarat) | LULUS dengan catatan dokumentasi (bagian 5) |
| Dashboard, ringkasan Data Sasaran, detail sasaran | LULUS |
| Ekspor XLSX & PDF ke folder Download + notifikasi | LULUS |
| Bagikan file (share sheet) | LULUS (chooser MiuiChooserActivity terbuka) |
| Backup JSON | LULUS |
| Tombol Back perangkat | LULUS (aplikasi tetap di depan, muncul toast) |
| Data bertahan setelah tutup paksa & buka ulang | LULUS |

## 2. Bug penghalang (ditemukan saat uji coba)

APK yang terpasang sebelumnya (dan build pertama dari sumber saat ini) menampilkan **layar kosong**.
Penyebab: dua berkas JavaScript gagal di-parse sehingga `app.js` tidak pernah berjalan.
Bukti: `console-awal.log` (`Uncaught SyntaxError: Invalid or unexpected token @file:///android_asset/js/app.js:4602`),
dan `node --check` juga gagal pada `cloud-sync.js:323`.

Perbaikan minimal yang diterapkan (setelah disetujui pengguna):

1. `app/src/main/assets/js/app.js` (sekitar baris 4603-4615)
   - Sebelum: string `APPS_SCRIPT_CODE` ditutup dengan `"}\n";\n\n" +` lalu sisa kode (`getAppScriptCode`, `window.EHDWCloud`) terbungkus sebagai string dengan newline mentah.
   - Sesudah: string ditutup dengan benar `"}\n";` dan kode `getAppScriptCode()`, `window.EHDWCloud = {...}`, `function registerServiceWorker()` ditulis sebagai kode JavaScript biasa.
2. `app/src/main/assets/js/cloud-sync.js` (baris 311-342)
   - Menghapus fragmen duplikat (sisa salinan blok `pullAll`) yang berada setelah penutup fungsi `pullAll`.

Setelah perbaikan: semua 10 berkas JS di `app/src/main/assets/js/` lolos `node --check`, APK di-build ulang, dipasang dengan `adb install -r` (data tidak dihapus), dan aplikasi tampil normal.

Catatan: `cloud-sync.js` tidak dirujuk oleh halaman mana pun; modul `EHDWCloud` yang dipakai aplikasi adalah salinan inline di dalam `app.js`. Perbaikan `cloud-sync.js` tetap dilakukan agar berkas tersebut valid.

## 3. Skenario yang diuji di HP

Kendali dilakukan lewat `adb` (tombol Back, screenshot, unduhan) dan Chrome DevTools Protocol WebView
(`adb forward tcp:9222 localabstract:webview_devtools_remote_<pid>` + `cdp.mjs`).

| No | Skenario | Hasil | Bukti |
|---|---|---|---|
| 1 | Build & pasang APK debug (`install -r`) | LULUS | build exit 0, install Success |
| 2 | Buka aplikasi, halaman sambutan tampil | LULUS | `screenshots/02-halaman-sambutan.png` |
| 3 | Mulai -> buat profil KPM (nama "KPM UJI COBA") -> dashboard | LULUS | `03-form-profil.png`, `04-dashboard-kosong.png` |
| 4 | Tambah Keluarga Sasaran (KK 5201010101010001, RT 001) | LULUS, tersimpan di IndexedDB `keluarga` | `05-form-keluarga.png`, `06-keluarga-terisi.png` |
| 5 | Tambah KK duplikat | LULUS, ditolak: "NIK/Nomor KK sudah terdaftar." | `08-validasi-kk-duplikat.png` |
| 6 | Tambah Anak tertaut KK yang belum terdaftar | LULUS, ditolak: "Keluarga dengan Nomor KK ini belum terdaftar." | `09-validasi-kk-tidak-terdaftar.png` |
| 7 | Tambah Anak 0-59 bulan tertaut KK terdaftar (lahir 10/11/2024) | LULUS, tersimpan di `anak`, otomatis tertaut ke keluarga | `07-form-anak-terisi.png` |
| 8 | Pemantauan Anak Des 2026: tanpa status gizi lalu Simpan | DITOLAK dengan pesan "Pilih kondisi sasaran berdasarkan penilaian KPM." | - |
| 9 | Pilih status "Gizi Kurang": indikator bertambah dari 8 menjadi 9 (Layanan Tambahan Gizi) | LULUS | `10-form-pemantauan-anak.png` |
| 10 | Isi 9 indikator lalu Simpan Pemantauan | LULUS, 9 baris `pemantauan` tersimpan; daftar menampilkan "Gizi Kurang - SUDAH 9/9" | `11-daftar-pemantauan-anak.png` |
| 11 | Dashboard: 2 sasaran, 9 layanan, kelengkapan 53% (9 terisi, 8 belum) | LULUS, konsisten (Keluarga menjadi "Rentan" otomatis karena anggota anak berstatus Gizi Kurang) | `12-dashboard-terisi.png` |
| 12 | Data Sasaran: rekap bulanan (Keluarga 1 Rentan, Anak 1 Gizi Kurang) | LULUS | `13-ringkasan-data-sasaran.png` |
| 13 | Detail Anak: keluarga terhubung, No. KK, 9/9 indikator, 100% | LULUS | `14-detail-anak.png` |
| 14 | Ekspor Data Sasaran Excel (Semua Bulan) | LULUS, file `KPM UJI COBA_Data Sasaran_(Semua Bulan).xlsx` siap | `15-export-xlsx-siap.png` |
| 15 | Simpan XLSX via `AndroidBridge.saveFile` | LULUS, file 19.265 byte masuk folder Download, toast "File berhasil disimpan", notifikasi "Ekspor Berhasil" | `contoh-ekspor/data-sasaran.xlsx` |
| 16 | Ekspor Hasil Pemantauan PDF (Semua Bulan) | LULUS, file `KPM UJI COBA_Hasil Pemantauan_(Semua Bulan).pdf` | `16-export-pdf-siap.png` |
| 17 | Simpan PDF via `AndroidBridge.saveFile` | LULUS, file 11.058 byte di Download, header `%PDF-1.3`, 4 halaman | `contoh-ekspor/hasil-pemantauan.pdf` |
| 18 | Bagikan PDF | LULUS, share sheet sistem (MiuiChooserActivity) terbuka | dicek via `dumpsys window` |
| 19 | Simpan Cadangan (JSON) | LULUS, file `backup-ehdw-sinar-gading (1).json` (8.284 byte) di Download; isi: profil 1, keluarga 1, anak 1, pemantauan 9, status_sasaran 1 | `contoh-ekspor/backup-uji.json` |
| 20 | Tombol Back perangkat di dashboard | LULUS, aplikasi tetap di depan dan muncul toast | `dumpsys window`, logcat Toast |
| 21 | Tutup paksa (`am force-stop`) lalu buka ulang | LULUS, halaman sambutan menampilkan "Cadangan lokal tersedia."; Mulai -> pilih profil "KPM UJI COBA" -> Lanjutkan -> dashboard memuat 2 sasaran dan 9 layanan | `17-setelah-buka-ulang.png` |

## 4. Kondisi akhir HP

- APK yang terpasang adalah build debug hasil perbaikan (update in-place, `install -r`).
- Data aplikasi (`app_webview`, `files`, `shared_prefs`, `databases`) **dipulihkan dari backup** `backup-sebelum-uji/data-aplikasi.tar`.
  Verifikasi: 52 entri tar dan ukuran 141.824 byte identik dengan backup; setelah dibuka kembali aplikasi menampilkan halaman sambutan awal tanpa profil.
- Semua berkas uji di folder `Download` HP sudah dihapus (XLSX, PDF, JSON `(1)`).
  File lama milik pengguna `backup-ehdw-sinar-gading.json` (24 Nov 2026) **tidak disentuh**.
- `/sdcard/ui.xml` (berkas sementara dump UI) sudah dihapus.
- Tidak ada aplikasi, foto, kontak, atau pengaturan sistem lain yang diubah.

## 5. Catatan dan batasan

- **Ketidaksesuaian dokumentasi**: `README.md` menyebut Anak 0-59 Bulan dengan status `Gizi Kurang`/`Gizi Buruk`/`Stunting`
  menambah dua indikator ("Tambahan Gizi dan Konseling Gizi", total 10). Implementasi di `indicators.js` hanya memiliki satu
  indikator bersyarat (`gizi`: "Layanan Tambahan Gizi"), sehingga totalnya 9 dan label daftar pemantauan menampilkan `9/9`
  serta dashboard menghitung 9 layanan (bukan 10). Perlu diputuskan apakah kode atau dokumentasi yang disesuaikan.
- Halaman ekspor Hasil Pemantauan menampilkan pilihan bulan `Okt 2026` dan `Des 2026` (2 bulan), sedangkan Data Sasaran hanya `Des 2026`.
  Tidak ditelusuri lebih lanjut; laporan PDF tetap berhasil dibuat untuk "Semua Bulan".
- Tidak diuji: mode pesawat (menghindari perubahan pengaturan sistem di luar data aplikasi), impor XLSX melalui pemilih berkas Android,
  proses restore cadangan melalui pemilih berkas, dan sinkronisasi cloud (butuh server Google Apps Script).
- Uji validasi negatif memakai dialog konfirmasi navigasi native ("Perubahan yang Anda lakukan mungkin tidak disimpan") saat meninggalkan formulir;
  dialog ditutup dengan menekan tombol "KELUAR DARI HALAMAN INI".

## 6. Berkas di folder ini

- `cdp.mjs`, `console-log.mjs` - skrip bantu kendali WebView lewat CDP (Node.js, tanpa dependensi).
- `backup-sebelum-uji/data-aplikasi.tar` - cadangan data aplikasi sebelum pengujian.
- `contoh-ekspor/` - salinan berkas hasil ekspor & backup yang diuji (sudah dihapus dari HP).
- `screenshots/` - tangkapan layar WebView tiap tahap.
- `console-awal.log` - log error syntax sebelum perbaikan.
