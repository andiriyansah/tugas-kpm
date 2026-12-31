# Informasi Modul Aplikasi TUGAS KPM

Dokumen ini menjelaskan setiap modul (berkas) aplikasi, tanggung jawabnya, antarmuka yang diekspos, dan bagaimana modul saling terhubung. Semua modul JavaScript halaman dimuat sebagai skrip biasa (bukan ES module) dan berbagi global `window`; urutan pemuatan di setiap halaman HTML: `db.js` → `umur.js` → `indicators.js` → `components.js` → (`export.html`: jsPDF, jsPDF-AutoTable, `xlsx.js`, `import.js`, `export-data.js`, `pdf.js`) → `cloud-sync.js` → (`edit-profil.html`: `supabase-schema.js`) → `app.js`.

## 1. Modul inti WebView (`app/src/main/assets/js/`)

| Berkas | Ukuran | Tanggung jawab |
|---|---:|---|
| `app.js` | ±272 KB | Otak aplikasi: router halaman (`setPage`, `start`), seluruh layar (sambutan, pilih profil, beranda, tambah/edit data, pemantauan, daftar sasaran, detail, ekspor & impor, pengaturan umum), validasi formulir, rekap/grafik, Tahun Pendataan, pengingat, cadangan, kode Apps Script & modal kode |
| `components.js` | ±23 KB | Komponen UI kustom `window.EHDWUI`: `toast`, `modal`, `dropdown`, `datePicker`, `checkboxGroup`, `radioGroup`, `collapsibles` |
| `db.js` | ±19 KB | Lapisan penyimpanan `window.EHDWDB`: IndexedDB v3 (store data + `backup` + `outbox` + `sync_meta`), fallback `localStorage`, outbox, snapshot/restore + pengaturan cadangan, snapshot otomatis harian |
| `cloud-sync.js` | ±49 KB | Mesin sinkronisasi `window.EHDWCloud`: konfigurasi penyedia, validasi, transport `AndroidBridge.httpRequest`/fetch, push/pull per penyedia, LWW, retry, penjadwal otomatis, status, Tahun Pendataan |
| `export-data.js` | ±24 KB | `window.EHDWExportData.create(ctx)`: menyusun lembar Excel & tabel PDF dari data sasaran, pemantauan, status; murni (tanpa DOM/DB) |
| `xlsx.js` | ±25 KB | `window.EHDWXLSX`: pembuat dan pembaca workbook XLSX (ZIP + SpreadsheetML) tanpa pustaka eksternal |
| `pdf.js` | ±16 KB | `window.EHDWPDF.build(...)`: tata letak laporan PDF (kop, metadata, tabel per bulan, rekap kondisi, blok tanda tangan) memakai jsPDF + AutoTable |
| `import.js` | ±13 KB | Pemetaan & validasi impor Data Sasaran dari workbook XLSX (tanpa DOM/DB) |
| `indicators.js` | ±10 KB | Konfigurasi indikator layanan per kategori, jadwal, periode, dan aturan kondisi (`window.EHDWIndicators`) |
| `umur.js` | ±2 KB | Perhitungan umur (tahun/bulan) dari tanggal lahir (`window.EHDWUmur`) |
| `supabase-schema.js` | ±16 KB | Salinan `supabase/schema.sql` sebagai `window.EHDWSupabaseSchema` untuk tombol **Lihat SQL Supabase**; dihasilkan otomatis oleh `tools/build-supabase-schema.mjs` |

### 1.1 `app.js` — halaman & alur

