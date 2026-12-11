# KarirKita

Situs lowongan kerja berbahasa Indonesia dengan React dan Vite, Express di Node.js, serta PostgreSQL. Pengunjung bisa mencari dan memfilter lowongan, menyimpan lowongan di browser, dan mengirim lamaran demo yang disimpan di database.

## Menjalankan secara lokal

Gunakan Node.js 22.12 atau lebih baru dan PostgreSQL. Docker Compose dapat menjalankan database lokal.

```sh
npm install
cp .env.example .env
docker compose up -d --wait postgres
npm run db:init
npm run dev
```

Buka http://localhost:5173. Jika PostgreSQL sudah tersedia, lewati perintah Docker dan sesuaikan `DATABASE_URL` di `.env` dengan database yang sudah dibuat. `npm run db:init` membuat tabel dan menambahkan enam lowongan fiktif. Menjalankannya kembali tidak menggandakan data demo.

## Menjalankan hasil build

```sh
npm run build
npm start
```

Express menyajikan frontend dan API di http://localhost:3001 dengan pengaturan bawaan.

Lowongan dan perusahaan yang disertakan bersifat fiktif. Gunakan data contoh saat menguji formulir. Lamaran hanya masuk ke tabel `applications`. Versi ini belum memiliki akun perusahaan, panel admin, atau pengiriman email.
