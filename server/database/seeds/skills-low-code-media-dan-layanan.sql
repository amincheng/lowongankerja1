DO $$
BEGIN
  INSERT INTO schema_migrations (name) VALUES ('skills_low_code_media_dan_layanan_v1') ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN; END IF;

  INSERT INTO skills (skill_group, name)
  SELECT catalog.skill_group, skill.name
  FROM (VALUES
    ('Low-Code, No-Code & Otomasi', ARRAY[
      'Low-Code / No-Code Development',
      'Bubble.io',
      'Webflow',
      'Framer',
      'Retool',
      'AppSheet',
      'Microsoft Power Automate',
      'Microsoft Power Apps'
    ]),
    ('Administrasi & Perkantoran', ARRAY[
      'Microsoft SharePoint',
      'Notion Workspace Management'
    ]),
    ('Manajemen Produk & Proyek', ARRAY[
      'Trello & Asana',
      'Jira Administration',
      'Confluence'
    ]),
    ('Pengujian Perangkat Lunak', ARRAY[
      'Postman & API Testing',
      'JMeter & Load Testing',
      'Cypress',
      'Appium',
      'Unit Testing'
    ]),
    ('Teknologi Informasi & Software', ARRAY[
      'Clean Architecture',
      'System Design'
    ]),
    ('Basis Data', ARRAY[
      'Database Indexing & Optimization',
      'Oracle Database',
      'MariaDB',
      'DynamoDB',
      'SQLite',
      'Data Migration'
    ]),
    ('Data, Analitik & AI', ARRAY[
      'Data Pipeline Monitoring',
      'PyTorch',
      'TensorFlow',
      'Scikit-Learn',
      'OpenCV',
      'Speech-to-Text & TTS Integration',
      'Fine-Tuning Stable Diffusion / Flux',
      'ComfyUI'
    ]),
    ('Fotografi, Video & Produksi Konten', ARRAY[
      'Audio Editing (Audacity / Adobe Audition)',
      'Podcast Production',
      'Subtitle & Closed Captioning',
      'Transkripsi Audio & Video',
      'Operasional Live Studio & Lighting',
      'Pembuatan Konten YouTube Shorts'
    ]),
    ('Bahasa & Penerjemahan', ARRAY[
      'Terjemahan Tersumpah (Sworn Translation)'
    ]),
    ('Pemasaran & Komunikasi', ARRAY[
      'Penulisan Copywriting Iklan (FB/TikTok Ads)',
      'Pembuatan Landing Page Konversi',
      'Optimasi Kecepatan Website (PageSpeed)',
      'Manajemen Google Business Profile (Maps)'
    ]),
    ('E-commerce & Marketplace', ARRAY[
      'Manajemen Review & Rating Toko Online',
      'Moderator Live Streaming'
    ]),
    ('Desain, Kreatif & Media', ARRAY[
      'Desain Kemasan & Label Produk',
      'Pembuatan Mockup Produk'
    ]),
    ('Percetakan & Sablon', ARRAY[
      'Cetak Sablon Polyflex & DTG'
    ]),
    ('Tukang, Pertukangan & Perbaikan Umum', ARRAY[
      'Pemasangan Wallpaper Stiker & Wallpanel WPC',
      'Pemasangan Plafon PVC',
      'Pemasangan Lantai Parket & SPC',
      'Pembuatan Kanopi Kaca & Polycarbonate',
      'Perbaikan Pintu Kaca & Floor Hinge',
      'Pembuatan Kolam Minimalis & Air Mancur',
      'Perakitan Furnitur Knock-Down (IKEA/Informa)'
    ]),
    ('Kebersihan, Laundry & Sanitasi', ARRAY[
      'Pembersihan Kaca Ketinggian (Rope Access)',
      'Pengurasan Kolam Renang & Penjernihan Air'
    ]),
    ('Pertanian, Perkebunan & Peternakan', ARRAY[
      'Perawatan Rumput Taman & Bonsai'
    ]),
    ('Ritel & Operasional Toko', ARRAY[
      'Penjaga Toko Keramik & Sanitasi',
      'Penjaga Toko Meubel / Furnitur'
    ]),
    ('Operasional, Logistik & Rantai Pasok', ARRAY[
      'Pengemasan Barang Elektronik & Pecah Belah',
      'Pengiriman Barang Antar Pulau (Ekspedisi Laut/Udara)',
      'Pengurusan Dokumen Kiriman & Manifest',
      'Penjaga Gudang Pendingin (Cold Storage)',
      'Pengelolaan Stok Barang Beku'
    ]),
    ('Kuliner, Makanan & Minuman', ARRAY[
      'Pemotongan Daging Sapi / Kambing (Butcher)',
      'Pembuatan Bakso Urat & Sosis Rumahan',
      'Pembuatan Siomay & Batagor',
      'Pembuatan Bubur Ayam & Lontong Sayur',
      'Pembuatan Gado-Gado & Pecel',
      'Pembuatan Nasi Uduk & Nasi Kuning',
      'Penjaga Angkringan Malam',
      'Penjaga Kios Buah Potong & Rujak'
    ]),
    ('Rumah Tangga, Pengasuhan & Perawatan Personal', ARRAY[
      'Pengasuh Anak Kembar',
      'Pendamping Lansia Demensia / Stroke',
      'Pembantu Rumah Tangga Khusus Cuci & Setrika',
      'Pembantu Rumah Tangga Menginap (Stay-In)'
    ]),
    ('Kesehatan & Medis', ARRAY[
      'Pemijatan Laktasi / Ibu Menyusui',
      'Perawatan Tali Pusat Bayi Baru Lahir'
    ]),
    ('Konstruksi, Properti & Arsitektur', ARRAY[
      'Penjaga Kost Putri / Putra',
      'Pengelolaan Tagihan Listrik & Air Kost'
    ])
  ) AS catalog(skill_group, names)
  CROSS JOIN LATERAL unnest(catalog.names) AS skill(name)
  WHERE NOT EXISTS (SELECT FROM skills AS existing WHERE lower(btrim(existing.name)) = lower(skill.name))
  ON CONFLICT (skill_group, name) DO NOTHING;
END $$;
