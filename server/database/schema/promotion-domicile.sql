BEGIN;

-- Signup records an ISO country even when that country has no local geography.
ALTER TABLE job_seeker_profiles DROP CONSTRAINT IF EXISTS job_seeker_profiles_signup_country_code_fkey;

DO $$
BEGIN
  INSERT INTO schema_migrations (name) VALUES ('promotion_domicile_v1') ON CONFLICT DO NOTHING;
  IF FOUND THEN
    ALTER TABLE job_seeker_profiles ADD CONSTRAINT job_seeker_profiles_signup_country_code_format
      CHECK (signup_country_code ~ '^[A-Z]{2}$');
  END IF;
END $$;

COMMIT;
