DO $$
BEGIN
  INSERT INTO schema_migrations (name) VALUES ('skills_hapus_entri_mirip_v1') ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN; END IF;

  WITH reviewed (skill_group, duplicate_name, retained_name) AS (
    VALUES
      ('Ritel & Operasional Toko', 'Pramuniaga Apotek', 'Penjaga Apotek & Toko Obat'),
      ('Konstruksi, Properti & Arsitektur', 'Penjaga Kost Putri / Putra', 'Penjaga Kos / Indekos'),
      ('Tukang, Pertukangan & Perbaikan Umum', 'Tukang Kunci', 'Perbaikan Kunci & Duplikat Kunci'),
      ('Kuliner, Makanan & Minuman', 'Pengemasan Vacuum Sealer', 'Pengemasan Makanan Vacuum & Cup Sealer'),
      ('Ritel & Operasional Toko', 'Penjaga Toko ATK & Fotokopi', 'Penjaga Toko Alat Tulis Kantor (ATK)'),
      ('Perikanan & Budidaya Perairan', 'Penjaga Tambak Udang & Bandeng', 'Penjaga Tambak Ikan / Udang'),
      ('Keamanan & Pengamanan', 'Pengatur Parkir / Juru Parkir Ruko', 'Penjaga Parkir / Juru Parkir')
  )
  DELETE FROM skills AS duplicate
  USING reviewed
  WHERE duplicate.skill_group = reviewed.skill_group AND duplicate.name = reviewed.duplicate_name
    AND EXISTS (SELECT FROM skills AS retained WHERE retained.name = reviewed.retained_name)
    AND NOT EXISTS (SELECT FROM job_seeker_skills WHERE skill_id = duplicate.id)
    AND NOT EXISTS (SELECT FROM job_required_skills WHERE skill_id = duplicate.id)
    AND NOT EXISTS (SELECT FROM applications WHERE candidate_skills @> ARRAY[duplicate.id])
    AND NOT EXISTS (SELECT FROM candidate_promotions WHERE details->'skillIds' @> jsonb_build_array(duplicate.id));
END $$;
