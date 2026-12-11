# LowonganKerja1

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
| Super Admin | admin@lowongankerja1.com | `AdminDemo!2026` |
| Pencari Kerja | pelamar@lowongankerja1.com | `PelamarDemo!2026` |
| Pemberi Kerja | rekruter@lowongankerja1.com | `RekruterDemo!2026` |
| User Support | support@lowongankerja1.com | `SupportDemo!2026` |

Setelah masuk, buka **Akun → Dashboard**. Super Admin melihat statistik, mengaktifkan atau menonaktifkan keanggotaan perusahaan, serta membuat akun dan mengatur izin User Support. User Support dapat melihat bagian dashboard yang diizinkan, yaitu operasi lowongan dan lamaran, ringkasan perusahaan, atau ringkasan status keanggotaan. Pemberi kerja mengakses perusahaan sesuai keanggotaan dan izinnya. Pencari kerja dapat membuka data diri, skill, dan lowongan tersimpan. Setel `COOKIE_SECURE=true` jika situs disajikan lewat HTTPS.

Masuk sebagai pemberi kerja, lalu buka **Akun → Dashboard → Tambah perusahaan**. Nama perusahaan wajib diisi. Industri, lokasi, situs, dan deskripsi dapat dilengkapi kemudian. Akun yang membuat perusahaan menjadi kepala tim dengan akses aktif. Dari **Kelola profil & tim**, kepala tim dapat menambahkan akun pemberi kerja dan memilih izin **Terbitkan lowongan**, **Lihat jumlah lamaran**, atau **Edit profil perusahaan** untuk setiap anggota. Anggota baru menunggu aktivasi Super Admin. Saat keanggotaan dinonaktifkan, akses ke perusahaan tersebut berhenti dan lowongan terbit tetap tersedia.

