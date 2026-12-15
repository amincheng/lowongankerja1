BEGIN;

ALTER TABLE categories ADD COLUMN IF NOT EXISTS candidate_listing_enabled boolean NOT NULL DEFAULT true;

ALTER TABLE candidate_promotions
  ADD COLUMN IF NOT EXISTS category text REFERENCES categories(name) ON UPDATE CASCADE,
  ADD COLUMN IF NOT EXISTS subcategory_id integer,
  ADD COLUMN IF NOT EXISTS details jsonb NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS whatsapp_number text,
  ADD COLUMN IF NOT EXISTS verified_whatsapp text,
  ADD COLUMN IF NOT EXISTS whatsapp_visible boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS chat_allowed boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS share_cv boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS shared_cv_id integer REFERENCES candidate_cv_files(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS hired_at timestamptz,
  ADD COLUMN IF NOT EXISTS moderated_at timestamptz,
  ADD COLUMN IF NOT EXISTS expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS reminder_claimed_at timestamptz,
  ADD COLUMN IF NOT EXISTS reminder_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

DO $$
BEGIN
  INSERT INTO schema_migrations (name) VALUES ('butuh_kerjaan_v1') ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN; END IF;

  ALTER TABLE candidate_promotions ADD CONSTRAINT promotion_subcategory_fkey
    FOREIGN KEY (category, subcategory_id) REFERENCES subcategories(category, id) ON UPDATE CASCADE;
  -- Existing ads need consent, required fields and a verified number before going live again.
  UPDATE candidate_promotions SET published_at = NULL WHERE published_at IS NOT NULL;
  INSERT INTO employment_types (name) VALUES ('Harian / Lepas') ON CONFLICT DO NOTHING;
END $$;

DO $$
BEGIN
  INSERT INTO schema_migrations (name) VALUES ('butuh_kerjaan_catalog_v1') ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN; END IF;

  UPDATE categories SET candidate_listing_enabled = false
  WHERE slug IN ('teknologi', 'desain', 'pemasaran', 'keuangan', 'sumber-daya-manusia', 'operasional');
  INSERT INTO skills (skill_group, name)
  SELECT skill_group, name FROM (VALUES ('Transportasi & Otomotif', 'SIM A'),
    ('Rumah Tangga & Pengasuhan', 'Memasak'), ('Pertukangan & Perbaikan', 'Las Listrik')) AS catalog(skill_group, name)
  WHERE NOT EXISTS (SELECT FROM skills AS existing WHERE lower(existing.name) = lower(catalog.name))
  ON CONFLICT (skill_group, name) DO NOTHING;
END $$;

CREATE TABLE IF NOT EXISTS promotion_whatsapp_challenges (
  user_id integer PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  number text NOT NULL,
  attempt_id uuid NOT NULL,
  provider_id text,
  expires_at timestamptz NOT NULL,
  checks smallint NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS promotion_otp_requests (
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  number text NOT NULL,
  requested_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS promotion_otp_user_idx ON promotion_otp_requests (user_id, requested_at);
CREATE INDEX IF NOT EXISTS promotion_otp_number_idx ON promotion_otp_requests (number, requested_at);

CREATE TABLE IF NOT EXISTS promotion_contact_reveals (
  employer_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  revealed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS promotion_contact_employer_idx ON promotion_contact_reveals (employer_id, revealed_at);

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'loker1_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON promotion_whatsapp_challenges TO loker1_app;
    GRANT SELECT, INSERT, DELETE ON promotion_otp_requests, promotion_contact_reveals TO loker1_app;
  END IF;
END $$;

COMMIT;
