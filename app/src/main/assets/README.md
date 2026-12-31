# TUGAS KPM - Catat, Pantau, Lapor

Aplikasi pencatatan eHDW untuk kampung yang ditentukan pada profil KPM. Dibuat dengan HTML, CSS, dan JavaScript vanilla; tidak memakai framework, CDN, atau koneksi GitHub. Aplikasi tetap bekerja **offline-first** tanpa backend, dan secara opsional dapat dihubungkan ke satu database cloud kampung (Supabase, Google Sheets, atau REST kustom) untuk menggabungkan data para kader.

## Menjalankan

Buka `index.html` di browser. Aplikasi dimulai dari halaman sambutan; tombol **Mulai** memeriksa profil yang tersimpan dan membuka halaman pilih profil atau pembuatan profil. File backup JSON dapat dipulihkan langsung dari halaman sambutan. Untuk hasil yang lebih konsisten pada perangkat Android/WebView, sajikan folder ini melalui server lokal atau kemas sebagai aset aplikasi Android. Semua tautan dan skrip memakai path relatif.

## Penyimpanan dan backup

Data utama disimpan pada IndexedDB `ehdw_sinar_gading`. Jika IndexedDB tidak tersedia, aplikasi menggunakan localStorage sebagai cadangan. Gunakan halaman **Export/Import** untuk mengunduh backup JSON secara berkala dan memulihkan data.

Browser tidak mengizinkan aplikasi menulis file ke folder Download secara otomatis tanpa tindakan pengguna. Toggle Auto Backup menyimpan snapshot lokal berkala; unduhan file tetap dilakukan melalui tombol Backup Data.

## Sinkronisasi cloud (hybrid offline-online)

Data tetap disimpan lebih dulu di IndexedDB perangkat. Bila **Pengaturan → Koneksi Cloud** diisi, setiap perubahan data sasaran (`keluarga`, `anak`, `remaja`, `catin`, `ibu`, `pemantauan`, `status_sasaran`) dicatat ke antrean `outbox` dan dikirim di latar belakang ke satu penyedia aktif:

- **Supabase** (disarankan, diuji penuh): satu project Supabase = satu kampung/desa untuk 2–20 kader. Jalankan `supabase/schema.sql` di SQL Editor, lalu masukkan *Project URL* dan *anon public key* (jangan pernah `service_role key`). Tabel induk menyimpan `payload jsonb` per record, `audit_log` mencatat siapa mengubah apa, dan view `v_*` berkolom biasa disiapkan untuk dashboard pantau terpisah.
- **Google Sheets / Apps Script** (kompatibel dengan versi sebelumnya): tempel skrip dari tombol *Lihat Skrip Apps Script*, deploy sebagai Web App, lalu isi URL dan Kode Desa.
- **REST kustom** (eksperimental): kontrak endpoint `/sync/ping`, `/sync/push`, `/sync/pull` dijelaskan di `docs/sinkronisasi-cloud.md`.

Perilaku sinkronisasi:

- Satu penyedia aktif pada satu waktu. Mengganti penyedia/URL mengirim ulang seluruh data lokal ke penyedia baru.
- Identitas kader diambil dari profil aktif (`kader_id` + `nama_kpm`); belum ada login asli. Semua kader satu kampung boleh mengubah/menghapus data kader lain, dengan jejak `created_by_*`, `updated_by_*`, dan riwayat di `audit_log`.
- Konflik memakai data dengan `updated_at` terbaru (*last-write-wins*); penghapusan memakai tombstone agar tidak muncul kembali saat ditarik kader lain.
- Pemicu otomatis: 2 detik setelah perubahan lokal, saat aplikasi dibuka/kembali ke depan, saat online kembali, dan tiap 60 detik selama aplikasi terbuka. Gagal → coba lagi 5 dtk → 30 dtk → 2 mnt → 5 mnt. UI tidak menunggu proses jaringan.
- Sinkron pertama / setelah restore cadangan mengirim semua data lokal (*full push*) lalu menarik data cloud. Tarik berikutnya inkremental memakai kursor `server_updated_at`.
- Status sinkron tampil di kartu Beranda dan Pengaturan (Tersinkron, Menyinkronkan, N perubahan menunggu, Offline, Sinkron gagal).
- `outbox`, `sync_meta`, dan `backup` tidak ikut backup JSON; data `profil` tidak disinkronkan.
- Sinkron saat aplikasi ditutup total belum tersedia (memerlukan komponen native WorkManager). Proses terhenti bila aplikasi ditutup paksa.

