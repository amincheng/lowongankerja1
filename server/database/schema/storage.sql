BEGIN;

CREATE TABLE IF NOT EXISTS candidate_cv_files (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id integer NOT NULL REFERENCES job_seeker_profiles(user_id) ON DELETE CASCADE,
  object_key text NOT NULL UNIQUE,
  filename text NOT NULL,
  size_bytes integer NOT NULL CHECK (size_bytes BETWEEN 1 AND 8388608),
  is_current boolean NOT NULL DEFAULT true,
  uploaded_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, user_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS candidate_cv_current_idx ON candidate_cv_files (user_id) WHERE is_current;

ALTER TABLE applications ADD COLUMN IF NOT EXISTS cv_file_id integer;
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_constraint WHERE conname = 'applications_cv_file_fk' AND conrelid = 'applications'::regclass) THEN
    ALTER TABLE applications ADD CONSTRAINT applications_cv_file_fk
      FOREIGN KEY (cv_file_id, applicant_id) REFERENCES candidate_cv_files(id, user_id) ON DELETE SET NULL (cv_file_id);
  END IF;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'loker1_app') THEN
    GRANT SELECT, INSERT ON candidate_cv_files TO loker1_app;
    GRANT UPDATE (is_current) ON candidate_cv_files TO loker1_app;
  END IF;
END $$;

COMMIT;
