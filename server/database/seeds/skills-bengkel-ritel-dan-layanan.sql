DO $$
BEGIN
  INSERT INTO schema_migrations (name) VALUES ('skills_bengkel_ritel_dan_layanan_v1') ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN; END IF;

  INSERT INTO skills (skill_group, name)
  SELECT catalog.skill_group, skill.name
  FROM (VALUES
    ('Manufaktur, Produksi & Teknik', ARRAY[
      'Tukang Bubut & Frais Manual'
    ]),
    ('Tukang, Pertukangan & Perbaikan Umum', ARRAY[
      'Pengelasan Argon / TIG',
      'Pengelasan Aluminium & Stainless',
      'Pembuatan Teralis & Pintu Besi',
      'Pemasangan Atap Spandek & Genteng',
      'Pemasangan Partisi & Kaca Tempered',
      'Pemasangan Wallpaper & Vinyl Lantai',
      'Pemasangan Kitchen Set & Lemari Custom',
      'Perbaikan Kulkas & Freezer Showcase',
      'Perbaikan Mesin Jahit',
      'Perbaikan Kompor Gas & Water Heater'
    ]),
    ('Otomotif & Perawatan Kendaraan', ARRAY[
      'Perbaikan Sepeda & Sepeda Listrik',
      'Tambal Tubeless & Ganti Oli'
    ]),
    ('Kebersihan, Laundry & Sanitasi', ARRAY[
      'Pencucian Karpet Masjid & Kantor',
      'Pencucian Sofa & Kasur (Hydro Vacuum)',
      'Jasa Setrika Keliling / Harian',
      'Penjaga Laundry Koin',
      'Pengeringan & Pelipatan Pakaian'
    ]),
    ('Kuliner, Makanan & Minuman', ARRAY[
      'Pembuatan Nasi Box & Tumpeng',
      'Pengolahan Katering Harian / Rantangan',
      'Pembuatan Dimsum & Frozen Snack',
      'Pembuatan Es Krim & Gelato Rumahan',
      'Pengemasan Vacuum Sealer'
    ]),
    ('Ritel & Operasional Toko', ARRAY[
      'Penjaga Stand Bazar / Car Free Day',
      'Kasir SPBU / Operator Pom Bensin',
      'Penjaga Toko Vape / Rokok Elektrik',
      'Penjaga Toko Perlengkapan Bayi',
      'Penjaga Toko Kosmetik & Skincare',
      'Penjaga Toko Pakaian / Distro',
      'Penjaga Toko Sepatu & Tas',
      'Penjaga Toko Emas & Perhiasan',
      'Penjaga Warung Sembako / Agen BRILink'
    ]),
    ('Operasional, Logistik & Rantai Pasok', ARRAY[
      'Penjaga Gudang Online Shop',
      'Operator Agen Pengiriman (JNE/J&T/SiCepat)',
      'Pemilahan Paket Ekspedisi (Sorter)',
      'Bongkar Muat Kontainer / Truk'
    ]),
    ('E-commerce & Marketplace', ARRAY[
      'Pengecekan Resi & Retur Marketplace'
    ]),
    ('Administrasi & Perkantoran', ARRAY[
      'Pengarsipan Faktur & Surat Jalan',
      'Input Data Penjualan Harian'
    ]),
    ('Akuntansi, Keuangan & Perpajakan', ARRAY[
      'Penagihan Piutang via Telepon / WA'
    ]),
    ('Perikanan & Budidaya Perairan', ARRAY[
      'Penjaga Tambak Ikan / Udang',
      'Pembersihan Kolam & Ganti Air'
    ]),
    ('Perawatan Hewan Peliharaan & Akuarium', ARRAY[
      'Perawatan Burung Kicau / Unggas Hias',
      'Pengasuh Hewan Peliharaan (Pet Sitter)',
      'Antar-Jemput Hewan (Pet Transport)'
    ]),
    ('Pendidikan & Pelatihan', ARRAY[
      'Guru Tari / Seni Lukis Anak',
      'Penjaga Perpustakaan / Taman Bacaan'
    ]),
    ('Olahraga & Kebugaran', ARRAY[
      'Pelatih Bela Diri / Futsal'
    ]),
    ('Sosial, Keagamaan & Non-Profit', ARRAY[
      'Relawan & Pendamping Kegiatan Sosial'
    ]),
    ('Layanan Pelanggan', ARRAY[
      'Survey Kepuasan Pelanggan'
    ])
  ) AS catalog(skill_group, names)
  CROSS JOIN LATERAL unnest(catalog.names) AS skill(name)
  WHERE NOT EXISTS (SELECT FROM skills AS existing WHERE lower(btrim(existing.name)) = lower(skill.name))
  ON CONFLICT (skill_group, name) DO NOTHING;
END $$;