Penjelasan lengkap, skema database, dan batasan keamanan ada di `docs/sinkronisasi-cloud.md` dan `supabase/schema.sql` pada folder proyek.

## Relasi keluarga dan laporan bulanan

Data anak, remaja, calon pengantin, dan ibu dihubungkan dengan keluarga melalui Nomor KK. Keluarga induk perlu dicatat lebih dulu; aplikasi memeriksa kecocokan sebelum menyimpan anggota. Daftar dusun dan RT dapat diatur terpisah per dusun pada profil; kolom RT hanya menerima angka dan beberapa nomor dipisahkan koma (misalnya 001, 002), sedangkan karakter lain otomatis dibuang saat diketik. Setiap formulir sasaran menyediakan pilihan dusun/RT dari daftar tersebut. Nomor HP keluarga bersifat opsional dan menerima format bebas. Profil dan halaman masuk hanya menampilkan nama kampung sebagai identitas lokasi KPM. Detail keluarga menampilkan anggota yang terhubung, dan detail anggota menampilkan keluarga serta progres layanan.

Pemantauan menyimpan bulan yang dipilih, termasuk status kondisi yang ditetapkan KPM berdasarkan data riil. Kategori tanpa kondisi khusus dan pemantauan Bumil tanpa kondisi tambahan tercatat sebagai Normal; status untuk suatu bulan tidak mengubah riwayat bulan lain. Status Bumil KEK dan Bumil RESTI dapat dipilih bersamaan; kondisi ibu bersifat opsional dan bukan syarat menyimpan layanan. Tanggal dapat diketik dengan format DD/MM/YYYY dan nomor HP keluarga bersifat opsional. Dashboard menampilkan jumlah sasaran baru tiap kategori sebagai grafik batang vertikal berwarna untuk bulan terpilih, dengan ringkasan kategori dan jumlah yang sederhana di bawahnya. Ringkasan Data Sasaran menampilkan tren jumlah indikator layanan terisi serta rekap sasaran/status untuk bulan terpilih.

Setelah data sasaran berhasil ditambahkan atau diperbarui, aplikasi kembali ke halaman pemilihan kategori Tambah Data. Tanggal TPH dan TPL dapat berada di masa depan; keduanya tidak dibatasi oleh tanggal pencatatan. Label indikator bulanan mengikuti bulan pemantauan, sedangkan indikator remaja mengikuti periode Januari-Juni atau Juli-Desember. Status pada rekap Data Sasaran memakai warna berbeda untuk setiap kondisi.

## Logika indikator pemantauan

Indikator layanan tidak lagi berupa daftar tetap per kategori. Setiap kategori memiliki indikator dasar (`items`), indikator tambahan bersyarat (`conditional`), dan indikator khusus fase nifas (`faseNifas`). Daftar yang tampil pada formulir pemantauan, halaman detail, badge progres, dan ekspor selalu dihasilkan oleh satu fungsi yang sama sehingga jumlahnya konsisten di seluruh tampilan.