- **Router & kerangka**: `setPage(title, content, nav, header)` merender header (judul, tombol kembali, ikon pengaturan; khusus Beranda menampilkan kapsul Tahun Pendataan di kiri) + konten + navigasi bawah 5 tab (Beranda, Tambah, Pantau, Data, Ekspor). `start()` memastikan aplikasi selalu dibuka lewat `index.html` per sesi, memuat halaman sesuai `body[data-page]`, dan mengirim status pengingat ke native.
- **Halaman**: `renderIndex`, `renderLogin`, `renderDashboard`, `createProfilePage` (profil + semua kartu Pengaturan Umum), `renderCategoryChoices`, `createTargetForm` (tambah/edit data), `renderMonitoringCategories`, `renderTargetList`, `renderMonitoringForm`, `renderDataSummary`, `renderDetail`, `renderDelete`, `renderExport`.
- **Kategori sasaran** (`categoryInfo`): `keluarga` (kunci `nik_kk`), `anak`, `remaja`, `catin`, `ibu` (kunci `nik`). Formulir & daftar memakai konfigurasi field per kategori.
- **Rekap Beranda**: `readAllRecords()`, `monthCoverage()`, `answeredMonitoringRows()`, `totalAnsweredMonitoringRows()`, grafik Chart.js (`renderCategoryChart`, `renderTrendChart`), pemilih bulan yang dibatasi Tahun Pendataan (`monthOptions()`, `defaultMonth()`).
- **Pemantauan**: `monitoringMonth(row)` = `bulan_pemantauan || tgl_pemantauan[0..6]`; kunci sinkronisasi `kategori|nik_sasaran|indikator_id|bulan`.
- **Tahun Pendataan (UI)**: `tahunPendataanYear()`, `monthOptions()`, `tahunPendataanItems()`, `wireTahunPendataan()` memakai dropdown kustom; kartu menampilkan tahun aktif & pilihan Otomatis/tahun tertentu.
- **Pengingat (UI)**: `nextReminderDate()`, `formatReminderDate()`, `syncReminderIncompleteToNative()`, `wireReminderControls()`; menghitung status belum selesai dari `monthCoverage` bulan berjalan dan memanggil `AndroidBridge.updateReminderState`.
- **Cadangan & pemulihan**: `wireBackupControls()`, `loadSnapshots()`, `importBackup()`, `restoreBackupPayload()` (konfirmasi tambahan "Ganti koneksi cloud?" bila konfigurasi cloud di cadangan berbeda), `backupCloudPatch()`, `backupCloudDiffers()`.
- **Ekspor/Impor**: `renderExport`, `stageExport`, `runExport`, `shareBlob`, `openBlob`, `downloadBlob`, `exportDataApi()`; impor Data Sasaran memakai `import.js` + `xlsx.js`.
- **Modal kode**: `openCodeModal()` dipakai untuk skrip Apps Script dan SQL Supabase (tombol Salin).
- **Utilitas**: `icon()`, `esc()`, `formatNumber`, `formatDay`, `formatTime`, `link()`, `params()`, `pageError()`, `guardUnsaved()`.

### 1.2 `components.js` — `EHDWUI`

| Fungsi | Keterangan |
|---|---|
| `toast(message, type, options)` | Notifikasi dalam aplikasi di **atas layar** (di bawah header), ikon status (berhasil/gagal/peringatan), auto-dismiss; `options.actionLabel/onAction` untuk tombol aksi, `duration` |
| `modal(options)` | Dialog konfirmasi/verifikasi kustom (ikon peringatan, fokus terkurung, `inert` latar, tombol Batal/konfirmasi) |
| `dropdown(container, options)` | Dropdown kustom (tombol `role=listbox`, dukungan keyboard panah/Home/End/Enter/Escape, tanpa chevron, pilihan aktif berwarna hijau, `getValue/setValue/setItems`) |
| `datePicker(container, value, onChange, yearStart, yearEnd)` | Pemilih tanggal format `DD/MM/YYYY` dengan validasi tanggal mustahil |
| `checkboxGroup`, `radioGroup` | Grup pilihan kustom yang dapat diakses |
| `collapsibles(root, options)` | Kartu lipat/akordeon; animasi tinggi; setelah terbuka `overflow: visible` agar daftar dropdown tidak terpotong; `aria-expanded` & `hidden` |

### 1.3 `db.js` — `EHDWDB`

- **Nama DB**: `ehdw-sinar-gading` (versi 3). Store: `profil` (`id` auto), `keluarga` (`nik_kk`), `anak`/`remaja`/`catin`/`ibu` (`nik`), `pemantauan` (`id` auto), `status_sasaran` (`id`), `backup` (`id` auto), `outbox` (`seq` auto), `sync_meta` (`key`).
- **API**: `open`, `all`, `get`, `put`, `remove`, `clear`, `snapshot`, `restore`, `runAutoSnapshotIfDue`, `usingFallback`, `syncKeyFor`, `monitoringSyncKey`.
- **Outbox**: setiap `put`/`remove` pada 7 store data (kecuali `profil`, `backup`, `outbox`, `sync_meta`) mencatat entri `{store, key, op, updated_at, created_at}`; `preserveTimestamps`/`silent`/saat restore tidak mencatat outbox.
- **Snapshot otomatis**: interval 24 jam saat ada aktivitas, maksimal 14 snapshot, disimpan di store `backup` (tidak masuk snapshot).
- **Format cadangan**:
  ```json
  {
    "format": "ehdw-sinar-gading",
    "version": 3,
    "exported_at": "ISO-8601",
    "settings": {
      "tahun_pendataan": "auto",
      "auto_backup": false,
      "cloud": {
        "provider": "supabase", "supabase_url": "", "supabase_anon_key": "",
        "url": "", "token": "", "pin": "", "rest_url": "", "rest_token": "",
        "rest_auth_mode": "bearer", "kode_desa": "", "conflict_policy": "latest_wins", "auto_sync": true
      }
    },
    "data": { "profil": [], "keluarga": [], "anak": [], "remaja": [], "catin": [], "ibu": [], "pemantauan": [], "status_sasaran": [] }
  }
  ```
