BEGIN;

CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY);

CREATE TABLE IF NOT EXISTS users (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email text NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash text NOT NULL,
  role text NOT NULL CHECK (role IN ('super_admin', 'job_seeker', 'employer', 'support'))
);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'users_role_check' AND conrelid = 'users'::regclass
      AND position('support' IN pg_get_constraintdef(oid)) = 0
  ) THEN
    ALTER TABLE users DROP CONSTRAINT users_role_check;
    ALTER TABLE users ADD CONSTRAINT users_role_check
      CHECK (role IN ('super_admin', 'job_seeker', 'employer', 'support'));
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS company_profiles (
  employer_id integer PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  industry text NOT NULL DEFAULT '',
  location text NOT NULL DEFAULT '',
  website text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS jobs (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  company text NOT NULL,
  location text NOT NULL,
  category text NOT NULL,
  employment_type text NOT NULL,
  arrangement text NOT NULL,
  salary text NOT NULL,
  description text NOT NULL,
  logo text NOT NULL,
  color text NOT NULL,
  posted_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS applications (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  job_id integer NOT NULL REFERENCES jobs(id),
  name text NOT NULL,
  email text NOT NULL,
  portfolio text,
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (job_id, email)
);

DO $$
BEGIN
IF current_setting('lowongankerja1.skip_demo_jobs', true) IS DISTINCT FROM 'on' THEN
INSERT INTO schema_migrations (name) VALUES ('demo_jobs_seed_v1') ON CONFLICT DO NOTHING;
IF NOT FOUND THEN RETURN; END IF;
INSERT INTO jobs
  (slug, title, company, location, category, employment_type, arrangement, salary, description, logo, color, posted_at)
VALUES
  ('product-designer', 'Product Designer', 'Studio Karya', 'Jakarta', 'Desain', 'Penuh waktu', 'Hibrida', 'Rp12–18 juta',
   'Rancang pengalaman produk digital dari riset hingga prototipe. Kamu akan bekerja dengan tim produk dan engineering, melakukan uji kegunaan, dan mengembangkan sistem desain. Sertakan portofolio yang menunjukkan proses dan hasil desainmu.', 'shapes', 'purple', now() - interval '2 hours'),
  ('frontend-engineer', 'Frontend Engineer', 'Tekno Nusantara', 'Bandung', 'Teknologi', 'Penuh waktu', 'Remote', 'Rp15–22 juta',
   'Bangun antarmuka web dengan React yang cepat dan mudah diakses. Kamu akan berkolaborasi dengan desainer dan tim API, serta meninjau kode bersama tim. Pengalaman dengan React dan JavaScript dibutuhkan.', 'code', 'green', now() - interval '5 hours'),
  ('digital-marketing', 'Digital Marketing Specialist', 'Ruang Tumbuh', 'Jakarta', 'Pemasaran', 'Penuh waktu', 'Di kantor', 'Rp9–14 juta',
   'Kelola kampanye digital, ukur performa kanal, dan susun eksperimen untuk menjangkau pelanggan baru. Pengalaman dengan analitik pemasaran dan penulisan brief kreatif akan membantu.', 'megaphone', 'orange', now() - interval '1 day'),
  ('data-analyst', 'Data Analyst', 'Data Cerah', 'Surabaya', 'Teknologi', 'Kontrak', 'Hibrida', 'Rp10–16 juta',
   'Olah data operasional menjadi laporan yang membantu tim mengambil keputusan. Kamu akan menulis kueri SQL, menjaga kualitas data, dan membuat dasbor.', 'chart', 'blue', now() - interval '2 days'),
  ('finance-associate', 'Finance Associate', 'Dana Bersama', 'Jakarta', 'Keuangan', 'Penuh waktu', 'Di kantor', 'Rp8–12 juta',
   'Bantu rekonsiliasi transaksi, penyusunan laporan bulanan, dan pemantauan anggaran. Ketelitian dan kemampuan mengolah spreadsheet dibutuhkan.', 'wallet', 'green', now() - interval '3 days'),
  ('people-operations', 'People Operations Intern', 'Tim Reka', 'Yogyakarta', 'Sumber Daya Manusia', 'Magang', 'Hibrida', 'Rp2–4 juta',
   'Dukung proses rekrutmen dan orientasi karyawan. Kamu akan membantu menjadwalkan wawancara, merapikan data kandidat, dan menyiapkan materi orientasi.', 'users', 'purple', now() - interval '4 days')
ON CONFLICT (slug) DO NOTHING;
END IF;
END $$;

CREATE TABLE IF NOT EXISTS categories (
  name text PRIMARY KEY
);

CREATE TABLE IF NOT EXISTS subcategories (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  category text NOT NULL REFERENCES categories(name),
  name text NOT NULL,
  UNIQUE (category, name),
  UNIQUE (category, id)
);

DO $$
BEGIN
INSERT INTO schema_migrations (name) VALUES ('job_taxonomy_seed_v1') ON CONFLICT DO NOTHING;
IF NOT FOUND THEN RETURN; END IF;

INSERT INTO categories (name)
VALUES ('Teknologi'), ('Desain'), ('Pemasaran'), ('Keuangan'), ('Sumber Daya Manusia'),
       ('Operasional'), ('Teknologi Informasi & Software (IT)'), ('Akuntansi, Keuangan & Perpajakan')
ON CONFLICT DO NOTHING;

INSERT INTO categories (name)
SELECT DISTINCT category FROM jobs
ON CONFLICT DO NOTHING;

INSERT INTO subcategories (category, name)
VALUES
  ('Teknologi', 'Pengembangan Web'), ('Teknologi', 'Data dan Analitik'), ('Teknologi', 'Infrastruktur TI'),
  ('Desain', 'Desain Produk'), ('Desain', 'Desain Grafis'),
  ('Pemasaran', 'Pemasaran Digital'), ('Pemasaran', 'Konten dan Media Sosial'),
  ('Keuangan', 'Akuntansi'), ('Keuangan', 'Analisis Keuangan'),
  ('Sumber Daya Manusia', 'Rekrutmen'), ('Sumber Daya Manusia', 'Operasional SDM'),
  ('Operasional', 'Administrasi'), ('Operasional', 'Logistik dan Rantai Pasok')
ON CONFLICT (category, name) DO NOTHING;

INSERT INTO subcategories (category, name)
SELECT 'Teknologi Informasi & Software (IT)', name
FROM (VALUES
  ('Backend Developer'),
  ('Frontend Developer'),
  ('Fullstack Developer'),
  ('Mobile App Developer (Android / iOS)'),
  ('UI/UX Designer & Product Designer'),
  ('Data Analyst & Business Intelligence'),
  ('Data Scientist & AI/ML Engineer'),
  ('DevOps & Cloud Engineer'),
  ('Quality Assurance (QA) & Tester'),
  ('IT Support & Helpdesk'),
  ('Network & System Administrator'),
  ('Cyber Security & Information Security'),
  ('Product Manager & Scrum Master'),
  ('IT Lainnya')
) AS it_subcategories(name)
ON CONFLICT (category, name) DO NOTHING;

INSERT INTO subcategories (category, name)
SELECT 'Akuntansi, Keuangan & Perpajakan', name
FROM (VALUES
  ('Staff Akuntansi (Accounting)'),
  ('Finance & Treasury'),
  ('Perpajakan (Tax Specialist)'),
  ('Auditor (Internal & Eksternal)'),
  ('Financial Analyst & Planning'),
  ('Accounts Payable / Receivable (AP/AR)'),
  ('Payroll & Billing'),
  ('Akuntansi & Keuangan Lainnya')
) AS finance_subcategories(name)
ON CONFLICT (category, name) DO NOTHING;

WITH catalog(category, subcategory_names) AS (
  VALUES
    ('Penjualan & Pengembangan Bisnis (Sales & BD)', ARRAY[
      'Sales Executive / Account Executive',
      'Business Development',
      'Account Manager / Key Account',
      'Telesales & Telemarketing',
      'Sales Retail / SPG / SPB',
      'Sales Engineer / Technical Sales',
      'Field Sales / Canvasser',
      'Sales & Business Development Lainnya'
    ]),
    ('Pemasaran & Komunikasi (Marketing)', ARRAY[
      'Digital Marketing',
      'Social Media Specialist',
      'Content Creator & Copywriter',
      'SEO / SEM & Performance Marketing',
      'Brand & Product Marketing',
      'Public Relations (PR) & Corporate Communication',
      'Event & Activation Marketing',
      'Market Research & Analyst',
      'Marketing Lainnya'
    ]),
    ('Administrasi & Perkantoran', ARRAY[
      'Staff Administrasi (Admin Umum)',
      'Sekretaris & Executive Assistant',
      'Data Entry & Document Control',
      'Resepsionis & Front Office',
      'Office Boy / Office Girl & Messenger',
      'Administrasi Lainnya'
    ]),
    ('Sumber Daya Manusia (HR & Rekrutmen)', ARRAY[
      'HR Generalist',
      'Recruitment & Talent Acquisition',
      'Compensation & Benefit (CompBen)',
      'Training & People Development',
      'Industrial Relations (Hubungan Industrial)',
      'HR Operations & Admin HR',
      'HR Lainnya'
    ]),
    ('Desain, Kreatif & Media', ARRAY[
      'Graphic Designer',
      'Video Editor & Videographer',
      'Photographer',
      'Motion Graphic & 3D Artist',
      'Ilustrator & Animator',
      'Jurnalistik & Penulis Konten',
      'Desain & Kreatif Lainnya'
    ]),
    ('Operasional, Logistik & Rantai Pasok (Supply Chain)', ARRAY[
      'Staff Gudang (Warehouse & Inventory)',
      'Logistik & Pengiriman (Delivery / Ekspedisi)',
      'Supply Chain & Demand Planning',
      'Procurement & Purchasing',
      'Export - Import & Kepabeanan',
      'Fleet & Transport Management',
      'Operasional & Logistik Lainnya'
    ]),
    ('Layanan Pelanggan (Customer Service)', ARRAY[
      'Customer Service / Customer Support',
      'Call Center & Contact Center',
      'Customer Success & Retention',
      'Technical Customer Support',
      'Layanan Pelanggan Lainnya'
    ]),
    ('Manufaktur, Produksi & Teknik (Engineering)', ARRAY[
      'Operator Produksi',
      'Quality Control (QC) & Quality Assurance Produksi',
      'PPIC (Production Planning & Inventory Control)',
      'Teknik Mesin (Mechanical Engineer)',
      'Teknik Elektro (Electrical Engineer)',
      'Teknik Industri (Industrial Engineer)',
      'Teknisi Maintenance & Perawatan Mesin',
      'Kesehatan & Keselamatan Kerja (HSE / K3)',
      'Manufaktur & Teknik Lainnya'
    ]),
    ('Konstruksi, Properti & Arsitektur', ARRAY[
      'Arsitek (Architect)',
      'Teknik Sipil (Civil Engineer)',
      'Interior Designer',
      'Quantity Surveyor (QS) & Estimator',
      'Site Manager & Pelaksana Proyek',
      'Drafter (CAD / BIM)',
      'Agen & Konsultan Properti',
      'Building Management & Teknisi Gedung',
      'Konstruksi & Properti Lainnya'
    ]),
    ('Perbankan & Jasa Finansial', ARRAY[
      'Teller & Customer Service Bank',
      'Relationship Manager (RM) & Funding',
      'Credit Analyst & Risk Management',
      'Loan Officer / Kredit & Pembiayaan',
      'Collection & Desk Collector',
      'Asuransi & Aktuaria',
      'Pasar Modal & Investasi',
      'Perbankan & Finansial Lainnya'
    ]),
    ('Ritel, F&B & Perhotelan (Hospitality)', ARRAY[
      'Kasir & Pramuniaga Toko',
      'Store Manager & Supervisor Toko',
      'Barista, Bartender & Waiter/Waitress',
      'Chef, Cook & Kitchen Staff',
      'Baker & Pastry',
      'Front Desk Hotel, Housekeeping & Concierge',
      'Tour & Travel Consultant',
      'Ritel, F&B & Hospitality Lainnya'
    ]),
    ('Kesehatan & Medis', ARRAY[
      'Dokter Umum & Spesialis',
      'Perawat & Bidan',
      'Apoteker & Asisten Apoteker',
      'Analis Kesehatan / Laboratorium',
      'Fisioterapis & Ahli Gizi',
      'Rekam Medis & Administrasi Klinik/RS',
      'Kesehatan & Medis Lainnya'
    ]),
    ('Pendidikan & Pelatihan', ARRAY[
      'Guru (TK, SD, SMP, SMA)',
      'Dosen & Tenaga Pengajar Perguruan Tinggi',
      'Tutor, Tentor Bimbel & Instruktur Kursus',
      'Pengajar Bahasa Asing',
      'Pengembang Kurikulum & EdTech',
      'Pendidikan Lainnya'
    ]),
    ('Hukum & Legal', ARRAY[
      'Corporate Legal / In-House Counsel',
      'Legal Officer & Contract Specialist',
      'Paralegal & Legal Admin',
      'Compliance & Regulatory',
      'Notaris / Staf PPAT',
      'Hukum & Legal Lainnya'
    ]),
    ('Transportasi & Otomotif', ARRAY[
      'Driver / Supir (Pribadi, Operasional, Truk)',
      'Kurir & Rider',
      'Mekanik & Teknisi Otomotif',
      'Service Advisor & Kepala Bengkel',
      'Transportasi & Otomotif Lainnya'
    ]),
    ('Pertanian, Perikanan & Pertambangan', ARRAY[
      'Agronomi & Perkebunan',
      'Peternakan & Perikanan',
      'Pertambangan, Geologi & Perminyakan',
      'Lingkungan & Kehutanan',
      'Pertanian & Tambang Lainnya'
    ])
), added_categories AS (
  INSERT INTO categories (name)
  SELECT category FROM catalog
  ON CONFLICT (name) DO NOTHING
)
INSERT INTO subcategories (category, name)
SELECT catalog.category, subcategory.name
FROM catalog
CROSS JOIN LATERAL unnest(catalog.subcategory_names) AS subcategory(name)
ON CONFLICT (category, name) DO NOTHING;

INSERT INTO subcategories (category, name)
SELECT categories.name, 'Umum'
FROM categories
WHERE NOT EXISTS (SELECT 1 FROM subcategories WHERE subcategories.category = categories.name)
ON CONFLICT (category, name) DO NOTHING;
END $$;

ALTER TABLE jobs
  ADD COLUMN IF NOT EXISTS employer_id integer REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS subcategory_id integer;

UPDATE jobs
SET subcategory_id = (
  SELECT subcategories.id FROM subcategories
  WHERE subcategories.category = jobs.category
  ORDER BY (subcategories.name = CASE jobs.slug
    WHEN 'product-designer' THEN 'Desain Produk'
    WHEN 'frontend-engineer' THEN 'Pengembangan Web'
    WHEN 'digital-marketing' THEN 'Pemasaran Digital'
    WHEN 'data-analyst' THEN 'Data dan Analitik'
    WHEN 'finance-associate' THEN 'Akuntansi'
    WHEN 'people-operations' THEN 'Operasional SDM'
    ELSE 'Umum'
  END) DESC, subcategories.id
  LIMIT 1
)
WHERE subcategory_id IS NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'jobs_category_subcategory_fkey' AND conrelid = 'jobs'::regclass
  ) THEN
    ALTER TABLE jobs ADD CONSTRAINT jobs_category_subcategory_fkey
      FOREIGN KEY (category, subcategory_id) REFERENCES subcategories(category, id);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS jobs_employer_posted_idx ON jobs (employer_id, posted_at DESC);

COMMIT;
