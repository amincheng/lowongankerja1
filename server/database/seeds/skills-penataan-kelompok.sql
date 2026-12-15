DO $$
BEGIN
  INSERT INTO schema_migrations (name) VALUES ('skills_penataan_kelompok_v1') ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN; END IF;

  WITH specific_groups (source_group, target_group, names) AS (
    VALUES
      ('Akuntansi, Keuangan & Perpajakan', 'Sumber Daya Manusia', ARRAY['Payroll']),
      ('Ritel, F&B & Perhotelan', 'Layanan Pelanggan', ARRAY['Pelayanan Pelanggan Langsung']),
      ('Ritel, F&B & Perhotelan', 'Kuliner, Makanan & Minuman', ARRAY[
        'Baking & Pastry', 'Barista', 'Bartending', 'Cookery', 'Dekorasi Kue (Cake Decorating)',
        'Food Safety', 'HACCP', 'Juru Masak Diet & Sehat', 'Juru Masak Nasi Padang / Warteg',
        'Kasir Restoran / Kafe', 'Kue Basah & Jajanan Pasar', 'Layanan Restoran', 'Manajemen Bahan Baku',
        'Memasak Masakan Chinese', 'Memasak Masakan Nusantara', 'Memasak Masakan Western',
        'Pelayan Warung Kopi / Angkringan', 'Pembuatan Bakso & Mie', 'Pembuatan Jamu & Minuman Herbal',
        'Pembuatan Kerupuk & Camilan Kemasan', 'Pembuatan Kopi Manual Brew', 'Pembuatan Minuman Tradisional',
        'Pembuatan Roti & Kue Kering', 'Pembuatan Sambal & Bumbu Jadi', 'Pembuatan Tahu & Tempe',
        'Pengemasan Makanan', 'Penggorengan & Pemanggangan', 'Pengolahan Frozen Food',
        'Pengolahan Kopi (Roasting & Cupping)', 'Penjaga Stand Makanan / Booth Minuman',
        'Penyajian Makanan (Plating)', 'Persiapan Bahan Makanan (Food Prep)', 'Racik Minuman Kekinian (Boba/Tea)',
        'Steward / Pencuci Piring', 'Waiter / Waitress'
      ]),
      ('Ritel, F&B & Perhotelan', 'Perhotelan & Pariwisata', ARRAY[
        'Bellboy / Porter Hotel', 'Front Office Hotel', 'Housekeeping', 'Pemandu Wisata (Tour Guide)',
        'Pengaturan Paket Wisata', 'Perencanaan Perjalanan', 'Reservasi Tiket & Hotel', 'Sistem Reservasi', 'Valet Parking'
      ]),
      ('Kesehatan & Medis', 'Ritel & Operasional Toko', ARRAY['Penjaga Apotek & Toko Obat']),
      ('Pemasaran & Komunikasi', 'E-commerce & Marketplace', ARRAY[
        'Admin Chat Marketplace', 'Live Streaming Penjualan (Host Live)', 'Optimasi Judul & Deskripsi Produk',
        'Pemrosesan Pesanan Online', 'Pengelolaan Promo & Voucher', 'Pengelolaan TikTok Shop',
        'Pengelolaan Toko Shopee', 'Pengelolaan Toko Tokopedia', 'Pengisian Data Marketplace'
      ]),
      ('Desain, Kreatif & Media', 'Percetakan & Sablon', ARRAY[
        'Desain Percetakan (Pre-press)', 'Pengoperasian Mesin Fotokopi & Cetak', 'Penjilidan & Laminating', 'Sablon Manual & DTF'
      ]),
      ('Manufaktur, Produksi & Teknik', 'Percetakan & Sablon', ARRAY['Operator Mesin Sablon Otomatis']),
      ('Tukang, Pertukangan & Perbaikan Umum', 'Percetakan & Sablon', ARRAY['Teknisi Mesin Fotokopi']),
      ('Desain, Kreatif & Media', 'UI/UX & Desain Produk Digital', ARRAY[
        'Design System', 'Figma', 'Prototyping', 'UI Design', 'UX Research', 'Wireframing'
      ]),
      ('Desain, Kreatif & Media', 'Fotografi, Video & Produksi Konten', ARRAY[
        'Adobe After Effects', 'Adobe Premiere Pro', 'DaVinci Resolve', 'Editing Foto Lightroom', 'Editing Video CapCut',
        'Foto & Video Produk Katalog', 'Fotografi', 'Fotografi Pernikahan & Acara', 'Fotografi Produk dengan HP', 'Motion Graphics',
        'Operator Drone', 'Pembuatan Konten Reels', 'Pembuatan Konten TikTok', 'Penulisan Skrip Konten', 'Videografi', 'Voice Over'
      ]),
      ('Desain, Kreatif & Media', 'Kerajinan & Produk Buatan Tangan', ARRAY[
        'Anyaman & Kerajinan Tangan', 'Pembuatan Buket Uang & Snack', 'Pengemasan Kado & Hampers'
      ]),
      ('Tukang, Pertukangan & Perbaikan Umum', 'Kerajinan & Produk Buatan Tangan', ARRAY['Pengrajin Kulit']),
      ('Tukang, Pertukangan & Perbaikan Umum', 'Garmen, Jahit & Tekstil', ARRAY[
        'Bordir Komputer', 'Menjahit Pakaian', 'Obras & Neci', 'Operator Jahit Konveksi', 'Pembuatan Pola Baju',
        'Pemotongan Bahan Kain (Cutting)', 'Penjahit Tas & Sepatu (Sol)', 'Permak Pakaian', 'Quality Control Garmen'
      ]),
      ('Manufaktur, Produksi & Teknik', 'Garmen, Jahit & Tekstil', ARRAY['Operator Mesin Jahit High-Speed']),
      ('Komunikasi & Kemampuan Umum', 'Bahasa & Penerjemahan', ARRAY[
        'Bahasa Indonesia', 'Bahasa Inggris', 'Bahasa Jepang', 'Bahasa Korea', 'Bahasa Mandarin',
        'Juru Bahasa Isyarat', 'Penerjemah (Translator)'
      ]),
      ('Komunikasi & Kemampuan Umum', 'Manajemen Produk & Proyek', ARRAY['Manajemen Proyek']),
      ('Teknologi Informasi & Software', 'Manajemen Produk & Proyek', ARRAY['Agile & Scrum', 'Product Management']),
      ('Teknologi Informasi & Software', 'Infrastruktur TI, Jaringan & Cloud', ARRAY[
        'AWS', 'Bash', 'CI/CD', 'Docker', 'Google Cloud', 'IT Support', 'Kubernetes', 'Linux', 'Microsoft Azure',
        'Network Administration', 'Operator Warnet / Game Center', 'Pemasangan WiFi & Jaringan Lokal',
        'Penarik Kabel & Tiang Internet', 'System Administration', 'Teknisi Jaringan Fiber Optik',
        'Teknisi Servis HP & Laptop', 'Terraform'
      ]),
      ('Teknologi Informasi & Software', 'Keamanan Siber', ARRAY[
        'Cybersecurity', 'Identity and Access Management (IAM)', 'Security Monitoring'
      ]),
      ('Teknologi Informasi & Software', 'Pengujian Perangkat Lunak', ARRAY[
        'Manual Testing', 'Playwright', 'Selenium', 'Test Automation'
      ]),
      ('Teknologi Informasi & Software', 'Basis Data', ARRAY['MongoDB', 'MySQL', 'PostgreSQL', 'Redis', 'SQL', 'SQL Server']),
      ('Keamanan & Kebersihan', 'Keamanan & Pengamanan', ARRAY[
        'Patroli Keamanan', 'Pengaturan Lalu Lintas Area', 'Pengawal Pribadi (Bodyguard)',
        'Pengoperasian CCTV', 'Penjaga Parkir / Juru Parkir', 'Satpam / Keamanan (Gada Pratama)'
      ]),
      ('Keamanan & Kebersihan', 'Lingkungan & Pengelolaan Limbah', ARRAY['Pengelolaan Bank Sampah & Daur Ulang', 'Pengelolaan Sampah']),
      ('Pertanian, Perikanan & Pertambangan', 'Lingkungan & Pengelolaan Limbah', ARRAY['Konservasi Hutan', 'Pengelolaan Lingkungan']),
      ('Pertanian, Perikanan & Pertambangan', 'Pertambangan & Geologi', ARRAY[
        'Pemetaan GIS', 'Pengawasan Operasi Tambang', 'Pengemudi Alat Berat Tambang', 'Reklamasi Lahan', 'Survei Geologi'
      ]),
      ('Pertanian, Perikanan & Pertambangan', 'Perikanan & Budidaya Perairan', ARRAY[
        'Budidaya Ikan Air Tawar (Lele/Nila)', 'Budidaya Perikanan', 'Pengolahan Hasil Laut & Ikan Asin', 'Penjaga Tambak Udang & Bandeng'
      ]),
      ('Transportasi & Otomotif', 'Pelayaran & Awak Kapal', ARRAY['Anak Buah Kapal (ABK)', 'Nakhoda Kapal Lokal']),
      ('Transportasi & Otomotif', 'Otomotif & Perawatan Kendaraan', ARRAY[
        'Cuci Mobil & Motor (Detailing)', 'Diagnostik Otomotif', 'Inspeksi Kendaraan', 'Kelistrikan Kendaraan',
        'Manajemen Bengkel', 'Montir Diesel', 'Pemasangan Stiker & Kaca Film', 'Perawatan Kendaraan',
        'Perbaikan Mesin', 'Poles Bodi Kendaraan', 'Service Advisor', 'Servis Motor (Mekanik Roda Dua)',
        'Tambal Ban & Spooring Balancing'
      ]),
      ('Perawatan Diri, Kecantikan & Kebugaran', 'Olahraga & Kebugaran', ARRAY[
        'Instruktur Senam / Yoga', 'Pelatih Kebugaran (Personal Trainer)', 'Pelatih Renang'
      ]),
      ('Perawatan Diri, Kecantikan & Kebugaran', 'Terapi Tradisional & Komplementer', ARRAY['Bekam & Akupresur', 'Pijat Refleksi']),
      ('Kesehatan & Medis', 'Terapi Tradisional & Komplementer', ARRAY['Bekam & Terapi Herbal']),
      ('Perawatan Diri, Kecantikan & Kebugaran', 'Kesehatan & Medis', ARRAY['Terapis Pijat Bayi']),
      ('Rumah Tangga, Pengasuhan & Perawatan Personal', 'Perawatan Hewan Peliharaan & Akuarium', ARRAY['Perawatan Hewan Peliharaan'])
  ), renamed_groups (source_group, target_group) AS (
    VALUES
      ('Ritel, F&B & Perhotelan', 'Ritel & Operasional Toko'),
      ('Keamanan & Kebersihan', 'Kebersihan, Laundry & Sanitasi'),
      ('Pertanian, Perikanan & Pertambangan', 'Pertanian, Perkebunan & Peternakan'),
      ('Transportasi & Otomotif', 'Transportasi Darat & Kurir'),
      ('Perawatan Diri, Kecantikan & Kebugaran', 'Perawatan Diri, Kecantikan & Spa'),
      ('Pertukangan & Perbaikan', 'Tukang, Pertukangan & Perbaikan Umum'),
      ('Rumah Tangga & Pengasuhan', 'Rumah Tangga, Pengasuhan & Perawatan Personal')
  ), destinations AS (
    SELECT skill.id, skill.name, COALESCE(specific.target_group, renamed.target_group) AS target_group
    FROM skills AS skill
    LEFT JOIN specific_groups AS specific ON specific.source_group = skill.skill_group AND skill.name = ANY(specific.names)
    LEFT JOIN renamed_groups AS renamed ON renamed.source_group = skill.skill_group
    WHERE specific.target_group IS NOT NULL OR renamed.target_group IS NOT NULL
  ), unique_destinations AS (
    SELECT destinations.*, count(*) OVER (PARTITION BY target_group, lower(btrim(name))) AS destination_count
    FROM destinations
  )
  UPDATE skills AS skill
  SET skill_group = destination.target_group
  FROM unique_destinations AS destination
  WHERE skill.id = destination.id AND destination.destination_count = 1
    AND NOT EXISTS (
      SELECT FROM skills AS existing
      WHERE existing.skill_group = destination.target_group
        AND lower(btrim(existing.name)) = lower(btrim(destination.name))
        AND existing.id <> skill.id
    );
END $$;
