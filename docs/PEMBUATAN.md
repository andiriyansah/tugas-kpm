# Detail Pembuatan Aplikasi TUGAS KPM

Dokumen ini merekam latar belakang, keputusan desain, cara kerja teknis, dan riwayat pengembangan aplikasi. Untuk daftar modul lihat [`MODUL.md`](MODUL.md); untuk protokol cloud lihat [`sinkronisasi-cloud.md`](sinkronisasi-cloud.md).

## 1. Latar belakang & tujuan

Aplikasi dibuat sebagai **alat bantu lapangan (field companion) untuk Kader Pembangunan Manusia (KPM)** di tingkat desa dalam pendataan dan pemantauan program pemerintah terkait **P3S (Percepatan Pencegahan dan Penurunan Stunting)**. Kader mencatat sasaran (keluarga, anak 0–59 bulan, remaja putri, calon pengantin, ibu hamil & nifas) dan mengisi pemantauan indikator layanan tiap bulan; hasilnya dilaporkan ke **admin desa** untuk diinput ke **aplikasi resmi eHDW (e-Human Development Worker)** milik Kementerian Desa dan Pembangunan Daerah Tertinggal (Kemendes PDT).

**Posisi aplikasi:**

- **Bukan aplikasi resmi Kemendes PDT dan bukan pengganti eHDW.** Tidak ada integrasi langsung ke eHDW; alurnya kader → ekspor/bagikan laporan → admin desa → input ke eHDW.
- Dirancang untuk wilayah **blank spot** (tanpa sinyal) dan sebagai alternatif yang lebih sederhana dibanding aplikasi KPM Android resmi.
- **Cloud (Supabase/Sheets/REST) adalah fitur tambahan opsional** yang dipakai admin desa untuk **menangkap seluruh data kader di wilayah desanya** (konsolidasi data sebelum diinput ke eHDW) — bukan pengganti eHDW.
- Jika Kementerian mengubah modul pendataan/pemantauan resmi di kemudian hari, aplikasi akan disesuaikan lewat pembaruan.

Kendala lapangan yang menjadi dasar desain:

- Di banyak posyandu, sinyal internet tidak stabil atau tidak tersedia saat pendataan di rumah warga.
- Perangkat kader beragam (layar kecil, RAM terbatas); aplikasi harus ringan dan seluruh asetnya lokal.
- Data sasaran sensitif (NIK, alamat), sehingga cloud harus **opsional dan sepenuhnya di bawah kendali admin desa**.
- Beberapa kader dapat bekerja pada satu desa yang sama; dibutuhkan penggabungan data tanpa server khusus — cukup Supabase gratis (atau Google Sheets yang sudah familiar).

Tujuan produk:

1. Aplikasi Android yang **berfungsi penuh tanpa internet** untuk pendataan & pemantauan.
2. Sinkronisasi cloud **opsional** (satu project = satu desa) dengan konflik sederhana yang dapat diprediksi (data terbaru menang).
3. Antarmuka berbahasa Indonesia yang ramah untuk kader: tombol besar, kartu ringkas, teks tidak berlebihan, dan pengingat bulanan di panel notifikasi HP.

## 2. Keputusan desain utama

