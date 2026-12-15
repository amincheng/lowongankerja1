WITH first_run AS (
  INSERT INTO schema_migrations (name)
  VALUES ('job_taxonomy_domestic_and_services_v1')
  ON CONFLICT (name) DO NOTHING
  RETURNING name
), catalog (category, subcategory_names) AS (
  VALUES
    ('Rumah Tangga, Pengasuhan & Perawatan Personal (Domestik)', ARRAY[
      'Asisten Rumah Tangga (ART / Pembantu)',
      'Baby Sitter & Pengasuh Anak (Nanny)',
      'Perawat Lansia / Caregiver Rumah Tangga',
      'Tukang Kebun & Perawat Kolam (Gardener)',
      'Penjaga Rumah / Vila (Caretaker)',
      'Supir Pribadi / Keluarga',
      'Koki / Juru Masak Rumah Tangga',
      'Rumah Tangga & Pengasuhan Lainnya'
    ]),
    ('Keamanan & Kebersihan (Security & Cleaning Service)', ARRAY[
      'Satpam / Security Guard',
      'Bodyguard / Pengawal Pribadi',
      'Cleaning Service / Petugas Kebersihan',
      'Housekeeping & Janitor',
      'Pest Control & Sanitasi',
      'Keamanan & Kebersihan Lainnya'
    ]),
    ('Perawatan Diri, Kecantikan & Kebugaran (Beauty & Wellness)', ARRAY[
      'Kapster / Hairstylist & Barber',
      'Beautician / Terapis Kecantikan & Facial',
      'Makeup Artist (MUA) & Nail Artist',
      'Terapis Spa & Pijat (Massage Therapist)',
      'Personal Trainer & Instruktur Gym / Yoga / Pilates',
      'Kecantikan & Kebugaran Lainnya'
    ]),
    ('Tukang, Pertukangan & Perbaikan Umum (Skilled Trades / Handyman)', ARRAY[
      'Tukang Bangunan, Batu & Cat',
      'Tukang Kayu & Furniture (Carpenter)',
      'Tukang Las (Welder)',
      'Teknisi AC & Elektronik Rumah Tangga',
      'Tukang Listrik & Pipa (Electrician & Plumber)',
      'Penjahit, Modiste & Operator Garmen',
      'Pertukangan & Perbaikan Lainnya'
    ]),
    ('Seni, Hiburan & Event (Arts, Entertainment & Events)', ARRAY[
      'MC, Host & Presenter',
      'Musisi, Penyanyi & DJ',
      'Model, Aktor & Talent Iklan',
      'Event Crew, Soundman & Lighting Technician',
      'Dekorator & Florist',
      'Seni & Hiburan Lainnya'
    ]),
    ('Sosial, Keagamaan & Non-Profit (NGO)', ARRAY[
      'Relawan & Pekerja Sosial (Social Worker)',
      'Pengurus Yayasan / Panti',
      'Pengajar Agama / Guru Ngaji / Pembina Rohani',
      'Fundraising & Community Organizer',
      'Sosial & Non-Profit Lainnya'
    ])
), added_categories AS (
  INSERT INTO categories (name, slug)
  SELECT category, trim(BOTH '-' FROM regexp_replace(lower(category), '[^a-z0-9]+', '-', 'g'))
  FROM catalog CROSS JOIN first_run
  ON CONFLICT (name) DO NOTHING
)
INSERT INTO subcategories (category, name, slug)
SELECT category, subcategory.name,
       trim(BOTH '-' FROM regexp_replace(lower(subcategory.name), '[^a-z0-9]+', '-', 'g'))
FROM catalog CROSS JOIN first_run
CROSS JOIN LATERAL unnest(subcategory_names) AS subcategory(name)
ON CONFLICT (category, name) DO NOTHING;
