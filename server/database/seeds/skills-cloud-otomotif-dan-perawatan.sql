DO $$
BEGIN
  INSERT INTO schema_migrations (name) VALUES ('skills_cloud_otomotif_dan_perawatan_v1') ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN; END IF;

  INSERT INTO skills (skill_group, name)
  SELECT catalog.skill_group, skill.name
  FROM (VALUES
    ('Infrastruktur TI, Jaringan & Cloud', ARRAY[
      'Terraform & OpenTofu',
      'Helm & ArgoCD',
      'Istio & Service Mesh',
      'Setup Email Bisnis (Google Workspace / Zoho Mail)'
    ]),
    ('Data, Analitik & AI', ARRAY[
      'Apache Flink'
    ]),
    ('Basis Data', ARRAY[
      'ClickHouse',
      'DuckDB',
      'Neo4j (Graph Database)'
    ]),
    ('Teknologi Informasi & Software', ARRAY[
      'Supabase Edge Functions',
      'Cloudflare Workers',
      'Bun & Deno',
      'Astro',
      'Remix',
      'Three.js & WebGL',
      'WebRTC',
      'Progressive Web Apps (PWA)',
      'Chrome Extension Development',
      'Electron & Tauri (Desktop App)'
    ]),
    ('Keamanan Siber', ARRAY[
      'Reverse Engineering',
      'Malware Analysis',
      'ISO 27001 Compliance',
      'Audit Keamanan Sistem Informasi'
    ]),
    ('Penjualan & Pengembangan Bisnis', ARRAY[
      'CRM Customization (Zoho / Bitrix24)'
    ]),
    ('Operasional, Logistik & Rantai Pasok', ARRAY[
      'Manajemen Stok Multi-Gudang'
    ]),
    ('E-commerce & Marketplace', ARRAY[
      'Integrasi API Marketplace (Omnichannel)',
      'Manajemen Fulfilment & Dropship',
      'Optimasi SEO Marketplace',
      'Pengelolaan Akun TikTok Affiliate'
    ]),
    ('Pemasaran & Komunikasi', ARRAY[
      'Pembuatan Deskripsi Produk Persuasif',
      'Manajemen Channel YouTube',
      'Riset Kata Kunci (Keyword Research)'
    ]),
    ('Fotografi, Video & Produksi Konten', ARRAY[
      'Fotografi Flat Lay Produk',
      'Editing Video CapCut Pro & VN',
      'Pembuatan Thumbnail YouTube Menarik',
      'Pembuatan Konten Edukasi & Carousel'
    ]),
    ('Manufaktur, Produksi & Teknik', ARRAY[
      'Kalibrasi Alat Ukur Industri',
      'Pengoperasian Mesin Injection Molding',
      'Pengoperasian Mesin Laser Cutting & Engraving',
      'Instalasi Listrik 3 Phase',
      'Teknisi Genset & Maintenance'
    ]),
    ('Percetakan & Sablon', ARRAY[
      'Pembuatan Neon Flex & Huruf Timbul'
    ]),
    ('Otomotif & Perawatan Kendaraan', ARRAY[
      'Perbaikan Power Window & Central Lock',
      'Pemasangan Audio & Kamera Mundur Mobil',
      'Spooring 3D & Balancing Roda',
      'Penggantian Kampas Rem & Kopling',
      'Perbaikan Radiator & Sistem Pendingin Mobil'
    ]),
    ('Tukang, Pertukangan & Perbaikan Umum', ARRAY[
      'Pemasangan Kaca Film Gedung & Mobil',
      'Perbaikan Panel Listrik & MCB',
      'Pemasangan Penangkal Petir',
      'Pemasangan Grounding Listrik',
      'Pembersihan Toren & Pipa Mampet (Water Jetting)',
      'Pemasangan Pemanas Air Tenaga Surya',
      'Tukang Batu Alam & Taman Kering',
      'Pembuatan Kanopi Membrane',
      'Pemasangan Pintu Otomatis & Access Control'
    ]),
    ('Ritel & Operasional Toko', ARRAY[
      'Penjaga Toko Jam & Aksesoris',
      'Penjaga Toko Tas & Koper',
      'Penjaga Toko Perlengkapan Ibadah',
      'Penjaga Toko Alat Kesehatan',
      'Penjaga Toko Elektronik & Rumah Tangga'
    ]),
    ('Kuliner, Makanan & Minuman', ARRAY[
      'Pembuatan Kue Basah Tradisional (Klepon/Lemper/Risoles)',
      'Pembuatan Gorengan & Tahu Crispy',
      'Pembuatan Seblak & Mie Pedas',
      'Pembuatan Kebab & Burger Rumahan',
      'Pembuatan Es Kepal & Es Buah'
    ]),
    ('Perawatan Hewan Peliharaan & Akuarium', ARRAY[
      'Pembersihan & Perawatan Kolam Ikan Koi',
      'Perawatan Kucing Ras (Grooming & Vitamin)',
      'Penjaga Rumah & Perawatan Hewan (House & Pet Sitter)'
    ]),
    ('Rumah Tangga, Pengasuhan & Perawatan Personal', ARRAY[
      'Pengasuh Bayi Prematur / Baru Lahir',
      'Pendamping Terapi Anak Autis / ADHD',
      'Pembantu Rumah Tangga Khusus Setrika & Lipat Baju'
    ]),
    ('Administrasi & Perkantoran', ARRAY[
      'Pengurusan Surat Kendaraan (STNK / BPKB / Mutasi)'
    ]),
    ('Transportasi Darat & Kurir', ARRAY[
      'Kurir Dokumen Penting & Bank'
    ])
  ) AS catalog(skill_group, names)
  CROSS JOIN LATERAL unnest(catalog.names) AS skill(name)
  WHERE NOT EXISTS (SELECT FROM skills AS existing WHERE lower(btrim(existing.name)) = lower(skill.name))
  ON CONFLICT (skill_group, name) DO NOTHING;
END $$;
