DO $$
BEGIN
  INSERT INTO schema_migrations (name) VALUES ('skills_teknologi_digital_dan_jasa_v1') ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN; END IF;

  INSERT INTO skills (skill_group, name)
  SELECT catalog.skill_group, skill.name
  FROM (VALUES
    ('Data, Analitik & AI', ARRAY[
      'Prompt Engineering',
      'LLM Fine-Tuning',
      'RAG (Retrieval-Augmented Generation)',
      'AI Agent Development',
      'LangChain',
      'MLOps',
      'Data Warehouse',
      'Snowflake',
      'BigQuery',
      'dbt',
      'Apache Kafka',
      'Airflow'
    ]),
    ('Basis Data', ARRAY[
      'Vector Database',
      'Elasticsearch',
      'Redis Caching',
      'Prisma ORM',
      'Supabase'
    ]),
    ('Teknologi Informasi & Software', ARRAY[
      'RabbitMQ',
      'Microservices Architecture',
      'API Gateway',
      'WebSockets',
      'gRPC',
      'OAuth & JWT Authentication',
      'WordPress Development',
      'Tailwind CSS',
      'Svelte',
      'Nuxt.js',
      'NestJS',
      'Firebase',
      'Web3 & Smart Contracts',
      'Solidity',
      'WhatsApp Business API',
      'Chatbot Automation (n8n / Make / Zapier)'
    ]),
    ('Keamanan Siber', ARRAY[
      'Penetration Testing',
      'Vulnerability Assessment',
      'Ethical Hacking',
      'SOC Analyst',
      'Cloud Security',
      'DevSecOps',
      'Linux Server Hardening'
    ]),
    ('Infrastruktur TI, Jaringan & Cloud', ARRAY[
      'GitHub Actions',
      'GitLab CI',
      'Jenkins',
      'Ansible',
      'Prometheus & Grafana',
      'Nginx & Apache Configuration',
      'VPS Management',
      'Cloudflare Configuration',
      'Mikrotik & Routing',
      'Konfigurasi Cisco',
      'Troubleshooting Jaringan LAN/WiFi',
      'Instalasi Kabel LAN & Crimping',
      'Perakitan PC & Laptop',
      'Upgrade Hardware & SSD',
      'Instalasi Ulang Windows & Linux',
      'Pemulihan Data (Data Recovery)',
      'Setting Printer & Scanner Kantor',
      'Manajemen Domain & Hosting'
    ]),
    ('Pengembangan Game', ARRAY[
      'Game Development (Unity)',
      'Unreal Engine'
    ]),
    ('Sistem Tertanam & IoT', ARRAY[
      'Embedded Systems',
      'IoT (Internet of Things)',
      'Arduino & ESP32'
    ]),
    ('Pemasaran & Komunikasi', ARRAY[
      'SEO Teknis (Core Web Vitals & Schema)',
      'Google Search Console',
      'Google Tag Manager',
      'TikTok Ads'
    ]),
    ('E-commerce & Marketplace', ARRAY[
      'WooCommerce',
      'Shopify Development',
      'Shopee Ads',
      'Tokopedia Ads'
    ]),
    ('Operasional, Logistik & Rantai Pasok', ARRAY[
      'Odoo ERP',
      'Jasa Pindahan Kantor & Gudang',
      'Pemilahan & Pengepakan Barang Pecah Belah'
    ]),
    ('Akuntansi, Keuangan & Perpajakan', ARRAY[
      'Zahir Accounting',
      'Jurnal.id',
      'Accurate Online'
    ]),
    ('Ritel & Operasional Toko', ARRAY[
      'Mesin EDC & Pembayaran QRIS',
      'Kasir Aplikasi (Moka / Majoo / Pawoon)',
      'Penjaga Toko Kain & Tekstil',
      'Penjaga Toko Sepeda & Aksesoris',
      'Penjaga Toko Alat Listrik & Lampu',
      'Penjaga Toko Cat & Bahan Bangunan'
    ]),
    ('Tukang, Pertukangan & Perbaikan Umum', ARRAY[
      'Pemasangan Etalase & Rak Toko',
      'Pembuatan Gerobak & Booth Kayu/Besi',
      'Pemasangan Canopy Alderon & Baja Ringan',
      'Pemasangan Water Heater Listrik & Gas',
      'Pemasangan Pompa Booster & Filter Air',
      'Pengoplosan Cat Tembok (Tinting)'
    ]),
    ('Kebersihan, Laundry & Sanitasi', ARRAY[
      'Pembersihan Tangki & Toren Bawah Tanah',
      'Pembasmian Rayap (Anti Rayap)',
      'Fogging Nyamuk & Disinfektan'
    ]),
    ('Garmen, Jahit & Tekstil', ARRAY[
      'Pengukuran & Pemotongan Kain Meteran',
      'Pembuatan Tirai & Vitrase'
    ]),
    ('Kuliner, Makanan & Minuman', ARRAY[
      'Pembuatan Kue Tradisional & Jajanan Pasar',
      'Pembuatan Es Campur & Jus Buah',
      'Pembuatan Ayam Geprek & Penyetan',
      'Pembuatan Soto & Sop',
      'Pembuatan Nasi Goreng & Mie Tek-Tek',
      'Pengemasan Makanan Berat & Catering'
    ]),
    ('Rumah Tangga, Pengasuhan & Perawatan Personal', ARRAY[
      'Pembantu Rumah Tangga Khusus Masak',
      'Pembantu Rumah Tangga Khusus Kebersihan',
      'Penjaga Rumah Kosong / Villa Pribadi'
    ])
  ) AS catalog(skill_group, names)
  CROSS JOIN LATERAL unnest(catalog.names) AS skill(name)
  WHERE NOT EXISTS (SELECT FROM skills AS existing WHERE lower(btrim(existing.name)) = lower(skill.name))
  ON CONFLICT (skill_group, name) DO NOTHING;
END $$;