| Keputusan | Alasan |
|---|---|
| **WebView offline-first + native Kotlin tipis** | Satu basis kode UI (HTML/CSS/JS) cepat dirapikan dan diuji di peramban; native hanya untuk yang tidak bisa dilakukan web: simpan/bagikan berkas, HTTP bridge ke cloud, notifikasi & alarm panel HP |
| **IndexedDB sebagai sumber kerja** | Kapasitas lebih besar dari `localStorage`, transaksi andal; `localStorage` hanya untuk konfigurasi kecil & fallback |
| **Cloud opsional, satu penyedia aktif** | Tanpa konfigurasi cloud, aplikasi tidak mengirim data apa pun; admin memilih Supabase, Google Sheets, atau REST untuk konsolidasi data kader di desanya (bukan pengganti eHDW) |
| **Skema `jsonb` per record + view SQL** | Record aplikasi fleksibel (tiap kategori punya field berbeda); view kolom biasa disiapkan untuk dashboard pemantauan di masa depan |
| **Tanpa login asli** | Kader cukup mengisi profil (`kader_id`, `nama_kpm`) — mengurangi hambatan adopsi; jejak audit tetap dicatat per perubahan |
| **`profil` tidak disinkronkan** | Profil milik masing-masing kader/HP; identitas kader dipakai sebagai `created_by_*`/`updated_by_*` |
| **`anon`/publishable key saja, tanpa `service_role`** | Aman untuk aplikasi klien; tabel mentah dikunci RLS dan hanya dapat diakses lewat RPC `security definer` |
| **LWW (`updated_at`) + tombstone** | Sederhana dan mudah dijelaskan ke kader; penghapusan tidak “hidup kembali” saat kader lain menarik data |
| **Kursor `server_updated_at` dengan jeda aman 30 detik** | Pull inkremental efisien dan tahan terhadap transaksi push yang belum commit |
| **Tahun Pendataan** | Satu aplikasi dipakai bertahun-tahun; data tahun lama tetap di cloud tetapi tidak perlu diambil ke HP. Bawaan mengikuti tahun nyata berjalan, bisa dikunci manual |
| **Cadangan JSON memuat pengaturan** | Memudahkan pindah HP: data + koneksi cloud + Tahun Pendataan + preferensi cadangan ikut pulih, dengan konfirmasi tambahan bila koneksi cloud berbeda |
| **Pengingat bulanan native (AlarmManager)** | Tetap berbunyi walau aplikasi tidak sedang dibuka; tidak butuh WorkManager/Firebase; jadwal dihitung ulang setelah reboot |
| **Komponen UI kustom** | Dropdown, toast, dialog, tanggal, radio/checkbox, dan kartu lipat diseragamkan dengan tema hijau gelap/terang; tidak bergantung pada tampilan bawaan browser |

## 3. Tumpukan teknologi

- **Android**: Kotlin 2.2.10, AGP 9.5.3, `compileSdk`/`targetSdk` 37, `minSdk` 24, Jetpack Compose (kerangka Activity/tema), AndroidX Core, WebView.
- **WebView**: HTML5, CSS3 (variabel CSS, `color-mix`, `env(safe-area-inset-*)`), JavaScript ES5/ES2015 tanpa framework, IndexedDB, Service Worker (opsional untuk aset).
- **Pustaka lokal**: Font Awesome Free 6.7.2, Chart.js 4.4.7, jsPDF 4.2.1, jsPDF-AutoTable 5.0.9, utilitas Tailwind CSS 3.4.17 terkompilasi. Mesin XLSX, PDF layout, ekspor/impor data, dan sinkronisasi ditulis sendiri.
- **Pengujian**: Node.js 20+ (tanpa dependensi npm), Chrome/Edge headless via CDP, helper ADB/CDP untuk HP fisik.
- **Alat bantu**: `node tools/build-supabase-schema.mjs` untuk menyinkronkan skema SQL ke aset aplikasi.

## 4. Model data lokal (IndexedDB `ehdw-sinar-gading` v3)

