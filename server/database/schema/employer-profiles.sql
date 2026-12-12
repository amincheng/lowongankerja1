BEGIN;

ALTER TABLE companies
  ADD COLUMN IF NOT EXISTS employer_type text NOT NULL DEFAULT 'company' CHECK (employer_type IN ('company', 'individual')),
  ADD COLUMN IF NOT EXISTS logo_version uuid;

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'loker1_app') THEN
    GRANT UPDATE (employer_type, logo_version) ON companies TO loker1_app;
  END IF;
END $$;

COMMIT;
