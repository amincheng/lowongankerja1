DO $$
BEGIN
  INSERT INTO schema_migrations (name) VALUES ('skills_properti_kuliner_dan_jasa_v1') ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN; END IF;

  INSERT INTO skills (skill_group, name)
  SELECT catalog.skill_group, skill.name
  FROM (VALUES
    ('Konstruksi, Properti & Arsitektur', ARRAY[
      'Penjaga Kos / Indekos',
      'Pengelolaan Properti Sewa',
      'Agen Properti',
      'Survei Lokasi Properti'
    ]),
    ('Kesehatan & Medis', ARRAY[
      'Resepsionis Klinik / Apotek',
      'Asisten Apoteker',
      'Peracikan Obat',
      'Perawatan Ibu Melahirkan (Nifas)',
      'Perawatan Pasca Operasi',
      'Bekam & Terapi Herbal'
    ]),
    ('Ritel, F&B & Perhotelan', ARRAY[
      'Penjaga Toko Kelontong',
      'Penjaga Konter Pulsa & Aksesoris HP',
      'Pembuatan Roti & Kue Kering',
      'Dekorasi Kue (Cake Decorating)',
      'Pembuatan Kopi Manual Brew',
      'Racik Minuman Kekinian (Boba/Tea)',
      'Juru Masak Nasi Padang / Warteg',
      'Pembuatan Bakso & Mie',
      'Pembuatan Sambal & Bumbu Jadi',
      'Pengolahan Frozen Food',
      'Pemandu Wisata (Tour Guide)',
      'Pengaturan Paket Wisata',
      'Reservasi Tiket & Hotel',
      'Bellboy / Porter Hotel',
      'Steward / Pencuci Piring',
      'Kasir Restoran / Kafe',
      'Waiter / Waitress',
      'Penjaga Toko Bangunan',
      'Kasir Minimarket',
      'Pramuniaga Apotek'
    ]),
    ('Teknologi Informasi & Software', ARRAY[
      'Teknisi Servis HP & Laptop',
      'Pemasangan WiFi & Jaringan Lokal',
      'Operator Warnet / Game Center'
    ]),
    ('Transportasi & Otomotif', ARRAY[
      'Pengantaran Pesanan Makanan'
    ]),
    ('Rumah Tangga, Pengasuhan & Perawatan Personal', ARRAY[
      'Penjaga Anak Berkebutuhan Khusus',
      'Tukang Taman & Pemotong Rumput'
    ]),
    ('Perawatan Diri, Kecantikan & Kebugaran', ARRAY[
      'Perawatan Kuku (Manicure & Pedicure)',
      'Sulam Alis & Bibir'
    ]),
    ('Tukang, Pertukangan & Perbaikan Umum', ARRAY[
      'Penjahit Tas & Sepatu (Sol)',
      'Pengrajin Kulit',
      'Teknisi Panel Surya',
      'Pemasangan CCTV & Smart Home',
      'Sedot WC & Saluran Mampet'
    ]),
    ('Desain, Kreatif & Media', ARRAY[
      'Anyaman & Kerajinan Tangan',
      'Pembuatan Buket Uang & Snack',
      'Pengemasan Kado & Hampers',
      'Foto & Video Produk Katalog'
    ]),
    ('Operasional, Logistik & Rantai Pasok', ARRAY[
      'Penjaga Gudang Harian',
      'Sortir & Grading Barang'
    ]),
    ('Manufaktur, Produksi & Teknik', ARRAY[
      'Helper Produksi / Packing Pabrik',
      'Pengoperasian Mesin Bubut / CNC'
    ]),
    ('Keamanan & Kebersihan', ARRAY[
      'Pembersihan Toren Air'
    ]),
    ('Pemasaran & Komunikasi', ARRAY[
      'Pengisian Data Marketplace'
    ])
  ) AS catalog(skill_group, names)
  CROSS JOIN LATERAL unnest(catalog.names) AS skill(name)
  WHERE NOT EXISTS (SELECT FROM skills AS existing WHERE lower(btrim(existing.name)) = lower(skill.name))
  ON CONFLICT (skill_group, name) DO NOTHING;
END $$;