| Store | Key | Isi penting |
|---|---|---|
| `profil` | `id` (auto) | `nama_kpm`, `kader_id`, `kampung`, `posyandu`, `paud`, `wilayah: [{dusun, rt[]}]` |
| `keluarga` | `nik_kk` | `nama_kk`, `no_hp`, `dusun`, `rt`, `alamat`, `nama_kpm`, `posyandu`, audit |
| `anak` | `nik` | `no_kk`, `keluarga_id`, `nama`, `tgl_lahir`, `jenis_kelamin`, `nama_ayah`, `nama_ibu`, `dusun`, `rt`, `paud`, `posyandu`, audit |
| `remaja` | `nik` | `no_kk`, `nama`, `tgl_lahir`, `dusun`, `rt`, `posyandu`, audit |
| `catin` | `nik` | `no_kk`, `nama`, `tgl_lahir`, `pernikahan_ke`, `tgl_pernikahan`, `dusun`, `rt`, audit |
| `ibu` | `nik` | `no_kk`, `nama`, `tgl_lahir`, `kehamilan_ke`, `tph`, `tpl`, `dusun`, `rt`, audit |
| `pemantauan` | `id` (auto) | `kategori`, `nik_sasaran`, `indikator_id`, `jawaban` (`ya`/`tidak`), `periode`, `bulan_pemantauan`/`tgl_pemantauan`, audit |
| `status_sasaran` | `id` (`kategori|nik|bulan`) | `kondisi` (array), `bulan_pemantauan`, audit |
| `backup` | `id` (auto) | Snapshot otomatis: `{timestamp, data, size, type}` |
| `outbox` | `seq` (auto) | Antrean perubahan `{store, key, op, updated_at, created_at}` |
| `sync_meta` | `key` | `cursor` (`{endpoint, since, year}`), `full_push` |

- Semua record data mendapat `created_at`, `updated_at`, `created_by_id/name`, `updated_by_id/name` lewat `applyKaderAudit` di `app.js`.
- `pemantauan` memakai kunci sinkronisasi gabungan `kategori|nik_sasaran|indikator_id|bulan` karena `id` lokal auto-increment tidak stabil antarperangkat.

## 5. Alur sinkronisasi cloud

```mermaid
sequenceDiagram
  participant H as HP Kader (IndexedDB)
  participant C as cloud-sync.js
  participant S as Cloud (Supabase / GAS / REST)
  H->>C: put/remove lokal → outbox
  C->>C: debounce ±2 dtk
  C->>S: push(outbox / semua data bila full push)
  S-->>C: hasil per baris (insert/update/skipped + row server)
  C->>H: applyServerRows(skippedRows) — LWW
  C->>S: pull(since kursor)
  S-->>C: rows + server_time
  C->>C: filterRowsByTahun(rows, Tahun Pendataan aktif)
  C->>H: applyServerRows(rows tersaring) — preserveTimestamps
  C->>H: simpan kursor {endpoint, since, year}
```

- **Penyedia**: `supabase` (PostgREST RPC), `gas` (Apps Script `doPost` aksi `ping/push/pull`), `rest` (kontrak di `docs/sinkronisasi-cloud.md`, belum diuji server nyata).
- **Pemicu sinkron**: perubahan lokal (debounce ±2 dtk), aplikasi dibuka, kembali ke depan, online kembali, berkala 60 dtk selama aplikasi aktif, setelah restore/ganti koneksi/tahun. Gagal → retry 5 dtk, 30 dtk, 2 mnt, 5 mnt.
- **Konflik**: `updated_at` terbaru menang. Baris yang dikirim tetapi lebih lama dari server menerima versi server lewat `skippedRows`. `preserveTimestamps` mencegah data hasil pull/restore masuk outbox lagi.
- **Tombstone**: hapus lokal menjadi `deleted=true` di server (payload lama dipertahankan); data yang dihapus kader lain dihapus dari IndexedDB saat pull.
- **Keamanan transport**: `AndroidBridge.httpRequest` hanya menerima `https://`, membatasi header (`apikey`, `authorization`, `content-type`, `accept`, `prefer`, `x-client-info`), menolak header dengan baris baru, mengikuti redirect maksimal 5 kali.
- **Tahun Pendataan**: disimpan di `localStorage` `ehdw_tahun_pendataan` (`auto` atau `YYYY`). Tahun aktif dipakai saat pull: hanya baris yang tahun `created_at`-nya sama (baris tanpa tanggal tetap diambil). Perubahan tahun membuat `prepareState` memakai `since=null` untuk tahun aktif (tanpa full push) lalu kursor dicatat dengan `year`. Pilihan bulan di Beranda/Data/Pemantauan/Detail memakai tahun aktif (`monthOptions()`).

## 6. Cadangan & pemulihan