- **Restore**: mengganti seluruh store data sesuai file, mengosongkan `outbox` & `sync_meta`, menandai `full_push=true`, lalu menerapkan `settings` (bila ada; file lama tanpa `settings` tetap didukung). `backup` (arsip snapshot) tidak dihapus.
- **Fallback**: bila IndexedDB gagal dibuka, data disimpan di `localStorage` dengan kunci `ehdw-sinar-gading:<store>` dan aplikasi menampilkan peringatan.

### 1.4 `cloud-sync.js` — `EHDWCloud`

- **Konfigurasi**: `ehdw_cloud_config` di `localStorage` (penyedia, kredensial, `kode_desa`, `conflict_policy`, `auto_sync`, status sinkron terakhir, `needs_reset`). `getConfig`, `saveConfig`, `isConfigured`, `validateConfig`, `connectionId`.
- **API publik**: `providers`, `providerLabels`, `testConnection`, `syncNow(profile, options)`, `notifyLocalChange`, `refreshPending`, `pendingCount`, `getStatus`, `getAppScriptCode`, `getTahunPendataan`, `setTahunPendataan`.
- **Penyedia**: `supabase` (RPC `sync_ping`/`sync_push`/`sync_pull` via PostgREST), `gas` (POST Apps Script dengan aksi `ping`/`push`/`pull`), `rest` (eksperimental: `POST /sync/ping`, `/sync/push`, `/sync/pull`).
- **Sinkronisasi**: `buildChanges` (koalesensi outbox + full push), `pushChanges` (batch 200, `skippedRows` untuk konflik), `pullChanges`, `applyServerRows` (LWW berdasarkan `updated_at`, tombstone, lindungi data lokal lebih baru).
- **Kursor & reset**: `sync_meta.cursor = {endpoint, since, year}`; koneksi berubah → `needs_reset` → full push + pull; Tahun Pendataan berubah/kursor tahun berbeda → tarik ulang tahun aktif (`since=null`) tanpa full push.
- **Tahun Pendataan**: `getTahunPendataan()` → `{mode: "auto"|"manual", stored, year, realYear}`; `setTahunPendataan(value)` menyimpan `ehdw_tahun_pendataan`; `rowDataYear(row)` dari `payload.created_at`/`created_at`/`updated_at`; `filterRowsByTahun(rows, year)` (baris tanpa tanggal tetap diambil).
- **Penjadwal**: `startScheduler()` — sinkron saat aplikasi dibuka, saat online kembali, saat kembali ke depan, debounce ±2 detik setelah perubahan lokal, pull berkala 60 detik, retry 5 dtk → 30 dtk → 2 mnt → 5 mnt. UI tidak menunggu jaringan.
- **Transport**: di Android memakai `AndroidBridge.httpRequest(requestId, method, url, body, headersJson)` (hanya `https://`, header dibatasi `apikey`, `authorization`, `content-type`, `accept`, `prefer`, `x-client-info`); di peramban memakai `fetch` (untuk pengujian).

### 1.5 Modul laporan

- **`export-data.js`**: menerima konteks (`categoryInfo`, `getIndicators`, `conditionForMonth`, dll.) dan menyediakan `excelSheets`, `pdfSheets`, `monthsForReport` helpers, label bulan, dan rekap status.
- **`xlsx.js`**: `read(file)` → objek workbook; `build(sheets, options)` → Blob XLSX (ZIP disusun sendiri, termasuk format angka/teks & warna status).
- **`pdf.js`**: `build({type, sheets, period, profile, defaults, monthsShort, monthsLong, statusColors, exportCell})` → Blob PDF dengan jsPDF + AutoTable (dimuat lokal di `export.html`).
- **`import.js`**: `parse`/validasi baris Excel Data Sasaran berdasarkan field kategori & wilayah profil; mengembalikan baris siap simpan dan daftar kesalahan.