- **Keluarga Sasaran** — lima indikator dasar (Kartu Keluarga, Air Bersih, Jamban Sehat, Sanitasi Layak, Jaminan Kesehatan). Status kondisi `Rentan` menambah tiga indikator: Pendampingan TPK, Bantuan Sosial, dan Ketahanan Pangan untuk Tambahan Gizi Keluarga. Total 5 atau 8.
- **Anak 0-59 Bulan** — imunisasi HB 0, BCG & Polio 1, DPT-HB1 & Polio 2, DPT-HB2 & Polio 3, DPT-HB3 & Polio 4, dan Campak terbuka menurut umur anak pada akhir bulan pemantauan (bulan ke-1, 2, 3, 4, 5, dan 10). Pemantauan Tumbuh Kembang dan BKB/PAUD bersifat bulanan. Status `Gizi Kurang`, `Gizi Buruk`, atau `Stunting` menambah Tambahan Gizi dan Konseling Gizi. Total 8 atau 10. Anak yang sudah melewati 59 bulan menampilkan keterangan usia dan tidak memiliki indikator.
- **Remaja Putri** — tiga indikator (Pemeriksaan Anemia, Tablet Tambah Darah, Edukasi Gizi & Kehadiran Sekolah) dengan capaian per periode Januari-Juni / Juli-Desember. Sasaran di luar rentang 10-24 tahun tidak menampilkan indikator. Batas usia 10-24 tahun juga berlaku pada formulir dan impor.
- **Calon Pengantin** — Tablet Tambah Darah, Pemeriksaan Kesehatan/Vaksin Pra-Nikah, dan Bimbingan Perkawinan, dicatat sekali (`Sekali`).
- **Ibu Hamil & Nifas** — pemeriksaan trimester I, II, dan III masing-masing dua kali, dibuka menurut bulan kehamilan (bulan ke-1, ke-4, dan ke-7) dihitung dari TPH terhadap akhir bulan pemantauan. Empat indikator dasar kehamilan (Tablet Tambah Darah, Konseling Gizi, Imunisasi TT, Kelas Ibu Hamil) selalu tampil. Kondisi `Bumil KEK` atau `Bumil RESTI` menambah TP-PMT. Jika status `Nifas` dipilih, seluruh indikator kehamilan diganti fase nifas: Periksa Nifas dan KB Pasca Bersalin. Total 10, 11, atau 2.

Indikator yang bersifat kumulatif — imunisasi anak menurut umur dan pemeriksaan trimester — membawa jawaban bulan sebelumnya. Bila pada bulan berjalan belum diisi, jawaban terakhir yang sah ditampilkan dan ikut dihitung pada progres; jawaban tersebut tetap dapat diubah. Perubahan ini berlaku sama pada daftar pemantauan, halaman detail sasaran, dan ekspor.

Sasaran ibu hamil yang sudah melewati HPL + 13 bulan otomatis dikeluarkan dari daftar pemantauan bulan tersebut, dan jumlah data yang disembunyikan ditampilkan pada keterangan daftar kosong.

Kolom indikator pada Excel dan PDF Hasil Pemantauan dibentuk dari daftar yang sama, sehingga indikator baru seperti TP-PMT, Periksa Nifas, KB Pasca Bersalin, Imunisasi TT, Kelas Ibu Hamil, dan Konseling Gizi otomatis tersedia di laporan. Karena jumlah kolom bertambah, lebar kolom dihitung ulang secara proporsional agar judul tetap terbaca.

## Catatan kompatibilitas

Import Data Sasaran tersedia pada menu Tambah dan Export / Import. Gunakan workbook `.xlsx` template kosong atau workbook Excel Data Sasaran hasil ekspor. Setiap sheet mewakili kategori, gunakan nama kolom template dan isi satu sasaran per baris; NIK/No. KK sebaiknya tetap sebagai teks agar 16 digit tidak berubah. Semua baris diperiksa sebelum disimpan, data yang sudah terdaftar tidak ditimpa, dan jika ada baris tidak valid atau duplikat maka seluruh impor dibatalkan dengan laporan kesalahan. Baris kosong diabaikan. Untuk anggota keluarga, No. KK harus cocok dengan keluarga yang sudah terdaftar atau diimpor dari sheet Keluarga Sasaran. Nama dusun harus sesuai profil (pencocokan tidak membedakan kapitalisasi); RT baru pada dusun tersebut otomatis ditambahkan ke pengaturan profil. Workbook selain XLSX dan file terkompresi yang tidak didukung browser akan ditolak.

Ekspor laporan Excel dan PDF disiapkan di memori terlebih dahulu dan nama berkas ditampilkan di bawah tombol pembuat. KPM dapat memilih Bagikan untuk membuka native share sheet jika berbagi file didukung perangkat, atau Simpan untuk mengunduh berkas; tombol Bagikan tidak otomatis mengunduhnya. Backup JSON tetap langsung diunduh.

Judul kolom PDF Data Sasaran memakai singkatan kapital NIK, KK, RT, TPH, dan TPL; kolom keluarga `Nik Kk` ditampilkan sebagai `No KK`. Garis tanda tangan KPM berada di bawah nama. Isian sel tabel pada kedua jenis laporan PDF (Data Sasaran dan Hasil Pemantauan) dicetak sebagai teks huruf kapital agar lebih mudah dibaca, termasuk nilai status kondisi pada tabel rekap.

