BEGIN;

ALTER TABLE job_seeker_profiles ADD COLUMN IF NOT EXISTS education_background text NOT NULL DEFAULT ''
  CHECK (char_length(education_background) <= 1000);

DO $$
BEGIN
  INSERT INTO schema_migrations (name) VALUES ('shared_education_levels_v1') ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN; END IF;

  -- Old recruitment codes started at SMP and used separate codes for S2 and S3.
  UPDATE jobs SET min_education = min_education + 1, content_revision = content_revision + 1
    WHERE min_education BETWEEN 1 AND 5;
  UPDATE applications SET candidate_education = candidate_education + 1 WHERE candidate_education BETWEEN 1 AND 5;
END $$;

COMMIT;