### 1.6 `indicators.js` & `umur.js`

- `indicators.js` mendefinisikan kelompok indikator per kategori (anak, remaja, catin, ibu), jadwal (bulanan, periode, kuartalan, sekali), dan aturan kondisi sasaran. Dipakai `completion`, `getIndicators`, `monthCoverage`, formulir pemantauan, dan ekspor.
- `umur.js` menghitung umur dari tanggal lahir (tahun & bulan) untuk validasi kategori (mis. calon pengantin < 16 tahun diberi peringatan) dan tampilan detail.

## 2. Halaman WebView (`app/src/main/assets/`)

| Halaman | `data-page` | Isi |
|---|---|---|
| `index.html` | `index` | Layar sambutan: logo KPM, "Selamat Datang", tagline, kapsul kampung (bila profil ada), tombol **Mulai**, **Impor Cadangan**, catatan offline |
| `login.html` | `login` | "Pilih Profil KPM" → Lanjutkan ke Beranda / Pengaturan |
| `profile.html` | `profile` | Formulir buat profil pertama |
| `dashboard.html` | `dashboard` | Beranda: sapaan + status cadangan lokal, pencarian global, kartu rekap (angka, grafik, pemilih bulan), grid menu aksi, kartu cloud opsional |
| `tambah-data/index.html` + `keluarga|anak|remaja|catin|ibu.html` | `tambah-index`, `tambah-form` | Pilihan kategori & formulir tambah sasaran (edit memakai `data-sasaran/edit.html`) |
| `pemantauan/index.html` + `keluarga|anak|remaja|catin|ibu.html` | `monitor-index`, `monitor-list`, `monitor-form` | Pilihan kategori, daftar sasaran + status kelengkapan, formulir pemantauan indikator |
| `data-sasaran/index.html` + `keluarga|anak|remaja|catin|ibu.html` | `data-index`, `data-list` | Ringkasan data per kategori, daftar sasaran dengan pencarian/filter bulan |
| `data-sasaran/detail.html`, `edit.html`, `hapus.html` | `data-detail`, `data-edit`, `data-delete` | Detail sasaran (termasuk riwayat pemantauan & audit by), edit, hapus |
| `export.html` | `export` | Cetak Laporan (Data Sasaran / Hasil Pemantauan; Excel/PDF; pilih bulan & kategori; Bagikan/Simpan) dan Impor Data Sasaran |
| `edit-profil.html` | `edit-profile` | **Pengaturan Umum** (semua kartu akordeon) |

Setiap halaman hanya berisi kerangka HTML + daftar skrip; konten dirender oleh `app.js`.

## 3. Modul native Android (`app/src/main/java/com/desa/ehdw/tugaskpm/`)

| Berkas | Tanggung jawab |
|---|---|
| `MainActivity.kt` | Menyiapkan WebView (`loadUrl("file:///android_asset/index.html")`), tombol kembali, pemilih file (WebChromeClient), izin kamera & notifikasi, kanal notifikasi umum, `postNotification`, dan `inner class AndroidBridge` |
| `ReminderScheduler.kt` | Menyimpan preferensi pengingat (`SharedPreferences` `kpm_reminder`), menghitung jadwal H-5 pukul 08.00, menjadwalkan `AlarmManager.setAndAllowWhileIdle`, membatalkan alarm |
| `ReminderReceiver.kt` | Menerima alarm/boot/perubahan waktu, memutuskan apakah pengingat perlu tampil (status belum selesai bulan berjalan), menampilkan notifikasi kanal `kpm_reminder_channel`, menjadwalkan bulan berikutnya |
| `ui/theme/*.kt` | Tema Jetpack Compose untuk kerangka Activity |

### 3.1 `AndroidBridge` (antarmuka JS ↔ native)

