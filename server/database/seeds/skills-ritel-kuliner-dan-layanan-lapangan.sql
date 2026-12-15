DO $$
BEGIN
  INSERT INTO schema_migrations (name) VALUES ('skills_ritel_kuliner_dan_layanan_lapangan_v1') ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN; END IF;

  INSERT INTO skills (skill_group, name)
  SELECT catalog.skill_group, skill.name
  FROM (VALUES
    ('Perbankan & Jasa Finansial', ARRAY[
      'Kasir Koperasi / BMT',
      'Penaksir Gadai & Perhiasan',
      'Survei Kelayakan Kredit Mikro',
      'Penagihan Angsuran (Kolektor)'
    ]),
    ('Operasional, Logistik & Rantai Pasok', ARRAY[
      'Admin Gudang & Nota',
      'Pengemasan Produk Rumahan (Repacking)',
      'Pemasangan Label & Barcode',
      'Petugas Pengantar Surat / Dokumen'
    ]),
    ('Akuntansi, Keuangan & Perpajakan', ARRAY[
      'Pencatatan Kasbon & Piutang'
    ]),
    ('Manufaktur, Produksi & Teknik', ARRAY[
      'Penyortiran Bahan Baku',
      'Perakitan Komponen Sederhana'
    ]),
    ('Ritel & Operasional Toko', ARRAY[
      'Penjaga Toko Oleh-Oleh',
      'Penjaga Toko ATK & Fotokopi',
      'Penjaga Toko Bunga / Florist',
      'Penjaga Toko Buah & Sayur',
      'Penjaga Toko Daging / Ayam Potong',
      'Penjaga Toko Ikan Segar',
      'Penjaga Kios / Lapak Pasar'
    ]),
    ('Kuliner, Makanan & Minuman', ARRAY[
      'Pembersihan & Pemotongan Ikan/Ayam',
      'Pengolahan Bumbu Halus & Rempah',
      'Pembuatan Tempe Mendoan & Gorengan',
      'Pembuatan Roti Manis & Donat',
      'Pembuatan Kue Tart & Bolu',
      'Penyajian Kopi & Teh (Kedai)',
      'Penjaga Warkop / Burjo',
      'Asisten Koki (Commis / Helper Dapur)',
      'Pencuci Alat Makan & Dapur (Dishwasher)'
    ]),
    ('Seni, Hiburan & Event', ARRAY[
      'Penjaga Area Bermain Anak (Playground)'
    ]),
    ('Sosial, Keagamaan & Non-Profit', ARRAY[
      'Penjaga Tempat Ibadah / Marbot'
    ]),
    ('Keamanan & Pengamanan', ARRAY[
      'Penjaga Sekolah / Penjaga Malam',
      'Pengatur Parkir / Juru Parkir Ruko'
    ]),
    ('Kebersihan, Laundry & Sanitasi', ARRAY[
      'Penjaga Toilet Umum',
      'Petugas Kebersihan Lingkungan (RT/RW/Kompleks)',
      'Pembersihan Saluran Air / Got'
    ]),
    ('Pertanian, Perkebunan & Peternakan', ARRAY[
      'Pemangkasan Pohon & Ranting'
    ]),
    ('Perhotelan & Pariwisata', ARRAY[
      'Penjaga Villa / Homestay',
      'Pengelola Penginapan / Guest House',
      'Resepsionis Penginapan / Kost Eksklusif'
    ]),
    ('Administrasi & Perkantoran', ARRAY[
      'Asisten Pribadi (Personal Assistant)'
    ]),
    ('Rumah Tangga, Pengasuhan & Perawatan Personal', ARRAY[
      'Pengawalan Anak Sekolah (Antar-Jemput)',
      'Pendamping Belanja Lansia'
    ]),
    ('Konstruksi, Properti & Arsitektur', ARRAY[
      'Pembaca Meteran Air / Listrik'
    ]),
    ('E-commerce & Marketplace', ARRAY[
      'Admin Order WhatsApp',
      'Admin Marketplace & Live Chat',
      'Upload Produk & Update Stok',
      'Pembuatan Katalog Produk Sederhana'
    ]),
    ('Desain, Kreatif & Media', ARRAY[
      'Desain Poster Promo Canva'
    ]),
    ('Fotografi, Video & Produksi Konten', ARRAY[
      'Pengeditan Foto Produk Sederhana',
      'Pembuatan Video Promosi Singkat'
    ])
  ) AS catalog(skill_group, names)
  CROSS JOIN LATERAL unnest(catalog.names) AS skill(name)
  WHERE NOT EXISTS (SELECT FROM skills AS existing WHERE lower(btrim(existing.name)) = lower(skill.name))
  ON CONFLICT (skill_group, name) DO NOTHING;
END $$;
