# Panduan Pengguna TUGAS KPM

Panduan ini untuk **kader KPM** dan **admin desa** yang memakai aplikasi TUGAS KPM di HP Android. Aplikasi dapat dipakai **tanpa internet**; koneksi cloud bersifat opsional.

> **Posisi aplikasi:** TUGAS KPM adalah **alat bantu kerja lapangan** untuk pendataan & pemantauan program **P3S (Percepatan Pencegahan dan Penurunan Stunting)** oleh kader KPM, terutama di wilayah tanpa sinyal. Ini **bukan aplikasi resmi Kemendes PDT dan bukan pengganti eHDW**. Alurnya: kader mendata/memantau di lapangan dengan aplikasi ini → hasil diekspor (Excel/PDF) atau dibagikan ke **admin desa** → admin desa menginputkannya ke **aplikasi resmi eHDW (e-Human Development Worker)**. Koneksi cloud hanya fitur tambahan agar admin desa dapat menangkap seluruh data kader di wilayahnya sebelum diinput ke eHDW.

## 1. Memulai aplikasi pertama kali

1. Buka aplikasi **TUGAS KPM**. Akan tampil layar sambutan berisi logo KPM dan tombol **Mulai**.
   - Bila sebelumnya sudah punya **file cadangan JSON**, ketuk **Impor Cadangan** dan pilih filenya. Bila cadangan berisi koneksi cloud yang berbeda dari HP ini, akan muncul konfirmasi **"Ganti koneksi cloud?"** — pilih **Ganti & Pulihkan** untuk memakai koneksi dari cadangan atau **Batal** untuk membatalkan.
2. Ketuk **Mulai**.
3. Bila belum ada profil, isi formulir **Profil KPM**: Nama KPM, ID Kader (mis. `KDR-01`), Nama Kampung, Nama Posyandu, Nama PAUD, lalu simpan.
4. Bila profil sudah ada, akan muncul **Pilih Profil KPM** → ketuk **Lanjutkan** untuk masuk ke Beranda.

> Izin **Notifikasi** diminta saat aplikasi dibuka (Android 13+). Izinkan agar notifikasi ekspor, pemulihan cadangan, dan pengingat bulanan bisa tampil di panel notifikasi HP.

## 2. Mengenal Beranda

Dari atas ke bawah:
- **Kartu sapaan** hijau: nama kampung, "Halo, nama kader", dan status **Cadangan lokal** (tanggal cadangan terakhir, atau "Belum ada cadangan").
- **Pencarian global**: ketuk untuk mencari nama, NIK, atau Nomor KK di seluruh kategori.
- **Rekap data sasaran**: pemilih bulan, angka ringkas (Total sasaran, Layanan, Layanan per bulan), grafik (mode Batang/Garis), dan rincian per kategori. Bila belum ada data bulan itu, muncul ajakan menambah data.
- **Menu aksi**: Tambah Data, Pemantauan, Data Sasaran, Ekspor & Impor.
- **Kartu Sinkronisasi Cloud**: hanya tampil bila cloud sudah diatur.
- **Navigasi bawah**: Beranda, Tambah, Pantau, Data, Ekspor.
- Di kiri atas header Beranda ada kapsul **tahun** (Tahun Pendataan aktif).

## 3. Mengisi data sasaran

1. Dari Beranda ketuk **Tambah Data** (atau tab **Tambah**).
2. Pilih kategori: **Keluarga Sasaran**, **Anak 0–59 Bulan**, **Remaja Putri**, **Calon Pengantin**, atau **Ibu Hamil & Nifas**.
3. Isi formulir. Kolom bertanda **\*** wajib. Nomor KK/NIK harus sesuai aturan; kesalahan isian ditampilkan sebagai kotak merah di bawah kolom.
4. Ketuk **Simpan**. Data langsung tersimpan di HP dan (bila cloud aktif) dikirim otomatis di latar belakang.
5. Data yang sudah ada dapat dilihat di **Data Sasaran**, diubah lewat **Edit**, atau dihapus di halaman **Detail** (dengan konfirmasi). Perpindahan status **Remaja Putri → Calon Pengantin** mengikuti alur formulir yang tersedia.

## 4. Mengisi pemantauan

1. Ketuk **Pemantauan** di Beranda (atau tab **Pantau**).
2. Pilih kategori sasaran, lalu pilih nama sasaran dari daftar (status kelengkapan tampil di daftar).
3. Pilih bulan pemantauan dan kondisi sasaran (bila diminta), lalu isi indikator layanan yang tampil (Ya/Tidak).
4. Untuk ibu hamil/nifas, pemantauan pasca salin dapat diisi tanggal dan hasilnya.
5. Ketuk **Simpan Pemantauan**. Rekap kelengkapan di Beranda akan diperbarui.

## 5. Melihat rekap & laporan

- **Beranda → Rekap data sasaran**: pilih bulan lewat pemilih bulan di kanan judul. Pilihan bulan mengikuti **Tahun Pendataan** yang aktif.
- **Data Sasaran**: ringkasan jumlah per kategori; ketuk kategori untuk melihat daftar dan detail sasaran (termasuk siapa yang terakhir mengubah).
- **Ekspor & Impor** (hasil ekspor dipakai **admin desa** untuk diinput ke aplikasi eHDW):
  - Pilih **Data Sasaran** atau **Hasil Pemantauan**.
  - Pilih kategori (Semua Kategori atau satu kategori) dan bulan (centang **Semua Bulan** bila perlu).
  - Ketuk **Buat Excel** atau **Buat PDF**. Setelah muncul **"Laporan Siap"**, pilih **Bagikan** (kirim ke WhatsApp/email/aplikasi lain) atau **Simpan** (masuk folder **Download** HP dan muncul notifikasi "Ekspor Berhasil").
