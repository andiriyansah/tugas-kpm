# Sinkronisasi Cloud TUGAS KPM

Dokumen ini menjelaskan cara menghubungkan aplikasi TUGAS KPM ke penyimpanan
cloud satu kampung untuk **konsolidasi data kader oleh admin desa**. Aplikasi
tetap **offline-first**: seluruh pekerjaan kader disimpan di IndexedDB HP, lalu
perubahan dikirim ke cloud di latar belakang.

> **Fitur tambahan (opsional) — bukan pengganti eHDW.** TUGAS KPM adalah alat
> bantu lapangan offline untuk kader KPM (pendataan & pemantauan program P3S);
> hasilnya dilaporkan ke admin desa untuk diinput ke aplikasi resmi **eHDW**
> (e-Human Development Worker, Kemendes PDT). Aplikasi ini tidak terintegrasi
> langsung ke eHDW. Koneksi cloud tidak wajib: tanpa diatur, aplikasi tetap
> bekerja normal, kartu status cloud tidak muncul di Beranda, dan tidak ada
> data yang meninggalkan HP. Cloud berguna bila admin desa ingin menangkap
> seluruh data dari beberapa kader di wilayah desanya dalam satu database
> kampung (satu project Supabase = satu desa) sebelum diinput ke eHDW.

## 1. Prinsip

- **Satu penyedia aktif** pada satu waktu: Supabase (utama), Google Sheets
  (Apps Script, kompatibel dengan versi lama), atau REST kustom (eksperimental).
- **Satu project = satu kampung/desa**, dipakai bersama 2–20 kader.
- **Identitas kader** diambil dari profil aktif di HP (`kader_id` + `nama_kpm`).
  Belum ada login sungguhan; siapa pun yang memegang URL + anon key dapat
  mengakses data kampung. Jangan memakai `service_role key` di aplikasi.
- **Tanpa login asli**, semua kader di kampung yang sama boleh menambah,
  mengubah, dan menghapus data kader lain. Setiap record menyimpan
  `created_by_*`, `updated_by_*`, dan riwayat perubahan ada di `audit_log`.
- **Konflik**: data dengan `updated_at` terbaru yang dipakai
  (*last-write-wins*). Jam perangkat yang tidak sinkron dapat memengaruhi urutan.
- **Hapus**: memakai tombstone (`deleted = true` di server, `status_data = "hapus"`
  di Google Sheets) agar data yang dihapus tidak muncul kembali saat ditarik
  kader lain.

## 2. Memasang Supabase (disarankan)

1. Buat project gratis di <https://supabase.com/dashboard>.
2. Buka **SQL Editor → New query**. Di aplikasi buka **Pengaturan Umum →
   Koneksi Cloud (Opsional) → Supabase**, ketuk **Lihat SQL Supabase
   (schema.sql)**, tekan **Salin SQL**, lalu tempel ke SQL Editor dan klik
   **Run**. Skrip aman dijalankan ulang. (Bagi pengembang, berkas aslinya ada
   di `supabase/schema.sql`; salinan di aplikasi dihasilkan dengan
   `node tools/build-supabase-schema.mjs`.)
3. Buka **Project Settings → API**, salin:
   - **Project URL** (contoh `https://abcd1234.supabase.co`)
   - **anon public key**
4. Di aplikasi: **Pengaturan Umum → Koneksi Cloud (Opsional)**, pilih
   **Supabase**, tempel kedua nilai tersebut, klik **Cek Koneksi**. Setelah
   berhasil, klik **Sinkronkan Sekarang** atau biarkan sinkron otomatis bekerja.
5. Di HP kader lain: pasang aplikasi, buat profil kader, lalu masukkan URL dan
   anon key yang sama. Sinkron pertama akan menarik seluruh data kampung.

Jangan menempelkan `service_role key` atau password database ke aplikasi.

### Cadangan JSON dan pengaturan

