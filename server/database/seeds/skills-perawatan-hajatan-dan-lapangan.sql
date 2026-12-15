DO $$
BEGIN
  INSERT INTO schema_migrations (name) VALUES ('skills_perawatan_hajatan_dan_lapangan_v1') ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN; END IF;

  INSERT INTO skills (skill_group, name)
  SELECT catalog.skill_group, skill.name
  FROM (VALUES
    ('Terapi Tradisional & Komplementer', ARRAY[
      'Pijat Tradisional & Urut',
      'Totok Wajah & Akupunktur',
      'Terapi Bekam Basah & Kering',
      'Racik Obat Herbal / Sinshe'
    ]),
    ('Kesehatan & Medis', ARRAY[
      'Perawatan Ibu Hamil (Prenatal Care)',
      'Pendamping Persalinan (Doula)',
      'Kasir Apotek & Klinik Pratama',
      'Admin Pendaftaran Pasien Klinik',
      'Pembersihan & Sterilisasi Alat Medis Ringan'
    ]),
    ('Kuliner, Makanan & Minuman', ARRAY[
      'Pembuatan Jamu Gendong & Instan',
      'Pencucian Alat Pesta & Katering',
      'Pramusaji Hajatan / Sinoman'
    ]),
    ('Rumah Tangga, Pengasuhan & Perawatan Personal', ARRAY[
      'Pembuatan MPASI Bayi & Balita',
      'Penjaga Penitipan Anak (Daycare)'
    ]),
    ('Pendidikan & Pelatihan', ARRAY[
      'Guru Les Baca Tulis Hitung (Calistung)',
      'Guru Les Bahasa Inggris Anak',
      'Pendamping Tugas Sekolah (PR)'
    ]),
    ('Infrastruktur TI, Jaringan & Cloud', ARRAY[
      'Penjaga Warnet & Rental PS',
      'Teknisi Instalasi Game & Software'
    ]),
    ('Tukang, Pertukangan & Perbaikan Umum', ARRAY[
      'Teknisi CCTV & Alarm Keamanan',
      'Pemasangan Wallpaper & Stiker Kaca',
      'Pemasangan Karpet & Rumput Sintetis',
      'Tukang Sumur Bor & Pompa Jetpump',
      'Reparasi Payung & Koper',
      'Reparasi Kompor & Regulator Gas',
      'Reparasi Kipas Angin & Setrika',
      'Pengasahan Pisau & Gunting',
      'Tukang Patri & Solder'
    ]),
    ('Kebersihan, Laundry & Sanitasi', ARRAY[
      'Pembersihan Kaca & Fasad Bangunan',
      'Tukang Bersih-Bersih Pindahan Rumah'
    ]),
    ('Operasional, Logistik & Rantai Pasok', ARRAY[
      'Jasa Pengepakan Barang Pindahan'
    ]),
    ('Transportasi Darat & Kurir', ARRAY[
      'Pengemudi Mobil Box Engkel',
      'Pengemudi Motor Roda Tiga (Viar/Tossa)',
      'Pengantaran Obat ke Rumah Pasien'
    ]),
    ('Keamanan & Pengamanan', ARRAY[
      'Penjaga Loket Tiket & Parkir'
    ]),
    ('Seni, Hiburan & Event', ARRAY[
      'Penjaga Wahana Permainan',
      'Badut & Penghibur Acara Anak',
      'Sulap & Hiburan Ulang Tahun',
      'Sewa & Pemasangan Tenda Hajatan',
      'Sewa & Penataan Alat Pesta / Kursi'
    ]),
    ('Kerajinan & Produk Buatan Tangan', ARRAY[
      'Pembuatan Parsel Buah & Lebaran',
      'Pembuatan Mahar & Seserahan Nikah'
    ]),
    ('Perawatan Diri, Kecantikan & Spa', ARRAY[
      'Rias Pengantin Adat & Modern'
    ]),
    ('Garmen, Jahit & Tekstil', ARRAY[
      'Sewa & Perawatan Kebaya / Gaun Pengantin',
      'Pembuatan Baju Adat & Kostum'
    ]),
    ('Lingkungan & Pengelolaan Limbah', ARRAY[
      'Pengumpulan & Sortir Barang Rongsok / Daur Ulang'
    ]),
    ('Pertanian, Perkebunan & Peternakan', ARRAY[
      'Penjaga Timbangan Sawit / Hasil Bumi',
      'Pengeringan & Penjemuran Hasil Pertanian',
      'Pembuatan Pakan Ternak / Pelet',
      'Penjaga Kandang Ayam / Bebek'
    ]),
    ('Perikanan & Budidaya Perairan', ARRAY[
      'Pembersihan & Pemeliharaan Kolam Lele'
    ]),
    ('Ritel & Operasional Toko', ARRAY[
      'Penjaga Toko Pakan Ternak & Burung',
      'Penjaga Toko Pupuk & Alat Pertanian',
      'Penjaga Toko Alat Pancing',
      'Penjaga Toko Perlengkapan Olahraga'
    ])
  ) AS catalog(skill_group, names)
  CROSS JOIN LATERAL unnest(catalog.names) AS skill(name)
  WHERE NOT EXISTS (SELECT FROM skills AS existing WHERE lower(btrim(existing.name)) = lower(skill.name))
  ON CONFLICT (skill_group, name) DO NOTHING;
END $$;
