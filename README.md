# Lowongan1

Situs lowongan kerja berbahasa Indonesia dengan React dan Vite, Express di Node.js, serta PostgreSQL. Pengunjung bisa mencari dan memfilter lowongan, menyimpan lowongan di browser, dan mengirim lamaran demo yang disimpan di database.

## Menjalankan secara lokal

Gunakan Node.js 22.12 atau lebih baru dan PostgreSQL. Docker Compose dapat menjalankan database lokal.

```sh
npm install
cp .env.example .env
docker compose up -d --wait postgres
npm run db:init
npm run db:demo-accounts
npm run dev
```

Buka http://localhost:5173. Jika PostgreSQL sudah tersedia, lewati perintah Docker dan sesuaikan `DATABASE_URL` di `.env` dengan database yang sudah dibuat. `npm run db:init` membuat tabel dan menambahkan enam lowongan fiktif. Menjalankannya kembali tidak menggandakan data demo.

Nama database bawaan adalah `loker1`. Jika volume Docker lama masih memakai `karirkita`, hentikan aplikasi yang terhubung ke database itu, jalankan perintah berikut dari folder proyek, lalu ubah bagian nama database di `DATABASE_URL` menjadi `loker1`.

```sh
docker compose exec -T postgres psql -U karir -d postgres -c 'ALTER DATABASE karirkita RENAME TO loker1;'
```

## Akun demo

`npm run db:demo-accounts` menambahkan empat akun untuk uji lokal. Lewati langkah itu pada server publik. Klik **Masuk** di header untuk mencoba akun berikut.

| Peran | Email | Kata sandi |
| --- | --- | --- |
| Super Admin | admin@lowongan1.com | `AdminDemo!2026` |
| Pencari Kerja | pelamar@lowongan1.com | `PelamarDemo!2026` |
| Pemberi Kerja | rekruter@lowongan1.com | `RekruterDemo!2026` |
| User Support | support@lowongan1.com | `SupportDemo!2026` |

Setelah masuk, buka **Akun → Dashboard**. Super Admin melihat statistik, mengaktifkan atau menonaktifkan keanggotaan perusahaan, serta membuat akun dan mengatur izin User Support. User Support dapat melihat bagian dashboard yang diizinkan, yaitu operasi lowongan dan lamaran, ringkasan perusahaan, atau ringkasan status keanggotaan. Pemberi kerja mengakses perusahaan sesuai keanggotaan dan izinnya. Pencari kerja dapat membuka data diri, skill, dan lowongan tersimpan. Setel `COOKIE_SECURE=true` jika situs disajikan lewat HTTPS.

Masuk sebagai pemberi kerja, lalu buka **Akun → Dashboard → Tambah perusahaan**. Nama perusahaan wajib diisi. Industri, lokasi, situs, dan deskripsi dapat dilengkapi kemudian. Akun yang membuat perusahaan menjadi kepala tim dengan akses aktif. Dari **Kelola profil & tim**, kepala tim dapat menambahkan akun pemberi kerja dan memilih izin **Terbitkan lowongan**, **Lihat jumlah lamaran**, atau **Edit profil perusahaan** untuk setiap anggota. Anggota baru menunggu aktivasi Super Admin. Saat keanggotaan dinonaktifkan, akses ke perusahaan tersebut berhenti dan lowongan terbit tetap tersedia.