- Cadangan JSON (tombol **Simpan Cadangan (JSON)** maupun snapshot otomatis)
  berisi data (`profil`, sasaran, pemantauan, status sasaran) **dan**
  `settings`: Tahun Pendataan, pilihan Cadangan Otomatis, serta konfigurasi
  koneksi cloud (penyedia, URL, anon key Supabase / token & PIN Apps Script /
  token REST, kode desa, kebijakan konflik, sinkron otomatis).
- Kunci/token ikut tersimpan sebagai teks biasa di file JSON — simpan file
  cadangan di tempat yang aman.
- Saat memulihkan di perangkat yang koneksi cloud-nya berbeda, aplikasi
  meminta konfirmasi tambahan **"Ganti koneksi cloud?"** sebelum mengganti
  koneksi dan mengirim data hasil pemulihan ke penyedia di cadangan.

### Tahun Pendataan (membatasi pengambilan data cloud)

- Di header Beranda kiri tampil kapsul **TAHUN 2026** (Tahun Pendataan aktif)
  dan **Versi 1.0** (versi aplikasi dari Android).
- Bawaannya **Otomatis**: selalu mengikuti tahun nyata berjalan di perangkat,
  sehingga saat tahun baru tiba (mis. 2026 → 2027) batasnya ikut berganti tanpa
  diatur ulang.
- Di **Pengaturan Umum → Tahun Pendataan** admin dapat memilih tahun tertentu
  (mis. tetap 2026). Selama aktif 2026, data cloud yang `created_at`-nya tahun
  2025 atau 2027 **tidak diambil** ke perangkat; data tersebut tetap tersimpan
  aman di cloud. Baris lama tanpa tanggal tetap diambil agar tidak hilang.
- Membatasi hanya berlaku untuk **pull** (pengambilan). Perubahan lokal tetap
  dikirim (push), dan data yang sudah ada di perangkat tidak dihapus saat tahun
  diubah.
- Saat tahun pendataan berganti, kursor tarik dibuat per tahun: sinkron
  berikutnya menarik ulang seluruh data tahun aktif (tanpa memaksa full push),
  lalu kembali bertahap per detik. Logika diuji di
  `tests/cloud/tahun-pendataan.mjs`.

### Isi database

Tabel mentah menyimpan satu baris per record dengan `payload jsonb`:

| Tabel | `key` | Isi `payload` |
|---|---|---|
| `keluarga` | `nik_kk` | Record keluarga apa adanya |
| `anak`, `remaja`, `catin`, `ibu` | `nik` | Record sasaran apa adanya |
| `pemantauan` | `kategori\|nik_sasaran\|indikator_id\|bulan` | Satu baris jawaban indikator |
| `status_sasaran` | `id` | Kondisi sasaran per bulan/triwulan |

Kolom administratif di setiap tabel: `kode_desa`, `updated_at`,
`server_updated_at` (diisi trigger), `deleted`, `updated_by_id`,
`updated_by_name`, `created_by_id`, `created_by_name`, `created_at`.
Tabel `audit_log` mencatat `insert`/`update`/`delete` (hanya bertambah).

Aplikasi hanya mengakses lewat tiga fungsi RPC (`security definer`), sehingga
tabel mentah tidak perlu dibuka ke publik:

- `sync_ping()` — cek koneksi.
- `sync_push(p_kader_id, p_kader_name, p_rows)` — kirim perubahan; baris yang
  lebih lama dari versi server ditolak dan versi server dikembalikan.
- `sync_pull(p_since)` — ambil baris dengan `server_updated_at > p_since`.

### View untuk dashboard pantau (nanti)

`supabase/schema.sql` juga membuat view berkolom biasa yang bisa dibaca anon
key (hanya-baca): `v_keluarga`, `v_anak`, `v_remaja`, `v_catin`, `v_ibu`,
`v_pemantauan`, `v_status_sasaran`, dan `v_sasaran`. Aplikasi dashboard nanti
cukup membaca view tersebut lewat REST Supabase, tanpa perlu mengerti jsonb.
Contoh: `GET https://<project>.supabase.co/rest/v1/v_anak?select=*`.

