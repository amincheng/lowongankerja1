BEGIN;

CREATE TABLE IF NOT EXISTS companies (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_by integer REFERENCES users(id) ON DELETE SET NULL,
  name text NOT NULL,
  industry text NOT NULL DEFAULT '',
  location text NOT NULL DEFAULT '',
  website text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS company_memberships (
  company_id integer NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner', 'member')),
  PRIMARY KEY (company_id, user_id)
);

CREATE INDEX IF NOT EXISTS company_memberships_user_idx ON company_memberships (user_id, company_id);

ALTER TABLE jobs ADD COLUMN IF NOT EXISTS company_id integer REFERENCES companies(id);
CREATE INDEX IF NOT EXISTS jobs_company_posted_idx ON jobs (company_id, posted_at DESC);

CREATE TABLE IF NOT EXISTS schema_migrations (
  name text PRIMARY KEY
);

DO $$
BEGIN
  INSERT INTO schema_migrations (name) VALUES ('company_memberships_v1') ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  INSERT INTO companies (created_by, name, industry, location, website, description)
  SELECT employer_id, name, industry, location, website, description FROM company_profiles;

  INSERT INTO companies (created_by, name, location)
  SELECT DISTINCT ON (jobs.employer_id, lower(btrim(jobs.company)))
    jobs.employer_id, btrim(jobs.company), jobs.location
  FROM jobs
  WHERE NOT EXISTS (
    SELECT 1 FROM companies
    WHERE companies.created_by IS NOT DISTINCT FROM jobs.employer_id
      AND lower(btrim(companies.name)) = lower(btrim(jobs.company))
  )
  ORDER BY jobs.employer_id, lower(btrim(jobs.company)), jobs.posted_at DESC, jobs.id DESC;

  INSERT INTO company_memberships (company_id, user_id, role)
  SELECT id, created_by, 'owner' FROM companies WHERE created_by IS NOT NULL
  ON CONFLICT DO NOTHING;

  UPDATE jobs SET company_id = (
    SELECT companies.id FROM companies
    WHERE companies.created_by IS NOT DISTINCT FROM jobs.employer_id
      AND lower(btrim(companies.name)) = lower(btrim(jobs.company))
    ORDER BY companies.id LIMIT 1
  )
  WHERE company_id IS NULL;
END $$;

COMMIT;
