BEGIN;

ALTER TABLE job_seeker_profiles
  ADD COLUMN IF NOT EXISTS signup_country_code text REFERENCES countries(code);

ALTER TABLE candidate_promotions ADD COLUMN IF NOT EXISTS contact_email text
  CHECK (char_length(contact_email) BETWEEN 3 AND 254);

COMMIT;
