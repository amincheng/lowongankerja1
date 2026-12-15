DO $$
BEGIN
  INSERT INTO schema_migrations (name) VALUES ('skills_konveksi_toko_dan_rumah_tangga_v1') ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN; END IF;

  INSERT INTO skills (skill_group, name)
  SELECT catalog.skill_group, skill.name
  FROM (VALUES
    ('Garmen, Jahit & Tekstil', ARRAY[
      'Tukang Obras & Kamput',
      'Pemasangan Kancing & Resleting',
      'Pembuatan Seragam & Almamater'
    ]),
    ('Percetakan & Sablon', ARRAY[
      'Sablon Cup & Kemasan Plastik',
      'Percetakan Undangan & Stempel',
      'Pembuatan Reklame & Neon Box',
      'Pemasangan Spanduk & Baliho'
    ]),
    ('Tukang, Pertukangan & Perbaikan Umum', ARRAY[
      'Tukang Kaca & Aluminium (Kusen)',
      'Pemasangan Pintu Harmonika / Rolling Door',
      'Perbaikan Kunci & Duplikat Kunci',
      'Perbaikan Jam Tangan & Kacamata',
      'Perbaikan Alat Listrik & Dinamometer'
    ]),
    ('Otomotif & Perawatan Kendaraan', ARRAY[
      'Pengisian & Perawatan Aki Kendaraan',
      'Tambal Ban Dalam & Vulkanisir',
      'Cuci Steam Motor & Mobil',
      'Salon Mobil (Interior & Mesin)'
    ]),
    ('Ritel & Operasional Toko', ARRAY[
      'Penjaga Toko Sparepart Motor / Mobil',
      'Penjaga Toko Oli & Aki',
      'Penjaga Toko Bahan Kue',
      'Penjaga Toko Plastik & Kemasan',
      'Penjaga Toko Mainan & Aksesoris',
      'Penjaga Toko Buku & Alat Tulis',
      'Penjaga Kios Pulsa & Paket Data',
      'Penjaga Galon Air Isi Ulang & Gas LPG',
      'Penempelan Label Harga & Expired',
      'Kasir Toko Grosir / Sembako',
      'Pelayanan Pembeli Grosir'
    ]),
    ('Transportasi Darat & Kurir', ARRAY[
      'Pengantar Galon & Tabung Gas',
      'Pengiriman Barang Dalam Kota',
      'Pengemudi Mobil Pick Up L300 / Gran Max',
      'Pengemudi Truk Engkel / CDD',
      'Kenek / Helper Pengiriman Barang'
    ]),
    ('Kebersihan, Laundry & Sanitasi', ARRAY[
      'Pembersihan Mesin Depot Air Minum',
      'Pembersihan Halaman & Sapu Jalan',
      'Penyetrikaan Pakaian Rapi'
    ]),
    ('Kuliner, Makanan & Minuman', ARRAY[
      'Pembuatan Keripik & Camilan Tradisional',
      'Pembuatan Pempek & Otak-Otak',
      'Pembuatan Sate & Bakar-Bakaran',
      'Pembuatan Martabak & Terang Bulan',
      'Pembuatan Es Teh & Minuman Segar',
      'Pembuatan Kopi Susu Kekinian',
      'Penjaga Warung Makan / Rumah Makan',
      'Penyajian Prasmanan (Catering Service)',
      'Pencucian Bahan Makanan & Sayur',
      'Pengupasan & Pemotongan Bahan Dapur',
      'Pengemasan Makanan Vacuum & Cup Sealer'
    ]),
    ('Operasional, Logistik & Rantai Pasok', ARRAY[
      'Penjaga Gudang Bahan Baku',
      'Pengecekan Masa Kadaluarsa Barang (FIFO/FEFO)',
      'Pencatatan Stok Masuk & Keluar'
    ]),
    ('Keamanan & Pengamanan', ARRAY[
      'Penjaga Pos Satpam Perumahan',
      'Patroli Malam Lingkungan',
      'Pengaturan Parkir Acara / Hajatan'
    ]),
    ('Pertanian, Perkebunan & Peternakan', ARRAY[
      'Perawatan Tanaman Pot & Hidroponik Rumahan'
    ]),
    ('Rumah Tangga, Pengasuhan & Perawatan Personal', ARRAY[
      'Pengasuh Anak Balita (Toddler Care)',
      'Pendamping Lansia Jalan Pagi & Olahraga',
      'Pembantu Rumah Tangga Pulang Pergi (Infal / Harian)',
      'Memasak Menu Harian Rumahan'
    ]),
    ('Lingkungan & Pengelolaan Limbah', ARRAY[
      'Pengelolaan Sampah Rumah Tangga'
    ])
  ) AS catalog(skill_group, names)
  CROSS JOIN LATERAL unnest(catalog.names) AS skill(name)
  WHERE NOT EXISTS (SELECT FROM skills AS existing WHERE lower(btrim(existing.name)) = lower(skill.name))
  ON CONFLICT (skill_group, name) DO NOTHING;
END $$;