Subjudul PDF memakai nama bulan lengkap, dengan shading selebar area cetak dan garis bawah tipis sepanjang shading. PDF Hasil Pemantauan menutup tiap bulan dengan tabel `REKAP SASARAN MENURUT KATEGORI DAN STATUS KONDISI` beserta tanda tangan KPM; jika sisa ruang halaman terakhir tabel mencukupi, keduanya ditempatkan langsung di halaman itu tanpa memotong tabel rekap atau blok tanda tangan. PDF Data Sasaran tidak mencetak tabel rekap tersebut, tetapi blok tanda tangan KPM tetap dicetak di akhir laporan tiap bulan.

UI menggunakan CSS lokal, Font Awesome Free, Tailwind CSS statis hasil build, dan Chart.js UMD lokal; tidak ada CDN. Ekspor Data Sasaran dan Hasil Pemantauan menyediakan workbook XLSX dengan sheet per kategori, filter satu/beberapa bulan atau semua bulan, serta nama berkas yang menyertakan nama KPM dan periode. Workbook menggunakan judul kolom yang mudah dibaca, kolom `nik_kk` pada Keluarga ditampilkan sebagai `No KK`, dan kolom NIK dihilangkan dari Hasil Pemantauan kategori Keluarga. Nilai data diekspor sebagai teks huruf kapital; NIK dan No. KK tetap berupa teks agar digit awal/panjang tidak berubah. Kolom Status Cek menyediakan pilihan `BELUM CEK`/`CEK` (awal setiap baris `BELUM CEK`); hanya baris berstatus `CEK` yang mendapat isi hijau RGB (111, 212, 94). Pada Hasil Pemantauan, sel Status Sasaran diberi warna sesuai kondisi. Tinggi baris dan lebar kolom dibuat proporsional, dengan pembungkusan teks dan filter pada semua kolom. Warna indikator membedakan layanan yang didapat/tidak didapat. Workbook tidak dapat memicu atau menonaktifkan Protected View/Enable Editing; jika Excel menampilkan Protected View, pengguna perlu memilih Enable Editing secara manual setelah mempercayai file. Ekspor CSV Data Sasaran tidak disediakan. Laporan PDF dibuat langsung secara offline menggunakan jsPDF dan AutoTable lokal, mengikuti filter bulan yang sama, berorientasi landscape, membatasi lebar setiap tabel ke area cetak, dan membungkus teks panjang; font tabel Data Sasaran 8 pt, sedangkan Hasil Pemantauan 7,5 pt. Untuk kedua jenis PDF, tiap bulan dimulai pada halaman baru dengan kop surat, judul laporan, metadata, dan subjudul bulan; elemen tersebut tidak diulang pada halaman lanjutan bulan yang sama. Teks kop, judul, metadata, dan subjudul berwarna hitam; garis kop memakai gaya visual thin-thick dan garis subjudul berupa satu garis hitam yang lebih pendek. Tabel Data Sasaran tidak mencetak kolom ID Keluarga, Nama KPM, atau Alamat; identitas nomor diberi ruang lebih lebar agar tidak mudah membungkus. Setiap tabel kategori memiliki nomor urut. Rekap akhir disusun seperti tabel silang: kategori per baris, status dan jumlah berpasangan pada bagian Status Kondisi, jumlah sasaran per kategori di kolom akhir, serta total semua kategori di baris bawah. Rekap dan tanda tangan KPM ditampilkan pada halaman penutup setiap bulan; status serta jumlahnya dihitung khusus untuk bulan tersebut. Tabel Hasil Pemantauan menampilkan satu indikator per baris, menggabungkan sel identitas per sasaran, dan menghilangkan kolom NIK untuk kategori Keluarga. Laporan juga memiliki kop surat dan nomor halaman—tanpa dialog cetak browser. Backup/restore JSON tetap tersedia. Lisensi pustaka dicantumkan di folder `libs/`. Data yang tersimpan di IndexedDB/localStorage tetap dapat hilang jika pengguna menghapus data situs atau menghapus aplikasi Android.

Tidak ada remote Git yang dikonfigurasi oleh aplikasi ini.