| Metode | Fungsi |
|---|---|
| `saveFile(base64, filename, mime)` | Menyimpan berkas ke folder **Download** (MediaStore di Android 10+; FileProvider di bawahnya) dan memposting notifikasi "Ekspor Berhasil" |
| `openFile(base64, filename, mime)` | Menulis ke cache lalu membuka berkas dengan aplikasi lain via chooser |
| `shareFile(base64, filename, mime)` | Menulis ke cache lalu membagikan berkas via `Intent.ACTION_SEND` (FileProvider) |
| `showNotification(title, message)` | Notifikasi native di panel HP (kanal `kpm_general_channel`) |
| `exitApp()` | Menutup aplikasi (`finishAndRemoveTask`/`finishAffinity`) |
| `httpRequest(requestId, method, url, jsonBody, headersJson)` | Permintaan HTTPS untuk sinkronisasi cloud (respons dikirim balik via event JS `ehdw-http-response`) |
| `appVersion()` | Mengembalikan `versionName` aplikasi (dipakai kartu Tentang Aplikasi) |
| `setReminder(enabled)` | Mengaktifkan/menonaktifkan pengingat bulanan; meminta izin notifikasi bila belum diberikan |
| `updateReminderState(monthKey, incomplete)` | Menyimpan status bulan berjalan (belum selesai/selesai) untuk keputusan bunyi pengingat |

## 4. Basis data cloud (`supabase/schema.sql`)

- **Tabel mentah** (payload `jsonb` per record, RLS aktif tanpa policy sehingga hanya bisa diakses lewat RPC): `keluarga`, `anak`, `remaja`, `catin`, `ibu`, `pemantauan`, `status_sasaran`. Kolom: `key`, `payload`, `kode_desa`, `updated_at`, `server_updated_at` (diisi trigger `sync_touch_row`), `deleted`, `updated_by_id/name`, `created_by_id/name`, `created_at`.
- **`audit_log`**: riwayat `insert/update/delete` (store, row_key, action, kader, waktu, payload).
- **RPC** (`security definer`, `grant execute ... to anon, authenticated`):
  - `sync_ping()` → status server,
  - `sync_push(p_kader_id, p_kader_name, p_rows jsonb)` → terapkan baris dengan LWW (`updated_at` lebih baru), kembalikan hasil per baris (`insert/update/skipped` + baris server bila konflik),
  - `sync_pull(p_since timestamptz)` → baris dengan `server_updated_at > p_since` (atau semua bila `null`) dan `server_time` sebagai kursor.
- **View** (kolom biasa, `grant select to anon`): `v_keluarga`, `v_anak`, `v_remaja`, `v_catin`, `v_ibu`, `v_pemantauan`, `v_status_sasaran`, `v_sasaran` — untuk dashboard pemantauan di masa depan.
- `bersihkan-data-uji.sql`: opsional, mengosongkan 7 tabel + `audit_log` untuk membersihkan data uji sebelum dipakai sungguhan.

## 4b. Modul Dashboard Pantau Admin (`dashboard-admin/`)

Aplikasi desktop Electron terpisah untuk admin desa (baca-saja, integrasi manual **Supabase, Google Sheets Apps Script, atau REST kustom**):

| Berkas | Tanggung jawab |
|---|---|
| `main.js` | Proses utama Electron: jendela 1280×840, IPC `http-request` (hanya `https://`, plus `http://localhost` untuk pengujian), `save-file` (dialog Simpan), `app-version` |
| `preload.js` | `contextBridge.exposeInMainWorld("desktopBridge", { isDesktop, request, saveFile, appVersion })` |
| `src/index.html`, `src/styles.css` | Kerangka UI: sidebar 6 menu (Ikhtisar, Data Sasaran, Pemantauan, Kader & Audit, Ekspor, Koneksi Data), filter global, toast, modal; tema gelap hijau |
| `src/app.js` | Klien tiga penyedia: Supabase (`v_sasaran_pantau`, `v_pemantauan`, `v_status_sasaran`, `v_audit_log`), Google Sheets (`POST action=dashboard` / `ping` via Apps Script), REST kustom (`POST /sync/ping`, `/dashboard/data`); konfigurasi manual di `localStorage` (`ehdwdash_config`; kompatibel dengan format lama `{url,key}`), filter global, perhitungan KPI/kelengkapan/kader, grafik Chart.js, Data Sasaran dengan sub-tab per kategori + detail sasaran per view kategori, Pemantauan dengan sub-tab kategori + daftar indikator terisi/belum tiap sasaran (memakai `EHDWIndicators.groups` & kondisi sasaran) + rekap indikator, ekspor Excel & PDF memakai mesin yang sama dengan aplikasi kader (`vendor/export-data.js`, `vendor/pdf.js`, `vendor/xlsx.js`, jsPDF + AutoTable; isian lengkap dari view `v_keluarga`..`v_ibu` untuk Supabase); aksi audit dinamis (insert/update/delete atau push/pull/ping untuk Google Sheets) |
| `src/dashboard-schema.js` | Salinan `supabase/schema.sql` sebagai `window.EHDWDashboardSchema` untuk tombol **Lihat SQL Dashboard (schema.sql)** + Salin SQL di Koneksi Data; dihasilkan `tools/build-dashboard-schema.mjs` |
| `src/vendor/` | Salinan lokal Chart.js, `xlsx.js`, `indicators.js`, `export-data.js`, `pdf.js`, jsPDF, jsPDF-AutoTable + lisensi |
| `package.json` | Skrip `npm start` (Electron) dan `npm run dist` (electron-builder target **portable** Windows x64) |