- **Snapshot** (`EHDWDB.snapshot()`): seluruh store data (`profil` + 7 store sasaran/pemantauan) + `settings` (Tahun Pendataan, Cadangan Otomatis, konfigurasi cloud tanpa status sementara) + metadata `format`, `version`, `exported_at`.
- **Penyimpanan**: tombol **Simpan Cadangan (JSON)** mengunduh `backup-ehdw-sinar-gading.json` dan menyimpan salinan di store `backup`; snapshot otomatis berjalan maksimal sekali per 24 jam saat ada aktivitas, menyimpan 14 terakhir.
- **Pemulihan**: data diganti sesuai file, outbox/sync_meta dikosongkan, `full_push=true` agar hasil restore dikirim ke cloud; pengaturan diterapkan. Bila konfigurasi cloud di cadangan berbeda dari perangkat, muncul konfirmasi kedua **"Ganti koneksi cloud?"** dengan penyedia & alamat tujuan; Batal membatalkan seluruh pemulihan.
- **Kompatibilitas**: file cadangan lama tanpa `settings` tetap dapat dipulihkan (hanya data).

## 7. Ekspor, impor, berbagi berkas

- **Data Sasaran**: lembar Excel per kategori (Keluarga, Anak, Remaja, Catin, Ibu) dengan format teks/angka/tanggal dan warna status; PDF berisi tabel per bulan, rekap kondisi, dan blok tanda tangan.
- **Hasil Pemantauan**: nama, NIK, No. KK, status, jawaban indikator per sasaran & bulan; juga tersedia dalam PDF.
- **Pilihan laporan**: jenis laporan, kategori (Semua Kategori atau satu kategori yang punya data), bulan (dari data yang tersedia pada laporan tersebut, bukan dari Tahun Pendataan), checkbox Semua Bulan.
- **Berbagi**: `stageExport` menyimpan `Blob` sementara lalu menampilkan tombol **Bagikan** (`AndroidBridge.shareFile` → `FileProvider` + `Intent.ACTION_SEND` chooser) dan **Simpan** (`AndroidBridge.saveFile` → MediaStore Download + notifikasi "Ekspor Berhasil"). Di peramban memakai `navigator.share`/unduh biasa.
- **Impor Data Sasaran**: membaca `.xlsx` hasil ekspor/template, memvalidasi berdasarkan field & wilayah profil, lalu menambahkan/menjodohkan data dengan laporan ringkas.

## 8. Pengingat bulanan (native)

```mermaid
flowchart LR
  JS["Pengaturan Umum → Pengingat Aktif<br/>wireReminderControls()"] -->|"AndroidBridge.setReminder(true)"| SCH["ReminderScheduler<br/>AlarmManager setAndAllowWhileIdle"]
  JS -->|"syncReminderIncompleteToNative()"| ST["SharedPreferences kpm_reminder<br/>state_month, state_incomplete"]
  SCH -->|"H-5 sebelum ganti bulan 08.00"| RCV["ReminderReceiver"]
  RCV -->|"enabled && (belum selesai / bulan belum diketahui)"| NOTIF["Notifikasi panel: Pengingat Pendataan & Pemantauan"]
  RCV --> SCH
```

- Tanggal pengingat = tanggal 1 bulan berikutnya dikurangi 5 hari, pukul 08.00 waktu perangkat (contoh: Januari → 27 Januari; Maret → 24/23 Februari).
- Status "belum selesai" dihitung dari `monthCoverage` bulan berjalan: `coverage.total === 0 || coverage.done < coverage.total`. Dikirim setiap aplikasi dibuka (bila pengingat aktif). Bila aplikasi belum dibuka pada bulan berjalan, `ReminderReceiver` menganggap belum diketahui → tetap mengingatkan.
- Kanal notifikasi `kpm_reminder_channel` (IMPORTANCE_HIGH, suara), notifikasi `autoCancel` dan membuka aplikasi saat diketuk.
- Alarm dijadwalkan ulang saat `BOOT_COMPLETED`, `MY_PACKAGE_REPLACED`, perubahan waktu/zona waktu. Izin `POST_NOTIFICATIONS` diminta saat aplikasi dibuka dan saat pengingat diaktifkan; izin `RECEIVE_BOOT_COMPLETED` untuk penjadwalan ulang.
- Memilih Nonaktif memanggil `ReminderScheduler.cancel` dan alarm dibatalkan.

