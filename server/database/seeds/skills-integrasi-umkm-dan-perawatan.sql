DO $$
BEGIN
  INSERT INTO schema_migrations (name) VALUES ('skills_integrasi_umkm_dan_perawatan_v1') ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN; END IF;

  INSERT INTO skills (skill_group, name)
  SELECT catalog.skill_group, skill.name
  FROM (VALUES
    ('Teknologi Informasi & Software', ARRAY[
      'System Integration & Webhook',
      'GraphQL Federation',
      'Event-Driven Architecture',
      'Domain-Driven Design (DDD)',
      'Mobile App Publishing (App Store & Play Store)',
      'Push Notification Integration (FCM / OneSignal)',
      'Payment Gateway Integration (Midtrans / Xendit)'
    ]),
    ('Pengujian Perangkat Lunak', ARRAY[
      'Test-Driven Development (TDD)',
      'Load & Stress Testing (k6 / Locust)',
      'User Acceptance Testing (UAT)',
      'Bug Tracking & Triage'
    ]),
    ('Basis Data', ARRAY[
      'Multi-Tenant Database Architecture',
      'Database Backup & Disaster Recovery'
    ]),
    ('Infrastruktur TI, Jaringan & Cloud', ARRAY[
      'Log Management (ELK Stack / Loki)',
      'Technical Support Tier 2/3',
      'Remote Desktop Troubleshooting (AnyDesk / TeamViewer)'
    ]),
    ('Keamanan Siber', ARRAY[
      'Container Security & Scanning',
      'Zero Trust Security'
    ]),
    ('Data, Analitik & AI', ARRAY[
      'Data Visualization Storytelling',
      'Cohort & Funnel Analysis',
      'A/B Testing & Experimentation Setup'
    ]),
    ('UI/UX & Desain Produk Digital', ARRAY[
      'Customer Journey Mapping'
    ]),
    ('Manajemen Produk & Proyek', ARRAY[
      'Product Roadmap Planning'
    ]),
    ('Ritel & Operasional Toko', ARRAY[
      'Pengelolaan POS Restoran (Esb / Olsera / Qasir)',
      'Penjaga Toko Frozen Food',
      'Penjaga Toko Alat Tulis Kantor (ATK)',
      'Penjaga Toko Perlengkapan Jahit & Benang',
      'Penjaga Toko Ban & Velg Mobil',
      'Penjaga Toko Helm & Aksesoris Motor'
    ]),
    ('Penjualan & Pengembangan Bisnis', ARRAY[
      'Manajemen Katalog & Harga B2B'
    ]),
    ('Hukum & Legal', ARRAY[
      'Pengurusan Izin PIRT & BPOM UMKM',
      'Pengurusan Sertifikasi Halal UMKM',
      'Pengurusan NIB & OSS RBA',
      'Pengurusan Pendaftaran Merek (HAKI)'
    ]),
    ('Operasional, Logistik & Rantai Pasok', ARRAY[
      'Ekspor Produk UMKM (Cross-Border)',
      'Pengemasan Kayu Standar ISPM 15'
    ]),
    ('Tukang, Pertukangan & Perbaikan Umum', ARRAY[
      'Perbaikan Mesin Espresso & Grinder Kopi',
      'Pemasangan Water Heater Tenaga Gas',
      'Pemasangan Tangga Putar & Railing Balkon',
      'Pembuatan Booth Kontainer / Gerobak Lipat'
    ]),
    ('Kuliner, Makanan & Minuman', ARRAY[
      'Kalibrasi Mesin Kopi & Suhu Air',
      'Peracikan Sirup & House Blend Kopi',
      'Pembuatan Gelato & Sorbet Buah',
      'Pembuatan Mie Tarik / Ramen Rumahan',
      'Pembuatan Bakpao & Mantou',
      'Pembuatan Sambal Kemasan Botol',
      'Pengasapan Ikan & Daging (Smoked Meat)'
    ]),
    ('Otomotif & Perawatan Kendaraan', ARRAY[
      'Pemasangan Kaca Film & Wrapping Mobil (Sticker)',
      'Perbaikan Velg Peyang & Cat Velg'
    ]),
    ('Kebersihan, Laundry & Sanitasi', ARRAY[
      'Pembersihan Kerak Kamar Mandi & Kloset',
      'Jasa Poles Lantai Marmer & Granit',
      'Jasa Cuci Toren & Sterilisasi UV'
    ]),
    ('Pertanian, Perkebunan & Peternakan', ARRAY[
      'Perawatan Tanaman Anggrek & Kaktus'
    ]),
    ('Perawatan Hewan Peliharaan & Akuarium', ARRAY[
      'Pembuatan Terrarium & Aquascape'
    ]),
    ('Perhotelan & Pariwisata', ARRAY[
      'Penjaga Villa & Pengaturan Check-In Tamu',
      'Pembersihan & Penataan Kamar Hotel (Room Attendant)'
    ]),
    ('Transportasi Darat & Kurir', ARRAY[
      'Pengantaran & Penjemputan Bandara (Airport Transfer)',
      'Supir Pribadi Fasih Bahasa Inggris'
    ]),
    ('Rumah Tangga, Pengasuhan & Perawatan Personal', ARRAY[
      'Pengasuh Anak Sekolah Dasar (Antar-Jemput & Les)',
      'Perawatan Lansia dengan Alat Bantu (Kursi Roda / Oksigen)',
      'Pembantu Rumah Tangga Khusus Dapur & Belanja',
      'Penjaga Rumah & Perawatan Taman'
    ])
  ) AS catalog(skill_group, names)
  CROSS JOIN LATERAL unnest(catalog.names) AS skill(name)
  WHERE NOT EXISTS (SELECT FROM skills AS existing WHERE lower(btrim(existing.name)) = lower(skill.name))
  ON CONFLICT (skill_group, name) DO NOTHING;
END $$;