## 3. Google Sheets (provider lama)

1. Buat spreadsheet kosong → **Extensions → Apps Script** → tempel kode dari
   tombol **Lihat Skrip Apps Script** di Pengaturan.
2. Ubah `KODE_DESA` di skrip, lalu **Deploy → New deployment → Web app**
   (Execute as: Me, Who has access: Anyone).
3. Salin URL Web App ke Pengaturan, isi Kode Desa dan PIN (opsional), lalu
   **Cek Koneksi**.
4. Untuk banyak kader, pilih kebijakan konflik **Data terbaru menimpa**. Mode
   *Pertahankan penginput pertama* akan menolak perubahan dari kader lain.

Provider ini selalu menarik seluruh data (belum inkremental) dan lebih lambat
dari Supabase. Gunakan bila kampung sudah terlanjur memakai Google Sheets.

## 4. REST kustom (eksperimental, belum diuji dengan server nyata)

Isi URL dasar server HTTPS, mode autentikasi (`Authorization: Bearer <token>`,
header `apikey`, atau tanpa token), dan token. Server harus menyediakan tiga
endpoint JSON:

### `POST /sync/ping`

Request: `{ "kader_id": "...", "kader_name": "...", "kode_desa": "..." }`

Response: `{ "ok": true, "message": "..." }`

### `POST /sync/push`

Request:

```json
{
  "kader_id": "KDR-01",
  "kader_name": "Nama Kader",
  "kode_desa": "KAMPUNG",
  "rows": [
    {
      "store": "keluarga",
      "key": "5201010101010001",
      "payload": { "nik_kk": "5201010101010001", "nama_kk": "..." },
      "deleted": false,
      "updated_at": "2026-12-30T16:05:03.000Z",
      "created_by_id": "KDR-01",
      "created_by_name": "Nama Kader",
      "updated_by_id": "KDR-01",
      "updated_by_name": "Nama Kader",
      "created_at": "2026-12-30T16:05:03.000Z"
    }
  ]
}
```

Server harus menerapkan aturan yang sama dengan `sync_push` Supabase:
`updated_at` lebih baru menang; bila kalah, kembalikan baris server dengan
`action: "skipped"`.

Response:

```json
{
  "ok": true,
  "server_time": "2026-12-30T16:05:04.000Z",
  "results": [
    { "store": "keluarga", "key": "5201010101010001", "action": "insert" },
    {
      "store": "keluarga",
      "key": "5201010101010002",
      "action": "skipped",
      "row": {
        "store": "keluarga",
        "key": "5201010101010002",
        "payload": {},
        "deleted": false,
        "updated_at": "2026-12-30T16:06:00.000Z",
        "updated_by_name": "Kader Lain"
      }
    }
  ]
}
```

`action` yang dikenali: `insert`, `update`, `delete`, `skipped`. Baris `row`
wajib ada untuk `skipped`. `store` yang dipakai: `keluarga`, `anak`, `remaja`,
`catin`, `ibu`, `pemantauan`, `status_sasaran`.

### `POST /sync/pull`

Request: `{ "since": "ISO-8601 atau null", "kader_id": "...", "kader_name": "...", "kode_desa": "..." }`

Response:

```json
{
  "ok": true,
  "server_time": "2026-12-30T16:07:00.000Z",
  "rows": [
    {
      "store": "anak",
      "key": "5201010101010002",
      "payload": { "nik": "5201010101010002", "no_kk": "5201010101010001" },
      "deleted": false,
      "updated_at": "2026-12-30T16:05:03.000Z",
      "created_by_id": "KDR-01",
      "created_by_name": "Nama Kader",
      "updated_by_id": "KDR-02",
      "updated_by_name": "Kader Lain",
      "created_at": "2026-12-30T16:05:03.000Z"
    }
  ]
}
```

`since = null` berarti ambil semua data. `server_time` dipakai sebagai kursor
`since` berikutnya; server harus mengembalikan baris dengan perubahan setelah
`since` (atau yang belum pernah terlihat).