## 9. Sistem UI & pengalaman pengguna

- **Tema**: hijau desa (`--green`), permukaan gelap/terang mengikuti `prefers-color-scheme`, token di akhir `style.css`: `--font-micro/caption/title/display`, `--radius-card*`, `--nav-height: 68px`, `--muted`, `--line`, `--surface-sunken`.
- **Beranda**: sapaan + pil cadangan lokal (netral bila belum ada, kuning bila > 2 hari) → pencarian global → kartu rekap (angka, grafik, pemilih bulan) → grid menu 2×2 → kartu cloud (hanya bila cloud diatur).
- **Header Beranda**: kapsul tahun (tanpa teks "TAHUN", tanpa versi), judul "Beranda" di tengah via grid `1fr auto 1fr`, ikon pengaturan di kanan; versi ada di kartu Tentang Aplikasi.
- **Pengaturan Umum**: 7 kartu akordeon (Profil KPM, Wilayah sasaran, Tahun Pendataan, Pengingat Bulanan, Cadangan & Pemulihan Data, Koneksi Cloud Opsional, Tentang Aplikasi) + kartu Keluar Aplikasi; semua kartu beraksen garis atas hijau (kecuali keluar); membuka satu kartu menutup kartu lain; pesan validasi otomatis membuka kartu terkait; paragraf rata kanan-kiri.
- **Komponen**: dropdown kustom tanpa chevron/centang (pilihan aktif hijau lembut, fokus hijau); toast di atas layar dengan ikon status; dialog konfirmasi dengan ikon & tombol sejajar; pesan validasi berupa kotak merah lembut berikon "!"; pemilih bulan di judul bagian diberi lebar cukup agar "Des 2026" tidak terpotong.
- **Layar sambutan**: logo KPM, "Selamat Datang", tagline singkat, kapsul kampung hanya bila profil sudah diisi, tombol Mulai + Impor Cadangan, catatan offline yang kontras.

## 10. Keamanan & batasan

- Anon/publishable key memang dirancang publik; keamanan data bertumpu pada RLS tabel mentah (tanpa policy) + RPC `security definer` dengan `set search_path = public`. Peringatan Security Advisor Supabase (RLS tanpa policy, security definer untuk anon) disengaja.
- Tidak ada `service_role key`/password database di aplikasi atau repo. URL dan key cloud diisi pengguna dan tersimpan di perangkat; file cadangan JSON memuatnya dalam teks biasa.
- Sinkronisasi bersifat *client-side filter*: data tahun lain tetap dikirim server ke aplikasi lalu disaring sebelum disimpan (skema SQL tidak berubah).
- Jam perangkat yang tidak sinkron memengaruhi urutan LWW.
- Sinkron saat aplikasi tertutup total (WorkManager/background) belum diimplementasikan; sinkron berjalan saat aplikasi aktif atau dibuka.
- Pengingat memakai alarm inexact (`setAndAllowWhileIdle`) sehingga dapat sedikit tergeser oleh optimasi baterai (khususnya MIUI/Xiaomi).
- REST kustom belum diuji terhadap server nyata; Apps Script tetap dipertahankan untuk kompatibilitas.

## 11. Pengujian

