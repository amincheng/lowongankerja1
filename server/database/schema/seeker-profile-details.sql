BEGIN;

ALTER TABLE job_seeker_profiles
  ADD COLUMN IF NOT EXISTS whatsapp text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS education_level smallint CHECK (education_level BETWEEN 1 AND 6),
  ADD COLUMN IF NOT EXISTS country_code text,
  ADD COLUMN IF NOT EXISTS province_code text,
  ADD COLUMN IF NOT EXISTS city_code text,
  ADD COLUMN IF NOT EXISTS district_code text,
  ADD COLUMN IF NOT EXISTS photo_version uuid,
  ADD COLUMN IF NOT EXISTS local_photo bytea CHECK (octet_length(local_photo) < 100000);

DO $$
BEGIN
  INSERT INTO schema_migrations (name) VALUES ('seeker_profile_details_v1') ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN; END IF;

  ALTER TABLE job_seeker_profiles
    ADD CONSTRAINT seeker_profile_district_fk FOREIGN KEY (country_code, province_code, city_code, district_code)
      REFERENCES districts(country_code, province_code, city_code, code) MATCH FULL,
    ADD CONSTRAINT seeker_profile_photo_version_check CHECK (local_photo IS NULL OR photo_version IS NOT NULL);

  UPDATE job_seeker_profiles SET education_level = LEAST(education + 1, 6) WHERE education IS NOT NULL;
END $$;

COMMIT;
