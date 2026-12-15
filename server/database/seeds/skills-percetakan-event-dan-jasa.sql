DO $$
BEGIN
  INSERT INTO schema_migrations (name) VALUES ('skills_percetakan_event_dan_jasa_v1') ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN; END IF;

  INSERT INTO skills (skill_group, name)
  SELECT catalog.skill_group, skill.name
  FROM (VALUES
    ('Desain, Kreatif & Media', ARRAY[
      'Desain Percetakan (Pre-press)',
      'Pengoperasian Mesin Fotokopi & Cetak',
      'Sablon Manual & DTF',
      'Penjilidan & Laminating',
      'Fotografi Pernikahan & Acara',
      'Editing Foto Lightroom',
      'Operator Drone'
    ]),
    ('Transportasi & Otomotif', ARRAY[
      'Pemasangan Stiker & Kaca Film',
      'Servis Motor (Mekanik Roda Dua)',
      'Tambal Ban & Spooring Balancing',
      'Cuci Mobil & Motor (Detailing)',
      'Poles Bodi Kendaraan',
      'Montir Diesel',
      'Kurir Instan (Gojek/Grab/Lalamove)',
      'Supir Pribadi (Private Driver)',
      'Supir Truk / Logistik'
    ]),
    ('Operasional, Logistik & Rantai Pasok', ARRAY[
      'Pengoperasian Forklift',
      'Pengemasan Ekspor (Crating)'
    ]),
    ('Konstruksi, Properti & Arsitektur', ARRAY[
      'Pengoperasian Alat Berat (Excavator/Crane)'
    ]),
    ('Tukang, Pertukangan & Perbaikan Umum', ARRAY[
      'Operator Jahit Konveksi',
      'Pemotongan Bahan Kain (Cutting)',
      'Quality Control Garmen',
      'Bordir Komputer',
      'Tukang Ukir & Furnitur',
      'Finishing Kayu (Plitur/Duco)'
    ]),
    ('Ritel, F&B & Perhotelan', ARRAY[
      'Pramuniaga / SPG & SPB'
    ]),
    ('Seni, Hiburan & Event', ARRAY[
      'Penjaga Stand / Booth Pameran',
      'Master of Ceremony (MC)',
      'Event Organizer (EO)',
      'Tata Suara (Sound System)',
      'Tata Cahaya (Lighting)',
      'Dekorasi Acara & Pernikahan',
      'Florist (Merangkai Bunga)'
    ]),
    ('Komunikasi & Kemampuan Umum', ARRAY[
      'Penerjemah (Translator)',
      'Juru Bahasa Isyarat'
    ]),
    ('Pemasaran & Komunikasi', ARRAY[
      'Penulis Artikel SEO',
      'Admin Media Sosial',
      'Pengelolaan Iklan Baris'
    ]),
    ('Layanan Pelanggan', ARRAY[
      'Admin WhatsApp CS'
    ]),
    ('Administrasi & Perkantoran', ARRAY[
      'Verifikasi Data Lapangan (Surveyor)'
    ]),
    ('Perbankan & Jasa Finansial', ARRAY[
      'Penagihan Lapangan (Debt Collector)'
    ]),
    ('Keamanan & Kebersihan', ARRAY[
      'Pengawal Pribadi (Bodyguard)',
      'Perawatan Kolam Renang',
      'Pembasmian Hama (Pest Control)',
      'Pembersihan Kaca Gedung (Gondola)'
    ]),
    ('Perawatan Diri, Kecantikan & Kebugaran', ARRAY[
      'Terapis Pijat Bayi',
      'Bekam & Akupresur',
      'Pelatih Kebugaran (Personal Trainer)',
      'Instruktur Senam / Yoga',
      'Pelatih Renang'
    ]),
    ('Pendidikan & Pelatihan', ARRAY[
      'Guru Mengaji',
      'Guru Les Privat SD-SMA',
      'Guru Musik / Vokal'
    ]),
    ('Sosial, Keagamaan & Non-Profit', ARRAY[
      'Pengurus Jenazah'
    ])
  ) AS catalog(skill_group, names)
  CROSS JOIN LATERAL unnest(catalog.names) AS skill(name)
  WHERE NOT EXISTS (SELECT FROM skills AS existing WHERE lower(btrim(existing.name)) = lower(skill.name))
  ON CONFLICT (skill_group, name) DO NOTHING;
END $$;
