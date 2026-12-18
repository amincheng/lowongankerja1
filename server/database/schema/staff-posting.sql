BEGIN;

ALTER TABLE support_access DROP CONSTRAINT IF EXISTS support_access_permissions_check;
ALTER TABLE support_access ADD CONSTRAINT support_access_permissions_check
  CHECK (permissions <@ ARRAY['view_operations', 'view_companies', 'view_memberships', 'manage_job_publication',
    'activate_users', 'post_employer_jobs', 'edit_job_listings', 'delete_job_listings', 'manage_promotions', 'manage_articles',
    'write_own_articles']::text[]);

CREATE TABLE IF NOT EXISTS employer_setups (
  user_id integer PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  temporary_hash text NOT NULL,
  expires_at timestamptz
);

CREATE TABLE IF NOT EXISTS staff_job_postings (
  job_id integer PRIMARY KEY REFERENCES jobs(id) ON DELETE CASCADE,
  posted_by integer REFERENCES users(id) ON DELETE SET NULL,
  employer_id integer NOT NULL REFERENCES users(id),
  request_key uuid NOT NULL,
  company_profile text NOT NULL,
  opening text NOT NULL,
  requirements_text text NOT NULL,
  application_instructions text NOT NULL,
  notified_at timestamptz,
  test_sent_at timestamptz,
  UNIQUE (posted_by, request_key)
);

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'loker1_app') THEN
    GRANT SELECT, INSERT, DELETE ON employer_setups TO loker1_app;
    GRANT UPDATE (temporary_hash, expires_at) ON employer_setups TO loker1_app;
    GRANT SELECT, INSERT ON staff_job_postings TO loker1_app;
    GRANT UPDATE (notified_at, test_sent_at) ON staff_job_postings TO loker1_app;
    GRANT UPDATE (password_hash) ON users TO loker1_app;
  END IF;
END $$;

COMMIT;
