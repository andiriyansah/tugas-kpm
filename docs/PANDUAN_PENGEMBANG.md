# Panduan Pengembang TUGAS KPM

Panduan untuk pengembang yang akan membangun, menguji, merawat, dan merilis aplikasi ini.

## 1. Prasyarat

- **Android Studio** (disarankan versi terbaru) dengan JDK bawaan JBR, atau JDK 17+ terpisah.
- **Android SDK Platform 37** (sesuai `compileSdk`/`targetSdk` di `app/build.gradle.kts`).
- **Node.js 20+** untuk menjalankan pengujian (tidak ada dependensi npm yang perlu dipasang).
- **Chrome/Edge** untuk `tests/cloud/e2e.mjs` (bisa diatur lewat environment variable `CHROME_PATH`).
- **ADB** (Android platform-tools) bila ingin menguji di HP fisik / memakai helper `tests/android/cdp.mjs`.

Berkas `local.properties` (berisi `sdk.dir`) bersifat lokal dan tidak boleh di-commit.

## 2. Struktur pengembangan

- Seluruh fitur aplikasi berada di **`app/src/main/assets/`** (HTML/CSS/JS) dan dirender oleh `js/app.js`.
- Lapisan native tipis di **`app/src/main/java/com/desa/ehdw/tugaskpm/`**: `MainActivity.kt` (WebView + `AndroidBridge`), `ReminderScheduler.kt`, `ReminderReceiver.kt`.
- Skema database cloud di **`supabase/schema.sql`**. Setelah mengubahnya, jalankan:
  ```bash
  node tools/build-supabase-schema.mjs
  ```
  agar salinan di `app/src/main/assets/js/supabase-schema.js` (tombol **Lihat SQL Supabase**) ikut diperbarui.
- Pustaka pihak ketiga disimpan lokal di `app/src/main/assets/libs/` (tanpa CDN) beserta lisensinya.

## 3. Build & menjalankan

### Baris perintah (Windows PowerShell)
```powershell
$env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr'
.\gradlew.bat assembleDebug --console=plain
# APK: app\build\outputs\apk\debug\app-debug.apk
```
### Baris perintah (Linux/macOS)
```bash
./gradlew assembleDebug
```
### Pasang ke HP
```bash
adb install -r app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n com.desa.ehdw.tugaskpm/.MainActivity
```

Atau buka folder proyek di Android Studio dan tekan **Run ▶**.

### Konfigurasi aplikasi
- `applicationId`: `com.desa.ehdw.tugaskpm`
- `versionCode` / `versionName`: ubah di `app/build.gradle.kts`. Label versi di kartu **Tentang Aplikasi** diambil otomatis dari `AndroidBridge.appVersion()` (format `v` + `versionName`, mis. `v1.0`).

## 4. Menjalankan pengujian

```bash
node tests/cloud/e2e.mjs              # 59 pemeriksaan (Chrome headless + IndexedDB asli + server mock)
node tests/cloud/tahun-pendataan.mjs  # 9 pemeriksaan logika Tahun Pendataan (Node VM, tanpa jaringan)
```
- E2E memakai `tests/cloud/mock-server.mjs` untuk meniru Supabase/PostgREST, Google Apps Script, dan REST kustom — tidak memerlukan internet maupun project Supabase asli.
- Uji Supabase asli (opsional):
  ```powershell
  $env:SUPABASE_URL = 'https://xxxx.supabase.co'
  $env:SUPABASE_KEY = 'sb_publishable_...'   # atau anon key JWT
  node tests/cloud/supabase-live.mjs
  ```
  Jangan pernah menaruh URL/key asli di repo.
- Tangkapan layar dokumentasi (galeri UI) dapat dibuat ulang dengan data uji tanpa menyentuh HP:
  ```bash
  node tools/capture-galeri.mjs   # menulis PNG ke docs/images/ (Chrome/Edge headless)
  ```
  Tambahkan tangkapan layar baru di `tools/capture-galeri.mjs` dan daftarkan di `docs/GALERI.md` bila ada halaman baru.
