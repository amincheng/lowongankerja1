BEGIN;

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

COMMIT;
