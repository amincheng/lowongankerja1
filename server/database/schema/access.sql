BEGIN;

ALTER TABLE company_memberships
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('pending', 'active', 'inactive')),
  ADD COLUMN IF NOT EXISTS permissions text[] NOT NULL DEFAULT ARRAY['publish_jobs', 'view_applications']
    CHECK (permissions <@ ARRAY['publish_jobs', 'view_applications', 'edit_company', 'manage_recruitment']::text[]);

CREATE TABLE IF NOT EXISTS support_access (
  user_id integer PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  permissions text[] NOT NULL DEFAULT '{}'
    CHECK (permissions <@ ARRAY['view_operations', 'view_companies', 'view_memberships', 'manage_job_publication', 'activate_users']::text[])
);

INSERT INTO support_access (user_id, permissions)
SELECT id, ARRAY['view_operations'] FROM users WHERE role = 'support'
ON CONFLICT DO NOTHING;

COMMIT;