- **Impor Data Sasaran**: pilih file Excel `.xlsx` hasil ekspor/template; data yang sudah ada tidak ditimpa tanpa persetujuan.

## 6. Cadangan & pemulihan data

Buka **Pengaturan Umum → Cadangan & Pemulihan Data**:
- **Simpan Cadangan (JSON)**: membuat file cadangan berisi seluruh data **dan pengaturan** (termasuk koneksi cloud), lalu mengunduhnya. Simpan file di tempat aman.
- **Pilih File Cadangan**: memulihkan data dari file JSON. Data saat ini akan diganti; bila koneksi cloud di cadangan berbeda, muncul konfirmasi tambahan.
- **Cadangan Otomatis Aktif/Nonaktif**: bila aktif, aplikasi menyimpan cadangan otomatis setiap 24 jam saat ada aktivitas (maksimal 14 cadangan terakhir).
- **Riwayat Cadangan Otomatis**: pilih **Pulihkan** atau **Hapus** pada cadangan yang diinginkan.

> File cadangan JSON memuat data pribadi dan kunci/token koneksi cloud dalam teks biasa. Jangan bagikan file cadangan ke orang yang tidak berwenang.

## 7. Tahun Pendataan

Buka **Pengaturan Umum → Tahun Pendataan**:
- **Otomatis — ikuti tahun berjalan (2026)**: bawaan. Saat tahun baru, pengaturan berganti sendiri dan kapsul tahun di header ikut berubah.
- **Tahun tertentu** (daftar tahun bergeser otomatis tiap tahun): kunci ke tahun yang dipilih.
- Fungsi: saat menarik data dari cloud, hanya data dengan **tahun pendataan** yang dipilih yang diambil ke HP. Data tahun lain tetap aman di cloud dan tidak dihapus. Pilihan bulan di Beranda/Data/Pemantauan/Detail juga mengikuti tahun aktif.

## 8. Pengingat Bulanan

Buka **Pengaturan Umum → Pengingat Bulanan**:
- Pilih **Pengingat Aktif** atau **Pengingat Nonaktif** (bawaan nonaktif). Keterangan di bawahnya menampilkan tanggal pengingat berikutnya.
- Saat aktif, aplikasi menjadwalkan notifikasi di **panel notifikasi HP** pada **5 hari sebelum ganti bulan pukul 08.00**. Notifikasi hanya tampil bila pendataan atau pemantauan bulan berjalan belum selesai.
- Ketuk notifikasi untuk membuka aplikasi.
- Bila notifikasi tidak muncul di HP Xiaomi/MIUI, izinkan notifikasi untuk TUGAS KPM dan matikan optimasi baterai aplikasi di pengaturan HP.

## 9. Koneksi Cloud (opsional — untuk admin desa)

Tanpa langkah ini aplikasi tetap berfungsi penuh secara offline. Fitur ini dipakai **admin desa untuk menangkap seluruh data kader di wilayah desanya** (konsolidasi data sebelum diinput ke eHDW) dan untuk berbagi data antarkader dalam satu desa:

1. Buat project gratis di <https://supabase.com/dashboard>.
2. Buka **Pengaturan Umum → Koneksi Cloud (Opsional)**, pilih **Supabase (disarankan)**.
3. Ketuk **Lihat SQL Supabase (schema.sql) → Salin SQL**.
4. Di project Supabase, buka **SQL Editor → New query**, tempel SQL, lalu **Run** (aman dijalankan ulang).
5. Di **Project Settings → API**, salin **Project URL** dan **anon public key** ke kolom di aplikasi.
6. Ketuk **Cek Koneksi**, lalu **Sinkronkan Sekarang**. Selanjutnya data dikirim/ditarik otomatis.
7. Di HP kader lain: pasang aplikasi, buat profil kader, masukkan URL dan anon key yang sama — sinkron pertama akan menarik data kampung.

Aturan penting:
- **Satu project Supabase = satu kampung/desa**.
- Jangan pernah memasukkan **`service_role key`** ke aplikasi.
- Semua kader boleh saling mengubah/menghapus data; jejak pembuat & pengubah tercatat.
- Bila koneksi diubah ke penyedia lain, data lokal akan dikirim ulang ke penyedia baru (konfirmasi ditampilkan).

## 10. Tentang Aplikasi

Buka **Pengaturan Umum → Tentang Aplikasi** untuk melihat nama aplikasi, versi (mis. `v1.0`), dan Tahun Pendataan aktif.

## 11. Pertanyaan yang sering muncul

- **Apakah butuh internet?** Tidak untuk pendataan, pemantauan, rekap, ekspor, dan cadangan. Internet hanya dipakai bila cloud diaktifkan.
- **Data saya hilang?** Periksa apakah data berada di bulan/tahun yang dipilih. Bila HP rusak/terhapus, pulihkan dari cadangan JSON terakhir. Bila cloud aktif, tarik ulang dengan Tahun Pendataan yang sesuai.
- **Ekspor tombolnya nonaktif?** Pastikan ada data pada jenis laporan/bulan yang dipilih.
- **Kenapa tombol ekspor PDF/Excel tidak bereaksi?** Pastikan sudah memilih minimal satu bulan dan laporan memiliki data; tunggu sebentar sampai data selesai dimuat.
- **Bagaimana keluar aplikasi?** **Pengaturan Umum → Keluar Aplikasi → Keluar**.