Setelah menyimpan profil perusahaan, kepala tim atau anggota dengan izin **Edit profil perusahaan** bisa membuka **Lokasi perusahaan → Tambah lokasi perusahaan**. Pilih negara, provinsi, dan kabupaten/kota. Kecamatan, tag master, dan alamat boleh dikosongkan. Master wilayah ada di tabel `countries`, `provinces`, `cities`, dan `districts`. Data awal memuat Indonesia, 38 provinsi, 514 kabupaten/kota, dan 7.285 kecamatan berdasarkan data Kepmendagri yang ditranskripsi oleh [cahya dsn](https://github.com/cahyadsn/wilayah).

Di dashboard Super Admin, panel **Master lokasi** dapat menambah dan memperbarui negara, provinsi, kabupaten/kota, kecamatan, dan tag lokasi. Pilih wilayah induk sebelum menambah data. Kode wilayah yang sudah dipakai tetap menjadi identitas data. Hanya Super Admin yang membuat atau mengubah tag master di `location_tags`. Tag memiliki salah satu dari sembilan jenis dan dapat dikaitkan ke kecamatan atau seluruh kabupaten/kota. Pemberi kerja memilih tag master aktif dari wilayah yang sesuai.

Saat memilih **Pasang lowongan**, lokasi dan tag aktif dari profil perusahaan menjadi isian awal. Wilayah bisa disesuaikan dan satu iklan bisa memuat beberapa lokasi serta beberapa tag master. Provinsi dan kabupaten/kota wajib untuk tiap lokasi. Kecamatan dan tag opsional. Tabel `job_work_locations` dan `job_work_location_tags` menyimpan wilayah dan salinan data tag saat iklan terbit. Lowongan lama dengan lokasi teks atau data `job_locations` tetap bisa dibaca.

Pemberi kerja baru bisa memilih **Masuk → Daftar sebagai pemberi kerja**. Pendaftaran meminta email, kata sandi minimal 12 karakter, dan konfirmasi kata sandi. Untuk menerbitkan lowongan, akun harus menjadi pemilik atau anggota perusahaan yang dipilih. Pendaftaran saat ini belum memverifikasi kepemilikan email.

Jalankan kembali `npm run db:init` pada database lama untuk membuat tabel baru, mengisi subkategori, dan memindahkan profil serta relasi lowongan lama ke master perusahaan. Profil dan lowongan lama dengan nama perusahaan yang berbeda dipisahkan per akun pemberi kerja karena nama saja belum cukup untuk menentukan kepemilikan bersama.

Masuk sebagai pencari kerja dan buka **Akun → Data diri & skill** untuk mengisi profil dan memilih skill dari katalog. Setiap skill memiliki level Pemula, Menengah, Mahir, atau Ahli. Masukkan pengalaman dalam tahun dan bulan. PostgreSQL menyimpan durasi sebagai total bulan. Tabel `skills` memuat katalog awal, sedangkan `job_seeker_profiles` dan `job_seeker_skills` menyimpan data per akun.

## Menjalankan hasil build

```sh
npm run build
npm start
```

Express menyajikan frontend dan API di http://localhost:3001 dengan pengaturan bawaan.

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

## Riwayat deploy dan pemeliharaan database

Untuk rilis produksi setelah PostgreSQL disiapkan, gunakan `bash scripts/deploy-production.sh <versi-rilis>`. Isi versi dengan tag rilis atau SHA commit sumber. Skrip mencatat deployment, membangun image, menjalankan migrasi, dan memeriksa kesehatan web sebelum mencatat keberhasilan. Jika pergantian web gagal, skrip mencoba menjalankan image web sebelumnya. Migrasi yang sudah berhasil tetap berlaku, jadi perubahan skema harus kompatibel dengan kedua versi web saat rilis.

Untuk mengaktifkan mode maintenance otomatis di VPS, masukkan isi `ops/caddy/maintenance.caddy` ke blok Caddy `www.lowongankerja1.com` sebelum `reverse_proxy`, lalu validasi dan muat ulang Caddy. Caddy harus memakai volume persisten di `/config`. Tambahkan `DEPLOY_MAINTENANCE_PROXY=krishand-cloud-production-proxy-1` ke `.env` produksi.

Build berjalan saat website masih aktif. Setelah build selesai, Caddy mengembalikan halaman maintenance dengan HTTP `503` dan `Retry-After` selama migrasi dan pergantian image. Halaman normal kembali setelah web dan database sehat atau setelah versi web sebelumnya berhasil dipulihkan. Jika pemulihan gagal, halaman maintenance tetap aktif. Setelah memperbaiki dan memeriksa kesehatan web, operator dapat menonaktifkannya dengan `docker exec krishand-cloud-production-proxy-1 rm -f /config/lowongankerja1-maintenance`.

`npm run db:init` mencatat migrasi skema dan pengisian data awal. Untuk perubahan pemeliharaan SQL, jalankan dengan kredensial migrasi. Contoh pada Compose produksi:

```sh
docker compose -f compose.production.yaml run --rm -T -e RELEASE_VERSION=v1.2.3 migrate \
  npm run db:update -- pembaruan-master < pembaruan-master.sql
```

Jalankan skrip SQL yang telah diperiksa. Untuk beberapa perintah yang harus berhasil bersama, gunakan satu transaksi. **Dashboard Super Admin → Riwayat deploy dan database** menampilkan versi, tahap terakhir, status, serta waktu mulai dan selesai dalam WIB. Role runtime hanya dapat membaca riwayat. Catatan tersedia sejak pemakaian alur ini. Operasi yang terputus sebelum status terakhir tersimpan tetap tercatat sebagai sedang berjalan.

## Struktur proyek

- Menu **Artikel** tersedia di `/artikel` dengan 16 kategori, pencarian judul dan ringkasan, serta 12 artikel per halaman. Tabel `articles` menyimpan identitas dan kategori utama. Tabel `article_translations` menyimpan judul, slug, ringkasan, isi, dan tanggal terbit per bahasa. Nama kategori disimpan per bahasa di `article_category_translations`. API menerima parameter `lang` untuk memilih terjemahan yang sudah terbit. Artikel tambahan diimpor dari `server/database/seeds/articles/` saat inisialisasi.
- `server/app.js` merakit middleware dan rute Express. `server/index.js` menjalankan server.
- `server/modules/` memisahkan autentikasi, lowongan, taksonomi, profil pencari kerja, pemberi kerja, perusahaan, dashboard, dan pengaturan akses.
- `server/database/` menyimpan koneksi PostgreSQL dan skema yang dijalankan oleh `npm run db:init`.
- `src/app/` merakit navigasi dan halaman publik. `src/features/` memuat antarmuka per fitur dan `src/shared/` memuat utilitas bersama.

Lowongan dan perusahaan yang disertakan bersifat fiktif. Gunakan data contoh saat menguji formulir. Lamaran disimpan di tabel `applications`. User Support memiliki akses baca ke ringkasan sesuai izin. Fitur edit atau hapus lowongan dan pengiriman email belum tersedia.