| Lapisan | Alat | Cakupan |
|---|---|---|
| Logika Tahun Pendataan | `tests/cloud/tahun-pendataan.mjs` (Node VM) | 9 pemeriksaan: bawaan otomatis, filter tahun, manual/auto, nilai tidak valid, kursor tahun beda/sama, sinkron pertama |
| End-to-end cloud + UI | `tests/cloud/e2e.mjs` (Chrome headless + IndexedDB asli + mock server) | 59 pemeriksaan: store & outbox, sinkron Supabase/GAS/REST, LWW, tombstone, kursor, retry, UI Pengaturan/Beranda, pengaturan dalam cadangan JSON, konfirmasi ganti cloud, ekspor Excel/PDF (tanda tangan berkas) & berbagi/simpan via AndroidBridge |
| Integrasi Supabase asli | `tests/cloud/supabase-live.mjs` + uji 2 kader HP | Lihat `tests/cloud/LAPORAN.md` |
| HP fisik (Xiaomi, Android 13) | `tests/android/cdp.mjs`, laporan | Validasi UI, dropdown, toast, modal, validasi, Tahun Pendataan, cadangan, ekspor, pengingat (alarm, SharedPreferences, notifikasi panel) |

## 12. Riwayat pengembangan (ringkas)

- **Tahap awal**: aplikasi offline WebView untuk pendataan sasaran, pemantauan, rekap, ekspor Excel/PDF, impor Excel, cadangan lokal, layar sambutan & profil kader.
- **Tahap hybrid (31/12/2026)**: `db.js` v3 (outbox, sync_meta), `cloud-sync.js` multi-penyedia, `supabase/schema.sql` + view + audit, UI Koneksi Cloud, jembatan `httpRequest`, dokumentasi & laporan pengujian; perbaikan `sync_push` (jsonb existing & default payload).
- **Penyempurnaan UI kader**: ukuran target sentuh, bottom nav 68px, kartu rekap kosong, kartu cloud ringkas tersembunyi bila tidak dikonfigurasi, pengaturan cloud opsional.
- **Pemusatan cadangan & "Pengaturan Umum"**: judul Pengaturan Umum, semua cadangan (JSON, impor, otomatis, riwayat) pindah ke Pengaturan Umum, akordeon kartu lipat, penghapusan kartu pengingat cadangan di Beranda.
- **Perbaikan lanjutan**: aksen hijau seragam, tombol simpan di dalam kartu (tidak sticky) agar "Tambah dusun" bisa diketuk, radio & catatan cloud terbaca di mode gelap.
- **SQL Supabase di aplikasi**: tombol "Lihat SQL Supabase" + modal salin SQL; aset `supabase-schema.js` dihasilkan otomatis.
- **Beranda & header**: tombol dalam kartu kosong dihapus, status cadangan netral, kapsul "2026" + versi di header lalu versi dihapus dari header dan dipindah ke "Tentang Aplikasi".
- **Tahun Pendataan**: kartu pengaturan, filter pull cloud, kursor per tahun, dropdown bulan mengikuti tahun aktif, daftar tahun bergeser otomatis.
- **Komponen kustom**: 4 `<select>` diganti dropdown kustom, dropdown tanpa centang & chevron, toast berikon di atas, modal ikonik, pesan validasi berkotak.
- **Perapian teks Pengaturan Umum** rata kanan-kiri, perapian layar sambutan.
- **Cadangan JSON + pengaturan** (termasuk cloud) dan konfirmasi ganti koneksi cloud saat restore.
- **Verifikasi ekspor & berbagi** ditambahkan ke e2e (59/59).
- **Pengingat Bulanan**: native `ReminderScheduler`/`ReminderReceiver` + kartu pengaturan; diuji di HP (alarm 27-01-2027 08:00, prefs, notifikasi panel).

## 12b. Dashboard Pantau Admin (aplikasi desktop)

