-- Refresh the previous site copy when it still contains the old contact rule.
UPDATE site_copy
SET value = jsonb_set(value, '{sections}', (
  SELECT jsonb_agg(
    CASE WHEN section->>'id' = 'akses-dan-berbagi' THEN
      jsonb_set(section, '{body}', to_jsonb(replace(section->>'body',
        'Perekrut berwenang perlu meminta persetujuan terpisah untuk membuka detail atau nomor WhatsApp terverifikasi.',
        'Pemberi kerja yang telah masuk dengan akun aktif dapat melihat email dan nomor WhatsApp yang Anda aktifkan. Akses profil lengkap dan CV tetap memerlukan persetujuan Anda.')))
    ELSE section END ORDER BY position
  )
  FROM jsonb_array_elements(value->'sections') WITH ORDINALITY AS items(section, position)
)), revision = revision + 1
WHERE key = 'kebijakan-privasi' AND EXISTS (
  SELECT FROM jsonb_array_elements(value->'sections') AS items(section)
  WHERE section->>'id' = 'akses-dan-berbagi'
    AND strpos(section->>'body', 'Perekrut berwenang perlu meminta persetujuan terpisah untuk membuka detail atau nomor WhatsApp terverifikasi.') > 0
);

-- Update saved copies of the ad visibility and profile-access rules.
UPDATE site_copy
SET value = jsonb_set(value, '{sections}', (
  SELECT jsonb_agg(
    CASE WHEN section->>'id' = 'akses-dan-berbagi' THEN
      jsonb_set(section, '{body}', to_jsonb(replace(replace(section->>'body',
        'pengunjung dapat melihat nama tampil, posisi, kategori, kota, dan foto pilihan Anda.',
        'pengunjung dapat melihat isi iklan, termasuk nama tampil, posisi, kategori, ringkasan pengalaman, dan foto yang Anda kirimkan.'),
        'Akses detail kandidat tetap memerlukan persetujuan Anda.',
        'Akses profil lengkap dan CV tetap memerlukan persetujuan Anda.')))
    ELSE section END ORDER BY position
  )
  FROM jsonb_array_elements(value->'sections') WITH ORDINALITY AS items(section, position)
)), revision = revision + 1
WHERE key = 'kebijakan-privasi' AND EXISTS (
  SELECT FROM jsonb_array_elements(value->'sections') AS items(section)
  WHERE section->>'id' = 'akses-dan-berbagi'
    AND (strpos(section->>'body', 'pengunjung dapat melihat nama tampil, posisi, kategori, kota, dan foto pilihan Anda.') > 0
      OR strpos(section->>'body', 'Akses detail kandidat tetap memerlukan persetujuan Anda.') > 0)
);