### Dashboard Pantau Admin (baca-saja)

Dashboard desktop admin (`dashboard-admin/`) mendukung ketiga penyedia:

- **Supabase**: membaca view `v_sasaran_pantau`, `v_pemantauan`, `v_status_sasaran`, `v_audit_log` via PostgREST (anon/publishable key, `Range` 1000 baris/halaman).
- **Google Sheets (Apps Script)**: `POST` body `{ "action": "dashboard", "auth": { "token": "<Kode Desa>", "pin": "...", "kader_id": "ADMIN-DASHBOARD", "nama_kpm": "Dashboard Admin" } }`. Respons: `{ ok: true, dashboard: true, sasaran: [...], pemantauan: [...], status_sasaran: [...], audit_log: [...] }`. Aksi `dashboard` tidak mendaftarkan kader baru; `ping` juga mengembalikan `dashboard: true` pada skrip terbaru. `audit_log` Google Sheets berasal dari ringkasan tab `Log_Sinkron` (`action`: `push`/`pull`/`ping`).
- **REST kustom**: di samping endpoint sinkron yang ada, server harus menyediakan:
  ```http
  POST {base}/dashboard/data
  Authorization: Bearer <token>   (atau header apikey, sesuai mode)
  Content-Type: application/json

  {}
  ```
  Respons sukses:
  ```json
  { "ok": true, "sasaran": [], "pemantauan": [], "status_sasaran": [], "audit_log": [] }
  ```
  Bentuk baris mengikuti kolom view Supabase di atas (`v_sasaran_pantau`, `v_pemantauan`, `v_status_sasaran`, `v_audit_log`). Jika `ok: false`, sertakan `error`/`message`.

## 5. Cara kerja sinkronisasi otomatis

- Setiap `put`/`remove` pada store data sasaran (kecuali hasil pull/restore)
  dicatat ke store IndexedDB `outbox`.
- Pemicu: 2 detik setelah perubahan lokal (debounce), saat aplikasi dibuka,
  saat kembali ke depan, saat koneksi online kembali, dan tiap 60 detik selama
  aplikasi terbuka.
- Bila gagal, percobaan ulang bertahap: 5 detik → 30 detik → 2 menit → 5 menit.
- Urutan satu siklus: kirim outbox → tarik perubahan sejak kursor → terapkan
  ke IndexedDB tanpa menambah outbox → simpan kursor baru.
- Sinkron pertama atau setelah ganti penyedia: seluruh data lokal dikirim
  (*full push*) lalu data cloud ditarik, sehingga data lama di HP ikut masuk.
- Indikator di Beranda: **Tersinkron**, **Menyinkronkan…**, **N perubahan
  menunggu**, **Offline**, atau **Sinkron gagal**.
- Menutup paksa aplikasi menghentikan sinkron otomatis. Sinkron latar belakang
  saat aplikasi tertutup total memerlukan komponen native (WorkManager) dan
  belum termasuk pada tahap ini.
- Backup JSON (`Cadangan`) tidak memuat `outbox` dan `sync_meta`; setelah
  restore, aplikasi mengirim ulang seluruh data hasil restore ke cloud aktif.

## 6. Batasan dan catatan keamanan

- Tanpa login: anon key + URL adalah kunci akses. RLS aktif tanpa policy untuk
  tabel mentah; hanya fungsi RPC dan view yang dapat diakses anon. Siapa pun
  yang memiliki anon key dapat memanggil `sync_push`/`sync_pull`.
- Last-write-wins memakai jam perangkat. Pastikan tanggal/jam HP kader benar.
- View `v_*` menampilkan data aktif dan terhapus (`deleted`); dashboard nanti
  perlu memfilter `deleted = false`.
- REST kustom belum diuji terhadap server nyata. Kontrak di atas dapat
  berubah bila diperlukan.
- Provider Google Sheets belum inkremental dan bergantung pada Apps Script.
