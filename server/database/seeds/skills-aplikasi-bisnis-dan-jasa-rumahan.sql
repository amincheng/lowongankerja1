DO $$
BEGIN
  INSERT INTO schema_migrations (name) VALUES ('skills_aplikasi_bisnis_dan_jasa_rumahan_v1') ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN; END IF;

  INSERT INTO skills (skill_group, name)
  SELECT catalog.skill_group, skill.name
  FROM (VALUES
    ('Basis Data', ARRAY[
      'Microsoft Access',
      'FoxPro / dBase'
    ]),
    ('Low-Code, No-Code & Otomasi', ARRAY[
      'VBA & Macro Excel/Access',
      'Google Apps Script'
    ]),
    ('Administrasi & Perkantoran', ARRAY[
      'Microsoft Visio',
      'LibreOffice / OpenOffice'
    ]),
    ('Manajemen Produk & Proyek', ARRAY[
      'Microsoft Project',
      'Trello & ClickUp',
      'Asana'
    ]),
    ('Data, Analitik & AI', ARRAY[
      'Crystal Reports',
      'JasperReports',
      'Power Query & DAX'
    ]),
    ('Teknologi Informasi & Software', ARRAY[
      'SAP ABAP'
    ]),
    ('Operasional, Logistik & Rantai Pasok', ARRAY[
      'SAP Business One',
      'NetSuite',
      'Pengurusan Surat Jalan & DO (Delivery Order)'
    ]),
    ('Penjualan & Pengembangan Bisnis', ARRAY[
      'Salesforce Administration',
      'Zoho CRM'
    ]),
    ('Infrastruktur TI, Jaringan & Cloud', ARRAY[
      'Slack & Microsoft Teams Administration',
      'Active Directory & LDAP',
      'Windows Server Administration',
      'Hyper-V & VMware Virtualization',
      'Proxmox',
      'NAS & Storage Management (Synology/QNAP)',
      'Mikrotik RouterOS & Hotspot',
      'Ubiquiti UniFi Configuration',
      'VoIP & IP PBX (Asterisk/3CX)',
      'Email Deliverability (SPF/DKIM/DMARC)'
    ]),
    ('Keamanan & Pengamanan', ARRAY[
      'CCTV NVR/DVR Configuration'
    ]),
    ('Pemasaran & Komunikasi', ARRAY[
      'SEO Off-Page & Backlink Building',
      'Meta Business Suite'
    ]),
    ('E-commerce & Marketplace', ARRAY[
      'TikTok Shop Affiliate Management',
      'Shopee Live & Flash Sale Setup'
    ]),
    ('Akuntansi, Keuangan & Perpajakan', ARRAY[
      'Administrasi Pajak Coretax / e-Faktur',
      'Pelaporan SPT Masa & Tahunan',
      'Perhitungan PPh 21/23/4(2)',
      'Pencatatan Kas Kecil (Petty Cash)',
      'Pembuatan Invoice & Kwitansi'
    ]),
    ('Sumber Daya Manusia', ARRAY[
      'BPJS Ketenagakerjaan (SIPP) & Kesehatan (EDABU)'
    ]),
    ('Ritel & Operasional Toko', ARRAY[
      'Penjaga Toko Bahan Bangunan & Besi',
      'Penjaga Toko Alat Pertukangan',
      'Penjaga Toko Onderdil Sepeda',
      'Penjaga Toko Baju Anak & Bayi',
      'Penjaga Toko Perlengkapan Sekolah'
    ]),
    ('Perawatan Hewan Peliharaan & Akuarium', ARRAY[
      'Penjaga Toko Aquarium & Ikan Hias'
    ]),
    ('Kuliner, Makanan & Minuman', ARRAY[
      'Pembuatan Es Doger & Es Cendol',
      'Pembuatan Cilok / Cimol / Batagor Kuah',
      'Pembuatan Bubur Kacang Hijau & Ketan Hitam',
      'Pembuatan Lontong & Ketupat',
      'Pengolahan Ikan Bakar & Seafood',
      'Pembersihan & Pemotongan Daging Unggas'
    ]),
    ('Tukang, Pertukangan & Perbaikan Umum', ARRAY[
      'Pemasangan Kaca Nako & Jendela Aluminium',
      'Pemasangan Kusen Pintu Kayu',
      'Pemasangan Pompa Sibel / Submersible',
      'Perbaikan Dinamo & Gulung Ulang (Rewinding)',
      'Perbaikan Mesin Cuci 1 Tabung & Front Loading',
      'Perbaikan Dispenser & Rice Cooker'
    ]),
    ('Kebersihan, Laundry & Sanitasi', ARRAY[
      'Jasa Sedot Debu Tungau (Vacuum Tungau)',
      'Pembersihan Plafon & Sarang Laba-Laba'
    ]),
    ('Pertanian, Perkebunan & Peternakan', ARRAY[
      'Perawatan Tanaman Buah Dalam Pot (Tabulampot)'
    ]),
    ('Rumah Tangga, Pengasuhan & Perawatan Personal', ARRAY[
      'Pengasuh Anak Usia Sekolah & Antar Les',
      'Pendamping Lansia Pemeriksaan Dokter / Kontrol RS',
      'Pembantu Rumah Tangga Khusus Kebersihan & Taman'
    ]),
    ('Transportasi Darat & Kurir', ARRAY[
      'Supir Pribadi Hafal Rute Jabodetabek'
    ])
  ) AS catalog(skill_group, names)
  CROSS JOIN LATERAL unnest(catalog.names) AS skill(name)
  WHERE NOT EXISTS (SELECT FROM skills AS existing WHERE lower(btrim(existing.name)) = lower(skill.name))
  ON CONFLICT (skill_group, name) DO NOTHING;
END $$;
