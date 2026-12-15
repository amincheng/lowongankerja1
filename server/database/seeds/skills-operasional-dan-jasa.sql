DO $$
BEGIN
  INSERT INTO schema_migrations (name) VALUES ('skills_operasional_dan_jasa_v1') ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN; END IF;

  INSERT INTO skills (skill_group, name)
  SELECT catalog.skill_group, skill.name
  FROM (VALUES
    ('Ritel, F&B & Perhotelan', ARRAY[
      'Kasir',
      'Pelayanan Pelanggan Langsung',
      'Penataan Barang (Display)',
      'Pengemasan Produk (Packing)',
      'Pengelolaan Kas Harian',
      'Pencatatan Penjualan Manual',
      'Perhitungan Kembalian',
      'Pengecekan Kualitas Barang',
      'Kebersihan Area Toko',
      'Persiapan Bahan Makanan (Food Prep)',
      'Memasak Masakan Nusantara',
      'Memasak Masakan Chinese',
      'Memasak Masakan Western',
      'Penggorengan & Pemanggangan',
      'Penyajian Makanan (Plating)',
      'Pengemasan Makanan',
      'Manajemen Bahan Baku',
      'Pembuatan Minuman Tradisional',
      'Kue Basah & Jajanan Pasar'
    ]),
    ('Perawatan Diri, Kecantikan & Kebugaran', ARRAY[
      'Potong Rambut (Barber)',
      'Creambath & Hair Spa',
      'Pewarnaan Rambut',
      'Makeup Artist (MUA)',
      'Nail Art',
      'Eyelash Extension',
      'Perawatan Wajah (Facial)',
      'Pijat Refleksi',
      'Terapi Spa'
    ]),
    ('Tukang, Pertukangan & Perbaikan Umum', ARRAY[
      'Menjahit Pakaian',
      'Pembuatan Pola Baju',
      'Obras & Neci',
      'Permak Pakaian',
      'Tukang Batu',
      'Tukang Kayu',
      'Tukang Cat',
      'Pemasangan Keramik',
      'Pemasangan Plafon (Gypsum)',
      'Pengelasan (Welding)',
      'Tukang Besi',
      'Pemasangan Baja Ringan',
      'Pemasangan Kanopi',
      'Instalasi Listrik Rumah Tangga',
      'Perbaikan Pipa & Sanitasi (Plumbing)',
      'Servis AC (Pencucian & Isi Freon)',
      'Perbaikan Pompa Air',
      'Perbaikan Elektronik Rumah Tangga',
      'Tukang Kunci'
    ]),
    ('Keamanan & Kebersihan', ARRAY[
      'Setrika Uap',
      'Pencucian Pakaian (Laundry)',
      'Pengelolaan Kimia Laundry',
      'Satpam / Keamanan (Gada Pratama)',
      'Pengaturan Lalu Lintas Area',
      'Patroli Keamanan',
      'Pengoperasian CCTV',
      'Office Boy / Office Girl (OB/OG)',
      'Cleaning Service',
      'Pengelolaan Sampah'
    ]),
    ('Rumah Tangga, Pengasuhan & Perawatan Personal', ARRAY[
      'Kebersihan Rumah',
      'Mencuci & Menyetrika',
      'Belanja Kebutuhan Harian',
      'Memasak Harian Keluarga',
      'Merawat Taman & Tanaman Hias',
      'Perawatan Hewan Peliharaan',
      'Pengasuhan Bayi (Babysitter)',
      'Pengasuhan Anak (Nanny)',
      'Pendampingan Belajar Anak',
      'Perawatan Lansia (Caregiver)',
      'Pertolongan Pertama pada Anak'
    ]),
    ('Transportasi & Otomotif', ARRAY[
      'Mengemudi Mobil Manual',
      'Mengemudi Mobil Matic',
      'Penguasaan Rute Lokal',
      'Navigasi Google Maps & Waze',
      'Pengiriman Barang (Kurir)',
      'SIM B1',
      'SIM B2',
      'SIM C'
    ]),
    ('Operasional, Logistik & Rantai Pasok', ARRAY[
      'Bongkar Muat Barang'
    ]),
    ('Pemasaran & Komunikasi', ARRAY[
      'Pengelolaan Toko Shopee',
      'Pengelolaan Toko Tokopedia',
      'Pengelolaan TikTok Shop',
      'Optimasi Judul & Deskripsi Produk',
      'Live Streaming Penjualan (Host Live)',
      'Admin Chat Marketplace',
      'Pengelolaan Promo & Voucher',
      'Pemrosesan Pesanan Online',
      'Manajemen Komunitas WhatsApp/Telegram'
    ]),
    ('Desain, Kreatif & Media', ARRAY[
      'Pembuatan Konten TikTok',
      'Pembuatan Konten Reels',
      'Editing Video CapCut',
      'Penulisan Skrip Konten',
      'Voice Over',
      'Fotografi Produk dengan HP'
    ]),
    ('Pertanian, Perikanan & Pertambangan', ARRAY[
      'Perawatan Tanaman Pangan',
      'Pemupukan & Penyiraman',
      'Pemanenan Hasil Kebun',
      'Pemberian Pakan Ternak',
      'Pembersihan Kandang',
      'Budidaya Ikan Air Tawar (Lele/Nila)',
      'Budidaya Hidroponik'
    ])
  ) AS catalog(skill_group, names)
  CROSS JOIN LATERAL unnest(catalog.names) AS skill(name)
  WHERE NOT EXISTS (SELECT FROM skills AS existing WHERE lower(btrim(existing.name)) = lower(skill.name))
  ON CONFLICT (skill_group, name) DO NOTHING;
END $$;
