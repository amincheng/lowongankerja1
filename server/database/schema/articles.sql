BEGIN;

CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY);

CREATE TABLE IF NOT EXISTS articles (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS article_translations (
  article_id integer NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  locale text NOT NULL CHECK (locale ~ '^[a-z]{2,3}(-[a-z0-9]{2,8})*$'),
  slug text NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text NOT NULL,
  excerpt text NOT NULL,
  body jsonb NOT NULL CHECK (jsonb_typeof(body) = 'array'),
  published_at timestamptz,
  PRIMARY KEY (article_id, locale),
  UNIQUE (locale, slug)
);

CREATE INDEX IF NOT EXISTS article_translations_publication_idx
  ON article_translations (locale, published_at DESC)
  WHERE published_at IS NOT NULL;

CREATE TABLE IF NOT EXISTS article_categories (
  code text PRIMARY KEY CHECK (code ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  sort_order integer NOT NULL
);

CREATE TABLE IF NOT EXISTS article_category_translations (
  category_code text NOT NULL REFERENCES article_categories(code) ON DELETE CASCADE,
  locale text NOT NULL CHECK (locale ~ '^[a-z]{2,3}(-[a-z0-9]{2,8})*$'),
  name text NOT NULL,
  PRIMARY KEY (category_code, locale)
);

ALTER TABLE articles ADD COLUMN IF NOT EXISTS category_code text REFERENCES article_categories(code);
CREATE INDEX IF NOT EXISTS articles_category_idx ON articles (category_code, id);

DO $$
BEGIN
INSERT INTO schema_migrations (name) VALUES ('article_categories_seed_v1') ON CONFLICT DO NOTHING;
IF NOT FOUND THEN RETURN; END IF;

WITH taxonomy(code, sort_order, name) AS (VALUES
  ('perencanaan-karier', 10, 'Perencanaan & Transisi Karier'),
  ('pencarian-kerja', 20, 'Pencarian Kerja & Lamaran'),
  ('cv-portofolio', 30, 'CV, Portofolio & Profil Profesional'),
  ('wawancara-seleksi', 40, 'Wawancara & Tes Kerja'),
  ('awal-karier', 50, 'Magang, Fresh Graduate & Awal Karier'),
  ('pengembangan-skill', 60, 'Pengembangan Skill & Sertifikasi'),
  ('kehidupan-kerja', 70, 'Kehidupan Kerja & Kesejahteraan'),
  ('kompensasi-benefit', 80, 'Gaji, Negosiasi & Benefit'),
  ('hubungan-kerja', 90, 'Kontrak, Hak Kerja & Hubungan Industrial'),
  ('rekrutmen', 100, 'Rekrutmen & Seleksi Kandidat'),
  ('employer-branding', 110, 'Employer Branding & Pengalaman Kandidat'),
  ('operasional-hr', 120, 'Operasional HR & Onboarding'),
  ('kinerja-talent', 130, 'Manajemen Kinerja & Pengembangan Talenta'),
  ('kepemimpinan-budaya', 140, 'Kepemimpinan & Budaya Organisasi'),
  ('teknologi-hr', 150, 'Teknologi HR & People Analytics'),
  ('tren-dunia-kerja', 160, 'Tren Dunia Kerja & Pasar Tenaga Kerja')
), categories_inserted AS (
  INSERT INTO article_categories (code, sort_order)
  SELECT code, sort_order FROM taxonomy
  ON CONFLICT DO NOTHING
)
INSERT INTO article_category_translations (category_code, locale, name)
SELECT code, 'id', name FROM taxonomy
ON CONFLICT DO NOTHING;
END $$;

INSERT INTO articles (code)
VALUES ('lamaran-kerja-dari-sudut-pandang-hrd')
ON CONFLICT (code) DO NOTHING;

UPDATE articles SET category_code = 'pencarian-kerja'
WHERE code = 'lamaran-kerja-dari-sudut-pandang-hrd' AND category_code IS NULL;

INSERT INTO article_translations (article_id, locale, slug, title, excerpt, body, published_at)
SELECT id, 'id', 'cara-menyiapkan-lamaran-kerja-dari-sudut-pandang-hrd',
  'Cara Menyiapkan Lamaran Kerja dari Sudut Pandang HRD',
  'Panduan membaca lowongan, menyusun CV yang relevan, dan menyiapkan contoh pengalaman yang mudah dinilai saat proses rekrutmen.',
  $article$[
    {"type":"paragraph","text":"Saat melihat lowongan yang menarik, godaan pertamanya adalah langsung mengirim CV. Namun, beberapa menit untuk membaca ulang deskripsi pekerjaan bisa membuat lamaran jauh lebih jelas. Dari sisi HRD, pertanyaan awalnya cukup praktis: apa yang ingin dikerjakan kandidat ini, pengalaman mana yang relevan, dan apa buktinya? Kamu bisa membantu perekrut menemukan jawabannya dengan memilih informasi yang tepat, menyusunnya secara rapi, dan menyiapkan cerita yang bisa dijelaskan saat wawancara."},
    {"type":"heading","text":"Mulai dari tugas yang akan kamu kerjakan"},
    {"type":"paragraph","text":"Baca bagian tanggung jawab sebelum terpaku pada judul jabatan. Dua perusahaan bisa sama-sama membuka posisi Staf Operasional, tetapi satu membutuhkan orang untuk memantau stok gudang, sementara yang lain mencari orang untuk mengoordinasikan pengiriman. Tandai tiga atau empat tugas yang paling menonjol. Jika iklan menyebut pembuatan laporan, cari tahu laporan seperti apa yang dimaksud. Bila informasinya terbatas, simpan pertanyaan itu untuk wawancara."},
    {"type":"paragraph","text":"Selanjutnya, bedakan syarat yang ditulis sebagai wajib dan keterampilan yang disebut sebagai nilai tambah. Periksa juga ketentuan lokasi, jadwal kerja, serta ketersediaan yang kamu miliki. Buat catatan dua kolom: kebutuhan perusahaan dan contoh pengalamanmu. Untuk tugas seperti merekap data, contohnya bisa berasal dari pekerjaan, magang, organisasi, atau proyek kuliah. Catatan sederhana ini membantu kamu memutuskan materi apa yang layak mendapat tempat utama di CV."},
    {"type":"heading","text":"Tunjukkan kontribusi dengan contoh yang bisa dijelaskan"},
    {"type":"paragraph","text":"Kalimat seperti “bertanggung jawab atas laporan mingguan” memberi gambaran umum, tetapi kurang menjelaskan pekerjaan sehari-hari. Coba uraikan tindakanmu dan siapa yang memakai hasilnya. Misalnya, “Merapikan data penerimaan barang dan menyusun rekap mingguan di Excel untuk membantu staf gudang memeriksa selisih stok.” Kalimat tersebut menunjukkan alat, proses, dan pengguna laporan. Bila kamu memiliki angka yang bisa dipertanggungjawabkan, tambahkan skala pekerjaan, frekuensi, atau hasilnya."},
    {"type":"paragraph","text":"Angka hanya membantu ketika konteksnya jelas. Jika perbaikan dikerjakan bersama tim, sebutkan bagian yang kamu tangani. Bila dampaknya belum diukur, jelaskan keluaran yang benar-benar selesai. Kandidat pemula bisa melakukan hal yang sama lewat proyek kecil. Sebutkan masalah yang dikerjakan, keputusan yang diambil, dan bagaimana orang lain dapat melihat hasilnya. Tautan portofolio yang bisa dibuka tanpa meminta akses akan memudahkan perekrut memeriksa contoh tersebut."},
    {"type":"heading","text":"Buat CV, portofolio, dan pesan lamaran saling melengkapi"},
    {"type":"paragraph","text":"Atur CV supaya informasi terpenting mudah ditemukan. Tampilkan nama, kontak yang aktif, dan tautan yang relevan. Gunakan judul bagian yang mudah dipahami, seperti Pengalaman, Pendidikan, atau Keterampilan. Pakai istilah dari iklan jika istilah itu sesuai dengan pengalamanmu. Periksa nama perusahaan dan posisi sebelum menekan tombol kirim. Kesalahan yang mudah dicegah biasanya muncul ketika satu dokumen dipakai berulang kali dan versi terakhirnya belum diperiksa."},
    {"type":"paragraph","text":"Untuk pesan lamaran, cukup kenalkan dirimu, sebutkan posisi yang dituju, dan pilih satu bukti yang berhubungan dengan tanggung jawab utama. Contohnya, seorang calon staf administrasi dapat menyebut pengalamannya menata arsip kegiatan dan menyusun rekap kehadiran. Portofolio memberi ruang untuk memperlihatkan contoh lebih rinci. Bila contoh pekerjaan memuat data internal atau informasi pelanggan, buat versi yang aman untuk dibagikan, misalnya dengan memakai data ilustrasi dan menjelaskan proses kerjanya."},
    {"type":"heading","text":"Siapkan cerita untuk wawancara dan pertanyaan untuk HRD"},
    {"type":"paragraph","text":"Pilih tiga pengalaman yang memperlihatkan kemampuan berbeda. Satu cerita bisa tentang menangani tenggat, satu lagi tentang menyelesaikan kesalahan, dan satu tentang bekerja dengan orang yang punya prioritas berbeda. Untuk tiap cerita, tuliskan situasinya, tanggung jawabmu, tindakan yang kamu ambil, dan hasilnya. Jika hasil awalnya kurang baik, jelaskan apa yang kamu ubah sesudahnya. Struktur seperti ini membantu jawaban tetap terarah ketika pewawancara meminta rincian."},
    {"type":"paragraph","text":"Siapkan pertanyaan yang membantu kamu membayangkan pekerjaan sebenarnya. Kamu bisa menanyakan siapa yang akan menerima laporanmu, bagaimana tim menentukan prioritas ketika permintaan datang bersamaan, atau apa yang diharapkan dari orang baru dalam tiga bulan pertama. Catat jawaban yang penting untuk keputusanmu. Kesesuaian kerja juga bergantung pada cara tim memberi umpan balik, menyediakan waktu belajar, dan menjelaskan tanggung jawab sejak awal."},
    {"type":"heading","text":"Apa yang bisa dilakukan HRD agar prosesnya lebih jelas?"},
    {"type":"paragraph","text":"HRD dapat mengurangi ketidakpastian dengan menulis tanggung jawab dalam bahasa yang konkret dan membedakan kebutuhan utama dari preferensi. Bila posisi memerlukan analisis data, sebutkan contoh hasil yang diharapkan, seperti rekap penjualan atau pemantauan kualitas data. Beri tahu kandidat tentang tahap berikutnya dan materi yang perlu disiapkan. Saat menilai jawaban, gunakan pertanyaan inti dan kriteria yang sama untuk kandidat pada posisi yang sama, lalu catat bukti yang mendukung penilaian."},
    {"type":"paragraph","text":"Umpan balik dari proses rekrutmen juga berguna bagi tim internal. Jika banyak pelamar salah memahami tanggung jawab yang sama, periksa kembali iklan sebelum menyimpulkan bahwa kandidat kurang teliti. Ajak calon atasan meninjau contoh tugas dan sepakati kriteria sebelum wawancara. Langkah kecil tersebut bisa menghemat waktu karena perekrut, atasan, dan kandidat punya gambaran yang lebih serupa tentang pekerjaan."},
    {"type":"heading","text":"Catat setiap lamaran dan perbaiki satu hal sekaligus"},
    {"type":"paragraph","text":"Simpan nama perusahaan, jabatan, tanggal pengiriman, versi CV, dan tahapan terakhir di satu catatan. Saat ada undangan wawancara, kamu bisa membuka kembali iklan dan melihat contoh pengalaman yang sudah disiapkan. Setelah beberapa lamaran, tinjau polanya. Jika ada posisi yang lebih sering memberi respons, lihat kesamaan antara kebutuhan posisi dan bukti yang kamu cantumkan. Jika belum ada respons, periksa kembali kecocokan syarat, bagian awal CV, atau apakah tautan portofolio dapat dibuka."},
    {"type":"paragraph","text":"Untuk lamaran berikutnya, coba satu perubahan yang bisa kamu ukur sendiri. Pilih satu lowongan, tulis tiga tanggung jawab utama, lalu cocokkan masing-masing dengan satu contoh pengalaman. Gunakan hasilnya untuk merapikan CV dan menyiapkan bahan wawancara. Dari sisi pelamar maupun HRD, proses menjadi lebih mudah ketika pengalaman yang ditulis, pekerjaan yang ditawarkan, dan kriteria penilaiannya sama-sama jelas."}
  ]$article$::jsonb,
  now()
FROM articles WHERE code = 'lamaran-kerja-dari-sudut-pandang-hrd'
ON CONFLICT (article_id, locale) DO NOTHING;

COMMIT;