View Supabase khusus dashboard (ditambahkan di `supabase/schema.sql`, `grant select ... to anon, authenticated`):
- `v_sasaran_pantau` — gabungan 5 kategori dengan kolom `kategori, nik, nama, no_kk, dusun, rt, posyandu, paud, nama_kpm, created_by_name, updated_by_name, created_at, updated_at, deleted` (hanya `deleted = false`).
- `v_audit_log` — `id, store, row_key, action, kader_id, kader_name, record_updated_at, received_at` (tanpa payload mentah).

## 5. Modul pengujian & alat

| Berkas | Fungsi |
|---|---|
| `tests/cloud/e2e.mjs` | Uji end-to-end di Chrome headless + IndexedDB asli dengan Supabase/GAS/REST tiruan (`mock-server.mjs`): DB/outbox, LWW, tombstone, kursor, retry, UI Pengaturan/Beranda, pengaturan dalam cadangan JSON, ekspor Excel/PDF & berbagi. 59 pemeriksaan |
| `tests/cloud/mock-server.mjs` | Server tiruan PostgREST/Supabase, Apps Script, REST + endpoint inspeksi state |
| `tests/cloud/supabase-live.mjs` | Uji integrasi Supabase asli (butuh `SUPABASE_URL` & `SUPABASE_KEY` dari environment) |
| `tests/cloud/tahun-pendataan.mjs` | Uji logika Tahun Pendataan (`get/setTahunPendataan`, `filterRowsByTahun`, `rowDataYear`, `prepareState` kursor tahun) dengan Node VM |
| `tests/android/cdp.mjs` | Helper Chrome DevTools Protocol untuk HP via `adb forward` (eval, nav, shot, reload) |
| `tests/android/console-log.mjs`, `LAPORAN.md` | Pemeriksaan konsol & laporan uji HP fisik |
| `tests/admin/e2e.mjs` | Uji end-to-end Dashboard Pantau Admin di Chrome headless + server tiruan Supabase/GAS/REST (21 pemeriksaan, termasuk dropdown kustom, detail sasaran tanpa scroller/tombol X, ekspor Excel/PDF via jembatan desktop, dan perpindahan penyedia); `CAPTURE_GALERI=1` menghasilkan `docs/images/admin-*.png` |
| `tools/build-supabase-schema.mjs` | Menyalin `supabase/schema.sql` ke `app/src/main/assets/js/supabase-schema.js` (jalankan ulang setiap kali skema berubah) |

## 6. Alur data ringkas

1. **Simpan data lokal**: formulir → `EHDWDB.put(store, record)` → IndexedDB + entri `outbox` (kecuali `profil`) → event `notifyLocalChange` → `EHDWCloud` menjadwalkan sinkron (debounce).
2. **Push**: outbox + (bila full push) seluruh data → `sync_push`/aksi `push` → baris dengan `updated_at` lebih lama dari server dikembalikan sebagai `skippedRows` → `applyServerRows` menyelesaikan konflik (LWW).
3. **Pull**: `sync_pull(p_since)` → saring dengan Tahun Pendataan (`filterRowsByTahun`) → `applyServerRows` (tambah/ubah/hapus tombstone, `preserveTimestamps` agar tidak masuk outbox) → simpan kursor `{endpoint, since, year}`.
4. **Tampilan**: halaman membaca IndexedDB lewat `readAllRecords`/`EHDWDB.all`, menghitung rekap dengan `monthCoverage`/`indicators.js`, merender dengan `components.js` + Chart.js.
5. **Laporan**: `export-data.js` menyusun lembar → `xlsx.js`/`pdf.js` → `Blob` → `stageExport` → tombol **Bagikan** (`AndroidBridge.shareFile`) / **Simpan** (`AndroidBridge.saveFile`).
6. **Cadangan**: `EHDWDB.snapshot()` (data + `settings`) → file JSON / store `backup`; pemulihan lewat `restoreBackupPayload` → konfirmasi cloud bila perlu → `EHDWDB.restore()` → `full_push=true`.