Setelah menyimpan profil perusahaan, kepala tim atau anggota dengan izin **Edit profil perusahaan** bisa membuka **Lokasi perusahaan → Tambah lokasi perusahaan**. Pilih negara, provinsi, dan kabupaten/kota. Kecamatan, tag master, dan alamat boleh dikosongkan. Master wilayah ada di tabel `countries`, `provinces`, `cities`, dan `districts`. Data awal memuat Indonesia, 38 provinsi, 514 kabupaten/kota, dan 7.285 kecamatan berdasarkan data Kepmendagri yang ditranskripsi oleh [cahya dsn](https://github.com/cahyadsn/wilayah).

Di dashboard Super Admin, panel **Master lokasi** dapat menambah dan memperbarui negara, provinsi, kabupaten/kota, kecamatan, dan tag lokasi. Pilih wilayah induk sebelum menambah data. Kode wilayah yang sudah dipakai tetap menjadi identitas data. Hanya Super Admin yang membuat atau mengubah tag master di `location_tags`. Tag memiliki salah satu dari sembilan jenis dan dapat dikaitkan ke kecamatan atau seluruh kabupaten/kota. Pemberi kerja memilih tag master aktif dari wilayah yang sesuai.

Saat memilih **Pasang lowongan**, lokasi dan tag aktif dari profil perusahaan menjadi isian awal. Wilayah bisa disesuaikan dan satu iklan bisa memuat beberapa lokasi serta beberapa tag master. Provinsi dan kabupaten/kota wajib untuk tiap lokasi. Kecamatan dan tag opsional. Tabel `job_work_locations` dan `job_work_location_tags` menyimpan wilayah dan salinan data tag saat iklan terbit. Lowongan lama dengan lokasi teks atau data `job_locations` tetap bisa dibaca.

Pemberi kerja baru bisa memilih **Masuk → Daftar sebagai pemberi kerja**. Pendaftaran meminta email, kata sandi minimal 6 karakter, dan konfirmasi kata sandi. Pendaftar baru wajib membuka tautan dari admin@lowongan1.com dan memilih **Aktifkan akun**. Tautan berlaku 24 jam dan hanya bisa dipakai sekali. Untuk meminta tautan baru, masuk dengan email dan kata sandi lalu pilih **Kirim ulang email aktivasi**. Jeda pengiriman satu menit. Antrean aktivasi manual tetap berlaku untuk pendaftaran lama. Untuk menerbitkan lowongan, akun harus menjadi pemilik atau anggota perusahaan yang dipilih.

Pencari kerja perlu membuat akun dan masuk sebelum melamar atau membuka kontak lamaran. Saat membuat lowongan, pemberi kerja bisa mengaktifkan formulir situs, chat, WhatsApp, dan email tujuan secara terpisah. WhatsApp dan email membuka aplikasi pengguna. Lamaran yang dikirim lewat formulir situs muncul di **Lamaran saya**. Pemberi kerja dapat menentukan jenis kelamin, rentang usia, pendidikan minimum, skill wajib, dan beberapa lokasi penempatan. Filter **Hanya kandidat yang memenuhi persyaratan lowongan** menggunakan data profil pada saat lamaran dikirim. Lamaran dengan profil yang belum lengkap tetap masuk dan bisa ditinjau.

Kepala tim dan anggota dengan izin **Lihat kandidat dan kelola chat rekrutmen** dapat membuka detail lamaran, menanggapi chat, dan mencari profil yang diizinkan untuk ditemukan perekrut. Izin **Lihat jumlah lamaran** tetap hanya menampilkan jumlah. Pengaturan visibilitas profil tersedia di **Data diri & skill** dan awalnya nonaktif.

Setelah menyimpan data diri, pencari kerja bisa menambahkan atau mengubah entri **Riwayat kerja**, termasuk perusahaan, jabatan, bulan mulai dan selesai, posisi yang masih berjalan, dan tanggung jawab. Bulan kerja yang bertumpang tindih dihitung sekali. Jika belum ada riwayat, sistem menggunakan total pengalaman yang diisi manual. Visibilitas riwayat, pendidikan, dan total pengalaman memiliki persetujuan terpisah dari visibilitas profil umum. Perekrut dapat menggunakan domisili, pendidikan, pengalaman, skill, kata kunci riwayat yang dibagikan, atau persyaratan lowongan dari perusahaan yang dipilih.

Di **Dashboard Super Admin → Akun pengguna dan moderasi chat**, Super Admin bisa mengaktifkan dan menonaktifkan akun semua peran serta melihat percakapan. Menonaktifkan akun mengakhiri semua sesinya. Penghapusan chat memakai batas akhir hari WIB dan mencatat jumlah pesan yang dihapus. Jika memilih pengguna tertentu, penghapusan mencakup percakapan yang mereka mulai, balas, atau ikuti sebagai pencari kerja.

Untuk menghapus akun permanen, konfirmasi alamat email akun. Jika akun memimpin perusahaan bersama, tetapkan kepala tim aktif lain dari profil perusahaan terlebih dahulu. Penghapusan membersihkan data akun dari database aktif dan menjadwalkan penghapusan berkas R2. Cadangan lama mengikuti masa retensi cadangan.

Grup wilayah awal mencakup Jabodetabek, Bandung Raya, serta Surabaya dan Sekitarnya. Super Admin bisa mengubah nama, anggota kota/kabupaten, dan visibilitasnya melalui **Grup wilayah pencarian**. Filter lanjutan di hasil pencarian menyaring lowongan menurut kualifikasi pencari kerja dan skill yang dipilih.

Pemberi kerja yang berizin dapat mengatur status di **Kelola status lowongan**. Lowongan yang dinonaktifkan oleh perusahaan dapat ditayangkan kembali oleh perusahaan. Jika pengelola yang menonaktifkannya, perusahaan harus mengirim permintaan aktivasi. Super Admin atau User Support dengan izin moderasi dapat menyetujui atau menolak permintaan di **Moderasi lowongan**.

Jalankan kembali `npm run db:init` pada database lama untuk membuat tabel baru, mengisi subkategori, dan memindahkan profil serta relasi lowongan lama ke master perusahaan. Profil dan lowongan lama dengan nama perusahaan yang berbeda dipisahkan per akun pemberi kerja karena nama saja belum cukup untuk menentukan kepemilikan bersama.

Masuk sebagai pencari kerja dan buka **Akun → Data diri & skill** untuk mengisi profil dan memilih skill dari katalog. Setiap skill memiliki level Pemula, Menengah, Mahir, atau Ahli. Masukkan pengalaman dalam tahun dan bulan. PostgreSQL menyimpan durasi sebagai total bulan. Tabel `skills` memuat katalog awal, sedangkan `job_seeker_profiles` dan `job_seeker_skills` menyimpan data per akun.

## Menjalankan hasil build

```sh
npm run build
npm start
```

Express menyajikan frontend dan API di http://localhost:3001 dengan pengaturan bawaan.

## Menyiapkan Cloudflare R2

Di **Cloudflare → R2 Object Storage → Manage R2 API tokens**, buat kredensial **Object Read & Write** khusus `lowongankerja1-media` dan `lowongankerja1-documents`. Simpan konfigurasi berikut di `.env` privat pada VPS. Ketiga bucket dapat tetap privat. Custom Domains bersifat opsional karena situs menyajikan file melalui Express. [Panduan kredensial S3 R2](https://developers.cloudflare.com/r2/get-started/s3/)

```dotenv
R2_ENDPOINT=https://<ACCOUNT_ID>.r2.cloudflarestorage.com
R2_MEDIA_BUCKET=lowongankerja1-media
R2_DOCUMENTS_BUCKET=lowongankerja1-documents
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
```

Setelah migrasi database dan deploy, buka **Dashboard Super Admin → Penyimpanan Cloudflare R2** untuk mengecek koneksi dan menyalin logo bawaan atau mengunggah logo baru. Jika R2 belum dikonfigurasi, situs memakai logo bawaan. Pencari kerja dapat mengunggah CV PDF hingga 2 MB dari profil atau formulir Cari Kerja dan memilih versi CV yang aktif saat mengirim lamaran. Pemberi kerja dapat mengunduh lampiran dari lamaran perusahaan yang berhak ia kelola. Mengganti atau melepas CV dari profil tetap mempertahankan dokumen yang sudah dilampirkan pada lamaran lama.

Gunakan **Tes simpan file ke R2** untuk menguji bucket media atau dokumen. Sistem memverifikasi bahwa file percobaan berhasil ditulis, dibaca kembali dengan isi yang sama, dan dihapus.

Logo pemberi kerja memakai bucket media yang sama. Pemilik profil atau editor dapat mengunggah logo setelah akun aktif. Super Admin atau support berizin dapat mengunggahnya saat memposting lowongan atas nama pemberi kerja. Logo PNG, JPEG, atau WebP hingga 4 MB tampil di daftar dan detail lowongan.

### Cadangan PostgreSQL ke R2

Siapkan `age` dan AWS CLI di VPS. Jalankan `aws configure --profile lowongankerja1-backup` memakai kredensial **Object Read & Write** khusus bucket `lowongankerja1-backups` dan region `auto`. Simpan kunci privat `age` di luar VPS untuk pemulihan. Jalankan dari direktori proyek produksi dengan endpoint S3 dan public recipient milik sistem cadangan.

```sh
export R2_BACKUP_ENDPOINT='https://<ACCOUNT_ID>.r2.cloudflarestorage.com'
export R2_BACKUP_AGE_RECIPIENT='<PUBLIC_RECIPIENT_AGE>'
bash scripts/backup-r2.sh
```

Skrip memeriksa arsip `.sql.gz`, mengenkripsinya, dan memeriksa ukuran objek setelah unggah. Jika unggah gagal, skrip menampilkan lokasi salinan terenkripsi di VPS. Untuk menguji pemulihan, unduh objek, dekripsi menggunakan `age -d -i` dan kunci privat, lalu jalankan skrip pemulihan dengan `--check`. Jalankan skrip sesuai jadwal yang dipilih setelah uji pemulihan. [Siklus hidup objek R2](https://developers.cloudflare.com/r2/buckets/object-lifecycles/)

### Cadangan harian di VPS

Unit di `ops/systemd/` menjadwalkan `scripts/backup-postgres-local.sh` setiap pukul 02.00 WIB. Skrip menyimpan arsip terverifikasi ke `/var/backups/lowongan1` dengan akses root dan retensi 14 hari. Dashboard Super Admin mengunduh arsip yang dibuat saat deploy setelah Super Admin mengonfirmasi kata sandinya.

### Alamat klien di produksi

Aktifkan `TRUST_CADDY_PROXY=true` saat kontainer web hanya menerima trafik melalui Caddy dan Caddy menimpa `X-Forwarded-For` dengan alamat klien yang telah diperiksa. Konfigurasi `ops/caddy/lowongan1.caddy` hanya membaca `CF-Connecting-IP` dari jaringan Cloudflare. Sesuaikan daftar jaringan tersebut dengan [daftar IP Cloudflare](https://www.cloudflare.com/ips/) saat membuat rilis baru.

## CAPTCHA login dan pendaftaran

Login, pendaftaran pencari kerja (termasuk lewat Cari Kerja), pendaftaran pemberi kerja, dan kirim ulang email aktivasi memerlukan lima angka dari gambar CAPTCHA. Kode dibuat lokal, berlaku lima menit untuk IP yang meminta, dan habis setelah satu percobaan. Tombol **Ganti gambar** meminta kode baru. Jalankan `node --test test/login-captcha.test.js` untuk menguji masa berlaku dan pemakaian ulang.

Kode disimpan di memori proses web. Jika proses dimulai ulang, minta gambar baru. Jika memakai beberapa proses web, arahkan permintaan gambar dan login pengguna ke proses yang sama atau gunakan penyimpanan bersama.

## Email aktivasi dan lowongan

Formulir pendaftaran publik menolak domain email sementara dan subdomainnya. Daftar disimpan di `server/modules/auth/disposable-email-domains.txt` dan dimuat secara lokal oleh server. Untuk memperbaruinya, tinjau versi baru [Disposable Email Domains](https://github.com/disposable-email-domains/disposable-email-domains) lalu ganti file daftar dan uji kembali pendaftaran. Snapshot awal berasal dari commit `c08bf2d289b45ef756e28f47f25d0b4ebc0dffe4` dengan lisensi CC0 1.0.

Jalankan migrasi `server/database/schema/email-activation.sql` dan `server/database/schema/email-settings.sql` sebelum memperbarui aplikasi. Migrasi ini juga masuk dalam `npm run db:init`. Mode bawaan `REGISTRATION_ACTIVATION_MODE=email` mewajibkan konfigurasi SMTP untuk pendaftaran baru. Jika SMTP gagal saat mengirim, akun tetap menunggu verifikasi.

Jika SMTP belum siap, pengelola dapat memilih `REGISTRATION_ACTIVATION_MODE=admin` secara eksplisit di konfigurasi server dan membuat ulang kontainer web. Pencari kerja yang mendaftar melalui formulir pendaftaran umum akan menunggu persetujuan Super Admin di dashboard. Akun yang sudah menunggu verifikasi email tetap mengikuti alur email. Setelah tes pengiriman berhasil, kembalikan mode ke `email` untuk pendaftaran baru. Akun yang menunggu persetujuan admin tetap dapat diproses dari dashboard.

Pendaftaran dari **Pasang Iklan Cari Kerja** selalu memakai email aktivasi. Tautannya membawa pencari kerja kembali ke halaman pasang iklan. Setelah mengaktifkan akun dan masuk, pencari kerja dapat melanjutkan pengisian formulir. Judul iklan maksimal 80 karakter, sedangkan ringkasan diri dan pengalaman maksimal 500 kata.

Pemberi kerja selalu memverifikasi email. Alamat dengan domain sendiri dapat langsung mengaktifkan akun. Alamat dari layanan email umum seperti Gmail, Outlook, dan Yahoo tetap menunggu persetujuan pengelola. Klasifikasi memakai daftar domain publik dan sementara, sedangkan tautan aktivasi memverifikasi akses ke alamat email tersebut. Daftar `public-email-domains.txt` berasal dari snapshot [Email Open Data](https://github.com/ankaboot-source/email-open-data/tree/359dd7a3160cc255db0831f7fba47e49d5e6ead6) berlisensi CC0, dengan tambahan beberapa domain alias.

Jalankan migrasi `server/database/schema/company-profile-region.sql` atau `npm run db:init` sebelum memperbarui aplikasi. Profil pemberi kerja di Indonesia memakai master provinsi, kabupaten/kota, dan kecamatan. Profil di luar negeri menyimpan kota dan provinsi atau negara bagian jika ada.

1. Buat kunci sekali dengan `openssl rand -hex 32`. Simpan hasilnya sebagai `SMTP_SETTINGS_KEY` di `.env` privat VPS dan cadangkan terpisah dari database. Semua proses web harus memakai kunci yang sama. Jika kunci hilang, konfigurasi tersimpan tidak dapat dibaca.
2. Atur `PUBLIC_SITE_URL=https://www.lowongan1.com` dan buat ulang kontainer web agar variabel baru terbaca.
3. Buka **Dashboard → Pengaturan → Pengaturan Email**. Isi host SMTP publik, port, username, dan kata sandi dari penyedia email. Untuk konfigurasi awal, simpan dengan pengiriman nonaktif, lalu kirim email percobaan. Setelah diterima, aktifkan pengiriman dan simpan lagi. Menonaktifkan pengiriman juga menghentikan pendaftaran baru.
4. Perubahan dashboard berlaku untuk pengiriman berikutnya. Kredensial tersimpan terenkripsi dengan AES-256-GCM. Masukkan ulang kata sandi jika mengganti host, port, atau username.

Sebelum penyimpanan pertama di dashboard, aplikasi dapat memakai pengaturan berikut di `.env` privat pada VPS. Isi `SMTP_FROM` dengan alamat pengirim yang disetujui penyedia SMTP. Enkode karakter khusus dalam nama pengguna dan kata sandi agar dapat dipakai di URL. Gunakan `smtp://` dengan STARTTLS atau `smtps://` dengan TLS langsung.

```dotenv
PUBLIC_SITE_URL=https://www.lowongan1.com
SMTP_URL=
SMTP_FROM=admin@lowongan1.com
```

Super Admin dapat memberi User Support izin **Posting lowongan dan kirim email atas nama perusahaan**. Dashboard menampilkan konfirmasi pengiriman setelah iklan terbit. Jika alamat penerima berbeda dari akun pemberi kerja, pesannya ditandai sebagai tes dan sandi yang ditampilkan berupa contoh. Kata sandi sementara dari undangan asli berlaku selama 24 jam dan harus diganti sebelum pemberi kerja bisa masuk.

## PostgreSQL produksi

Compose produksi menjalankan aplikasi dengan role `loker1_app`. Role ini diberi izin per tabel dan memiliki batas waktu kueri 5 detik. Role `karir` hanya dipakai untuk bootstrap dan migrasi. Simpan `DB_PASSWORD`, `DB_RUNTIME_PASSWORD`, dan `INGRESS_NETWORK` dalam `.env` produksi dengan izin file `600`. Buat kata sandi runtime yang berbeda dengan `openssl rand -hex 32`.

Untuk instalasi baru, buat image web, jalankan database, lalu inisialisasi skema melalui layanan migrasi.

```sh
docker compose -f compose.production.yaml build web
docker compose -f compose.production.yaml up -d --wait db
docker compose -f compose.production.yaml run --rm migrate
```

Setelah skema tersedia, masukkan kata sandi runtime dari `.env` ke sesi shell tanpa mencetaknya. Jalankan skrip provisioning dari akun pemeliharaan database berikut. Jalankan kembali skrip ini jika izin tabel atau kata sandi runtime berubah.

```sh
export DB_RUNTIME_PASSWORD="$(sed -n 's/^DB_RUNTIME_PASSWORD=//p' .env)"
docker compose -f compose.production.yaml exec -T -e DB_RUNTIME_PASSWORD db \
  psql -X -U karir -d loker1 < server/database/production-runtime.sql
unset DB_RUNTIME_PASSWORD
```

## Kuota dan pembayaran iklan Cari Kerja

Atur nomor e-wallet, nomor WhatsApp Super Admin yang berbeda, biaya iklan tambahan, kuota gratis, serta masa aktif iklan berbayar di **Dashboard Super Admin → Pengaturan iklan Cari Kerja**. Kuota bawaan adalah satu iklan gratis yang aktif selama 20 tahun. Iklan tambahan dapat diajukan setelah kedua nomor dan biaya ditetapkan. Rekening e-wallet menerima transfer, sedangkan WhatsApp menerima kode iklan dan bukti pembayaran. Nilai transfer dan durasi disimpan saat pengajuan. Durasi iklan berbayar diatur dalam tahun, dengan nilai bawaan dua tahun sejak aktivasi. Petugas memeriksa transfer lalu memasukkan referensi transaksi di **Cari Kerja** untuk menayangkan iklan berbayar. Izin **Moderasi dan konfirmasi pembayaran Cari Kerja** dapat diberikan kepada tim support. Judul lowongan maksimal 80 karakter. Lowongan menggunakan durasi bawaan lima tahun jika jadwal atau paket tidak menentukan akhir tayang.

Data pengguna baru menyimpan waktu pendaftaran dan aktivasi pertama. Tanggal historis yang belum tercatat ditampilkan kosong. Tampilan administrasi menggunakan WIB. Tanggal input iklan Cari Kerja lama diestimasi dari waktu mulai tayang atau pembaruan yang sudah tersedia.

Migrasi `server/database/schema/promotion-payments.sql` mengubah relasi iklan Cari Kerja dari satu iklan per pengguna menjadi beberapa iklan. Image web sebelum migrasi ini mengandalkan keunikan `user_id`. Jalankan rilis ini dengan `DEPLOY_SCHEMA_REQUIRES_NEW_WEB=1` agar kegagalan setelah migrasi mempertahankan mode maintenance dan mencegah pemulihan otomatis ke image lama. Jika pemulihan perlu kembali ke image tersebut, pulihkan database dari cadangan sebelum migrasi saat maintenance aktif dan sebelum lalu lintas penulisan dibuka, atau gunakan image perbaikan yang mendukung struktur baru. Uji pemulihan pada salinan database sebelum rilis.

## Riwayat deploy dan pemeliharaan database

Untuk rilis produksi setelah PostgreSQL disiapkan, isi `DEPLOY_MAINTENANCE_PROXY` dengan nama kontainer Caddy. Jalankan `bash scripts/deploy-production.sh <versi-rilis>` dengan tag rilis atau SHA commit sumber. Setelah image siap, skrip menampilkan mode pemeliharaan, menghentikan aplikasi, membuat cadangan PostgreSQL, lalu menjalankan migrasi. Situs dibuka kembali setelah aplikasi sehat. Jika rilis gagal, skrip mencoba menjalankan image web sebelumnya. Migrasi yang sudah berhasil tetap berlaku, jadi perubahan skema harus kompatibel dengan kedua versi web saat rilis.

Untuk mengaktifkan mode maintenance otomatis di VPS, masukkan isi `ops/caddy/maintenance.caddy` ke blok Caddy `www.lowongan1.com` sebelum `reverse_proxy`, lalu validasi dan muat ulang Caddy. Caddy harus memakai volume persisten di `/config`. Tambahkan `DEPLOY_MAINTENANCE_PROXY=krishand-cloud-production-proxy-1` ke `.env` produksi.

Build berjalan saat website masih aktif. Setelah build selesai, Caddy mengembalikan halaman maintenance dengan HTTP `503` dan `Retry-After` selama migrasi dan pergantian image. Halaman normal kembali setelah web dan database sehat atau setelah versi web sebelumnya berhasil dipulihkan. Jika pemulihan gagal, halaman maintenance tetap aktif. Setelah memperbaiki dan memeriksa kesehatan web, operator dapat menonaktifkannya dengan `docker exec krishand-cloud-production-proxy-1 rm -f /config/lowongankerja1-maintenance`.

`npm run db:init` mencatat migrasi skema dan pengisian data awal. Untuk perubahan pemeliharaan SQL, jalankan dengan kredensial migrasi. Contoh pada Compose produksi:

```sh
docker compose -f compose.production.yaml run --rm -T -e RELEASE_VERSION=v1.2.3 migrate \
  npm run db:update -- pembaruan-master < pembaruan-master.sql
```

Jalankan skrip SQL yang telah diperiksa. Untuk beberapa perintah yang harus berhasil bersama, gunakan satu transaksi. **Dashboard Super Admin → Riwayat deploy dan database** menampilkan versi, tahap terakhir, status, serta waktu mulai dan selesai dalam WIB. Role runtime hanya dapat membaca riwayat. Catatan tersedia sejak pemakaian alur ini. Operasi yang terputus sebelum status terakhir tersimpan tetap tercatat sebagai sedang berjalan.

## Pemulihan database produksi

Unduh file `.sql.gz` dari **Dashboard Super Admin → Pemeliharaan → Cadangan PostgreSQL**. Salin cadangan milik Lowongan1 ke VPS melalui SSH, lalu buka terminal VPS di direktori proyek dengan akun yang berhak menjalankan Docker.

```sh
bash scripts/restore-production.sh --check /lokasi/cadangan.sql.gz
```

Pemeriksaan memulihkan arsip ke database sementara, mencocokkan skema dengan produksi, dan menampilkan jumlah akun, lowongan, lamaran, dan artikel. Gunakan cadangan dengan skema yang kompatibel. Cadangan yang lebih lama bisa perlu dimigrasikan secara terpisah.

```sh
bash scripts/restore-production.sh /lokasi/cadangan.sql.gz
```

Skrip mengulangi pemeriksaan sebelum meminta konfirmasi `PULIHKAN loker1`. Setelah dikonfirmasi, skrip mengaktifkan mode maintenance, menghentikan web, dan membuat cadangan tambahan di `/var/backups/lowongan1/restore` sebelum mengganti database. Database sebelumnya tetap disimpan. Jika aplikasi gagal sehat, skrip mencoba mengaktifkan database sebelumnya. Jika pemulihan balik juga gagal, mode maintenance tetap aktif dan terminal menampilkan nama database yang terlibat.

Pemulihan penuh mengembalikan data ke waktu cadangan dibuat. Semua pengguna harus masuk kembali. Foto dan CV di Cloudflare R2 dikelola terpisah dari cadangan PostgreSQL. Skrip juga menerima arsip lama berformat `.dump`.

## Struktur proyek

- Menu **Artikel** tersedia di `/artikel` dengan 16 kategori, pencarian judul dan ringkasan, serta 12 artikel per halaman. Halaman kategori memakai URL `/artikel/kategori/<kode>`. Tabel `articles` menyimpan identitas dan kategori utama. Tabel `article_translations` menyimpan judul, slug, ringkasan, isi, dan tanggal terbit per bahasa. Nama kategori disimpan per bahasa di `article_category_translations`. API menerima parameter `lang` untuk memilih terjemahan yang sudah terbit. Artikel tambahan diimpor dari `server/database/seeds/articles/` saat inisialisasi.
- `server/app.js` merakit middleware dan rute Express. `server/index.js` menjalankan server.
- `server/modules/` memisahkan autentikasi, lowongan, taksonomi, profil pencari kerja, pemberi kerja, perusahaan, dashboard, dan pengaturan akses.
- `server/database/` menyimpan koneksi PostgreSQL dan skema yang dijalankan oleh `npm run db:init`.
- `src/app/` merakit navigasi dan halaman publik. `src/features/` memuat antarmuka per fitur dan `src/shared/` memuat utilitas bersama.

Lowongan dan perusahaan contoh bersifat fiktif. Gunakan data contoh saat menguji formulir. Lamaran disimpan di tabel `applications`. User Support dapat membaca ringkasan atau memposting atas nama pemberi kerja sesuai izin. Pengiriman email dari dashboard memakai SMTP.

## Cari Kerja

Jalankan `npm run db:init` sebelum menjalankan versi web ini. Pencari kerja dapat menyimpan draf, mengajukan iklan baru, atau mengirim perubahan iklan aktif untuk ditinjau pengelola. Pengajuan memerlukan minimal satu cara dihubungi. Nomor WhatsApp yang dipilih diperiksa formatnya.

Isi iklan Cari Kerja yang tayang dapat dilihat pengunjung. Pemberi kerja yang telah masuk dengan akun aktif dapat membuka email dan nomor WhatsApp yang diaktifkan pencari kerja. Pemberi kerja dengan izin rekrutmen dapat mengirim pesan dari iklan jika pencari kerja mengaktifkan chat. Dashboard pencari kerja menampilkan status iklan, tanggal input, dan tanggal mulai tayang dalam WIB.

Pengingat email untuk iklan berbayar menggunakan pengaturan SMTP dan URL situs yang sama dengan email posting lowongan. Dengan konfigurasi SMTP tersebut, proses web memeriksa pengingat secara berkala dan mengirimnya dalam tiga hari terakhir masa tayang. Foto dan CV menggunakan pengaturan penyimpanan R2 yang sudah ada.

## Domain Lowongan1 dan pemindahan VPS

Konfigurasi [Caddy](ops/caddy/lowongan1.caddy) melayani `www.lowongan1.com` dan mengalihkan `lowongan1.com` ke domain tersebut. Simpan `lowongan1.caddy` dan `maintenance.caddy` berdampingan di konfigurasi Caddy. Hubungkan proxy ke jaringan ingress yang sama dengan aplikasi dan arahkan DNS domain ke VPS tujuan.

Pulihkan cadangan PostgreSQL produksi ke database `loker1` di host tujuan sebelum menjalankan migrasi versi baru. Gunakan nilai `PUBLIC_SITE_URL=https://www.lowongan1.com` dan kredensial server untuk setiap layanan yang dipakai. Pindahkan file konfigurasi melalui jalur privat. Simpan akses bucket R2 yang sudah digunakan bila dokumen, foto, dan cadangan tetap memakai bucket tersebut. Alamat akun pengguna berasal dari database dan dapat terus dipakai untuk masuk. Alamat kontak situs dapat diubah melalui pengaturan isi halaman setelah kotak surat baru siap dipakai.
