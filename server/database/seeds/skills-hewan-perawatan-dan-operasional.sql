DO $$
BEGIN
  INSERT INTO schema_migrations (name) VALUES ('skills_hewan_perawatan_dan_operasional_v1') ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN; END IF;

  INSERT INTO skills (skill_group, name)
  SELECT catalog.skill_group, skill.name
  FROM (VALUES
    ('Perawatan Hewan Peliharaan & Akuarium', ARRAY[
      'Grooming Hewan (Anjing & Kucing)',
      'Penjaga Pet Shop',
      'Perawatan Akuarium & Kolam Ikan Hias',
      'Pelatih Hewan Peliharaan'
    ]),
    ('Kesehatan & Medis', ARRAY[
      'Penjaga Apotek & Toko Obat',
      'Terapis Wicara',
      'Terapis Okupasi',
      'Refraksionis Optisien (Toko Kacamata)',
      'Teknisi Gigi (Dental Lab)',
      'Pendamping Pasien Rumah Sakit'
    ]),
    ('Rumah Tangga, Pengasuhan & Perawatan Personal', ARRAY[
      'Perawat Lansia Tinggal Dalam (Live-in Caregiver)'
    ]),
    ('Ritel, F&B & Perhotelan', ARRAY[
      'Juru Masak Diet & Sehat',
      'Pembuatan Jamu & Minuman Herbal',
      'Pengolahan Kopi (Roasting & Cupping)',
      'Pembuatan Tahu & Tempe',
      'Pembuatan Kerupuk & Camilan Kemasan',
      'Penjaga Stand Makanan / Booth Minuman',
      'Pelayan Warung Kopi / Angkringan',
      'Valet Parking'
    ]),
    ('Keamanan & Kebersihan', ARRAY[
      'Pembersih Sepatu & Tas (Shoes Care)',
      'Laundry Kiloan & Satuan',
      'Laundry Karpet & Sofa',
      'Pembersihan Ruangan Pasca Renovasi',
      'Penjaga Parkir / Juru Parkir',
      'Pengelolaan Bank Sampah & Daur Ulang'
    ]),
    ('Operasional, Logistik & Rantai Pasok', ARRAY[
      'Pembantu Umum (General Helper)',
      'Kuli Angkut / Porter Pasar',
      'Pengecekan Barang Retur',
      'Administrasi Ekspedisi & Resi',
      'Penginputan Data Stok Harian'
    ]),
    ('Tukang, Pertukangan & Perbaikan Umum', ARRAY[
      'Tukang Bangunan Harian (Kenek)',
      'Pemasangan Pagar & Teralis',
      'Tukang Gorden & Wallpaper',
      'Tukang Sofa & Jok Mobil',
      'Teknisi Kulkas & Mesin Cuci',
      'Teknisi Parabola & Antena TV',
      'Teknisi Mesin Fotokopi'
    ]),
    ('Teknologi Informasi & Software', ARRAY[
      'Teknisi Jaringan Fiber Optik',
      'Penarik Kabel & Tiang Internet'
    ]),
    ('Manufaktur, Produksi & Teknik', ARRAY[
      'Operator Mesin Jahit High-Speed',
      'Operator Mesin Sablon Otomatis',
      'Operator Mesin Kemasan (Packaging)'
    ]),
    ('Transportasi & Otomotif', ARRAY[
      'Pengemudi Ojek / Kurir Motor',
      'Pengemudi Mobil Box / Pick Up',
      'Anak Buah Kapal (ABK)',
      'Nakhoda Kapal Lokal'
    ]),
    ('Pertanian, Perikanan & Pertambangan', ARRAY[
      'Pengemudi Alat Berat Tambang',
      'Pengolahan Hasil Laut & Ikan Asin',
      'Penyadapan Karet & Panen Sawit',
      'Budidaya Jamur Tiram',
      'Budidaya Lebah Madu',
      'Budidaya Burung Walet',
      'Penjaga Tambak Udang & Bandeng'
    ])
  ) AS catalog(skill_group, names)
  CROSS JOIN LATERAL unnest(catalog.names) AS skill(name)
  WHERE NOT EXISTS (SELECT FROM skills AS existing WHERE lower(btrim(existing.name)) = lower(skill.name))
  ON CONFLICT (skill_group, name) DO NOTHING;
END $$;
