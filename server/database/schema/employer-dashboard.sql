BEGIN;

ALTER TABLE companies
  ADD COLUMN IF NOT EXISTS address text NOT NULL DEFAULT '' CHECK (char_length(address) <= 500),
  ADD COLUMN IF NOT EXISTS email text NOT NULL DEFAULT '' CHECK (char_length(email) <= 254),
  ADD COLUMN IF NOT EXISTS local_logo bytea CHECK (octet_length(local_logo) < 100000);

ALTER TABLE applications ADD COLUMN IF NOT EXISTS marked_suitable boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS company_candidate_shortlist (
  company_id integer NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  seeker_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (company_id, seeker_id)
);

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'loker1_app') THEN
    GRANT UPDATE (address, email, local_logo) ON companies TO loker1_app;
    GRANT UPDATE (marked_suitable) ON applications TO loker1_app;
    GRANT SELECT, INSERT, DELETE ON company_candidate_shortlist TO loker1_app;
  END IF;
END $$;

COMMIT;