- **Tujuan**: admin desa memantau seluruh data kader yang tersinkron ke Supabase desanya; aplikasi desktop Windows **portable** (Electron) di folder `dashboard-admin/`, terpisah dari aplikasi kader Android.
- **Integrasi manual, tiga penyedia**: admin memilih **Supabase** (Project URL + anon/publishable key, membaca view `v_*`), **Google Sheets** (URL Web App Apps Script + Kode Desa/Token + PIN opsional, memanggil aksi read-only `dashboard`/`ping`), atau **REST Kustom** (`POST /sync/ping` + `POST /dashboard/data`). Konfigurasi disimpan di `localStorage` profil Electron (`ehdwdash_config`, kompatibel dengan format lama `{url,key}`). Tidak ada kredensial di dalam aplikasi; tanpa login; setiap desa memakai penyedianya masing-masing.
- **Akses data**: `v_sasaran_pantau` dan `v_audit_log` ditambahkan di `supabase/schema.sql` (view biasa, `grant select` ke anon/authenticated; tabel mentah & `audit_log` tetap tertutup, payload audit tidak diekspos). Dashboard memuat data dengan paginasi `Range` (1000/halaman) via `preload`/IPC `http-request` di Electron (hanya `https://`) atau `fetch` di peramban.
- **Fitur**: Ikhtisar (KPI total sasaran, layanan terisi, kelengkapan = sasaran dengan minimal satu jawaban pemantauan/status pada periode, kader aktif; grafik tren & sebaran dusun; ringkasan kategori & kader), filter global tahun (termasuk Semua Tahun)/bulan/kategori/dusun/RT/posyandu/kader, Data Sasaran + detail per kategori & riwayat pemantauan/status, Pemantauan (kelengkapan, sasaran belum terpantau, rekap indikator dengan nama dari `indicators.js`), Kader & Audit (kontribusi kader + audit log dengan filter), Ekspor Excel & PDF memakai mesin yang sama dengan aplikasi kader (`export-data.js`, `pdf.js`, `xlsx.js`: lembar per kategori, kop laporan, rekap kondisi, blok tanda tangan; nama penanda tangan ADMIN DESA; isian lengkap diambil dari view `v_keluarga`..`v_ibu` untuk Supabase) lewat dialog Simpan Electron, Koneksi Data (uji/simpan/putuskan).
- **Build**: `electron` + `electron-builder` target portable x64; `signAndEditExecutable: false` untuk menghindari kebutuhan symlink winCodeSign di Windows tanpa Developer Mode; hasil `dashboard-admin/dist/TUGAS-KPM-Dashboard-Admin-1.0.0-portable.exe` (±74 MB).
- **Apps Script**: `docs/google-apps-script/Code.gs` (dan salinan tertanam di `app.js` `APPS_SCRIPT_CODE`) ditambah aksi `dashboard` (sebelum verifikasi/registrasi kader, cukup token Kode Desa) yang membentuk array setara view Supabase; `ping` mengembalikan `dashboard: true`; audit berasal dari ringkasan `Log_Sinkron`.
- **SQL di panduan integrasi**: Koneksi Data → Supabase menyediakan tombol **Lihat SQL Dashboard (schema.sql)** (modal + Salin SQL) berisi salinan lengkap `supabase/schema.sql` dari `src/dashboard-schema.js` (dihasilkan `tools/build-dashboard-schema.mjs`), sehingga admin tidak perlu mencari berkas; `supabase/tambahan-dashboard-admin.sql` disediakan untuk project yang sudah memakai schema lama.
- **Pengujian**: `tests/admin/e2e.mjs` — 21 pemeriksaan di Chrome headless dengan server tiruan Supabase/GAS/REST dan jembatan desktop tiruan; termasuk perpindahan penyedia serta verifikasi berkas Excel (`PK`) dan PDF (`%PDF`). Aplikasi portable juga dijalankan langsung dan diverifikasi memuat UI Electron.

## 13. Keterbatasan & rencana lanjutan

- Sinkronisasi latar belakang saat aplikasi tertutup total (WorkManager) belum ada.
- REST kustom masih kerangka; belum diuji dengan server nyata.
- Dashboard web terpisah belum dibuat (view SQL sudah disiapkan).
- Pengingat bulanan hanya satu jadwal (H-5 pukul 08.00) dan hanya Android.
- Laporan PDF/Excel mengikuti data lokal yang ada di perangkat; data tahun lain perlu diambil dengan mengubah Tahun Pendataan.