- Helper HP fisik `tests/android/cdp.mjs` (butuh WebView debug & `adb forward`):
  ```bash
  adb forward tcp:9222 localabstract:webview_devtools_remote_$(adb shell pidof com.desa.ehdw.tugaskpm)
  node tests/android/cdp.mjs eval "document.title"
  node tests/android/cdp.mjs eval-file skrip.js
  node tests/android/cdp.mjs nav "file:///android_asset/dashboard.html"
  node tests/android/cdp.mjs shot hasil.png
  ```
  Untuk skrip multi-baris gunakan `eval-file` (argumen `eval` rentan terhadap masalah kutip di PowerShell).

## 5. Panduan mengubah kode

### Menambah halaman WebView
1. Buat berkas HTML di `app/src/main/assets/` dengan `body[data-page="nama-halaman"]` dan daftar `<script>` yang sama seperti halaman lain (lihat `dashboard.html`).
2. Tambahkan cabang di `start()` pada `js/app.js` untuk memanggil fungsi render halaman.
3. Tambahkan tautan/akses dari halaman yang sesuai.

### Menambah field / kategori sasaran
- Definisi kategori ada di `categoryInfo` (`js/app.js`), store & key di `db.js` (`STORES`), skema cloud di `supabase/schema.sql` (tabel + RPC `sync_push`/`sync_pull` + view), dan daftar store sinkron di `cloud-sync.js` (`SYNC_STORES`, `STORE_KEYS`).
- Setelah mengubah `schema.sql`, jalankan `node tools/build-supabase-schema.mjs` dan perbarui dokumentasi terkait.

### Menambah pengaturan
- Simpan preferensi di `localStorage` (kunci berawalan `ehdw_`), tambahkan kartu di `createProfilePage` (`js/app.js`), lalu hubungkan di fungsi `wire...` yang dipanggil di blok `if (editing)`.
- Bila pengaturan perlu ikut cadangan JSON, tambahkan pengumpulan & penerapannya di `snapshotSettings()` / `applyBackupSettings()` (`js/db.js`).

### Menambah metode native (AndroidBridge)
1. Tambahkan `@JavascriptInterface fun namaMetode(...)` di `inner class AndroidBridge` pada `MainActivity.kt`.
2. Panggil dari JS dengan pengecekan `window.AndroidBridge && typeof window.AndroidBridge.namaMetode === "function"` agar tetap aman di peramban/pengujian.
3. Untuk permintaan jaringan, gunakan `AndroidBridge.httpRequest` (hanya HTTPS) — jangan menambah klien jaringan native baru tanpa meninjau keamanannya.

### Mengubah tampilan
- Token & komponen utama ada di `css/style.css` (bagian akhir memuat penyempurnaan UI: target sentuh, kartu lipat, dropdown kustom, toast, modal, validasi, header) dan `css/components.css`.
- Komponen interaktif memakai `EHDWUI` (`components.js`): `toast`, `modal`, `dropdown`, `datePicker`, `checkboxGroup`, `radioGroup`, `collapsibles`. Hindari menambah `<select>`/`alert()`/`confirm()` bawaan agar tema tetap seragam.
- Uji tampilan di mode gelap dan terang, serta layar sempit (≤380 px).

### Mengubah pengingat bulanan
- Jadwal & penyimpanan preferensi: `ReminderScheduler.kt` (`triggerForMonth`, `nextTrigger`, `scheduleNext`, `cancel`).
- Notifikasi & keputusan bunyi: `ReminderReceiver.kt`; kanal `kpm_reminder_channel`, ID notifikasi `7303`.
- Sisi web: `wireReminderControls()`, `syncReminderIncompleteToNative()`, `nextReminderDate()` di `app.js` (harus konsisten dengan perhitungan H-5 di Kotlin).

## 6. Alur rilis

1. Perbarui `versionCode` dan `versionName` di `app/build.gradle.kts`.
2. Perbarui dokumentasi (`README.md`, `docs/`, `tests/cloud/LAPORAN.md` bila ada perubahan perilaku).
3. Jalankan `node tests/cloud/e2e.mjs` dan `node tests/cloud/tahun-pendataan.mjs` hingga lulus.
4. Build APK/AAB rilis melalui Android Studio (**Build → Generate Signed Bundle/APK**) dengan keystore sendiri; jangan commit keystore atau kata sandinya.
5. Uji pasang di HP fisik: alur profil → tambah data → pemantauan → ekspor → cadangan/restore → cloud (bila dipakai) → pengingat.

## 7. Memublikasikan ke GitHub

Repositori ini sudah dilengkapi `.gitignore` yang mengecualikan berkas build, `local.properties`, `node_modules`, artefak uji (screenshot, backup `.tar`, contoh ekspor), serta berkas sensitif lain. Sebelum push:

```bash
git status
git grep -n -I -E "supabase\\.co|sb_publishable_|eyJhbGciOi" -- . ':!app/src/main/assets/libs' || true
```
Pastikan tidak ada URL/key project cloud nyata yang ikut ter-commit. Langkah push pertama:

```bash
git init -b main
git add .
git commit -m "Rilis awal TUGAS KPM v1.0"
git remote add origin https://github.com/<akun>/<repo>.git
git push -u origin main
```

Bila repo GitHub belum ada, buat repo kosong (tanpa README/.gitignore) melalui <https://github.com/new>, lalu jalankan perintah di atas.

## 7b. Dashboard Pantau Admin (Electron)

Folder `dashboard-admin/` adalah aplikasi desktop terpisah untuk admin desa:

```powershell
cd dashboard-admin
npm install            # sekali saja (butuh internet)
npm start              # jalankan mode pengembangan (Electron)
npm run dist           # build portable: dist\TUGAS-KPM-Dashboard-Admin-1.0.0-portable.exe
node ..\tests\admin\e2e.mjs   # 21 pemeriksaan (Chrome headless + Supabase/GAS/REST tiruan)
```

Catatan:
- `node_modules/` dan `dist/` tidak di-commit (lihat `.gitignore`).
- `package.json` memakai `win.signAndEditExecutable: false` agar build portable tidak memerlukan hak pembuatan symbolic link `winCodeSign` di Windows tanpa Developer Mode; ikon default Electron dipakai.
- Renderer tidak memakai Node.js langsung; semua permintaan HTTPS dan simpan berkas melewati `preload.js` → IPC `main.js` (`http-request`, `save-file`).
- Saat menambah view/kolom Supabase untuk dashboard, perbarui `supabase/schema.sql`, lalu jalankan `node tools/build-supabase-schema.mjs` (untuk aplikasi kader) **dan** `node tools/build-dashboard-schema.mjs` (untuk tombol "Lihat SQL Dashboard" di dashboard admin), kemudian sesuaikan `dashboard-admin/src/app.js`.
- Tangkapan layar admin: `$env:CAPTURE_GALERI='1'; node tests\admin\e2e.mjs`.

## 8. Pemecahan masalah

| Gejala | Pemeriksaan |
|---|---|
| `e2e.mjs` gagal menemukan Chrome | Pasang Chrome/Edge atau set `CHROME_PATH` ke lokasi executable |
| Build gagal `SDK location not found` | Buat `local.properties` berisi `sdk.dir=...` atau buka proyek di Android Studio |
| Izin notifikasi tidak muncul | Android 13+: izin diminta saat aplikasi dibuka; bila pernah ditolak, aktifkan lewat Setelan HP → Aplikasi → TUGAS KPM → Notifikasi (atau matikan-nyalakan Pengingat Bulanan untuk memicu permintaan ulang) |
| Pengingat tidak tepat waktu di Xiaomi/MIUI | Matikan optimasi baterai untuk TUGAS KPM; alarm memakai `setAndAllowWhileIdle` (inexact) |
| Cloud gagal sinkron | Cek **Cek Koneksi**, pastikan URL `https://` dan anon/publishable key benar, serta `schema.sql` sudah dijalankan |
| Data hasil restore tidak masuk cloud | Setelah restore aplikasi menandai `full_push`; pastikan cloud terkonfigurasi lalu tunggu/tekan **Sinkronkan Sekarang** |
| Dropdown terpotong di kartu lipat | Pastikan `components.js` versi terbaru (`settle` menyetel `overflow: visible`) |
