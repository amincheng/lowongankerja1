BEGIN;

CREATE TABLE IF NOT EXISTS employment_types (
  name text PRIMARY KEY CHECK (char_length(name) BETWEEN 1 AND 80)
);

DO $$
BEGIN
  INSERT INTO schema_migrations (name) VALUES ('employment_types_seed_v1') ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN; END IF;
  INSERT INTO employment_types (name)
    SELECT employment_type FROM jobs
    UNION SELECT name FROM (VALUES ('Penuh waktu'), ('Paruh waktu'), ('Kontrak'), ('Magang'), ('Freelance')) AS defaults(name)
    ON CONFLICT DO NOTHING;
  ALTER TABLE jobs ADD CONSTRAINT jobs_employment_type_fkey
    FOREIGN KEY (employment_type) REFERENCES employment_types(name) ON UPDATE CASCADE;
END $$;

CREATE INDEX IF NOT EXISTS jobs_employment_type_idx ON jobs (employment_type);
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS deleted_by integer REFERENCES users(id);
ALTER TABLE users ADD COLUMN IF NOT EXISTS archived_at timestamptz;
ALTER TABLE users ADD COLUMN IF NOT EXISTS chat_suspended_at timestamptz;

CREATE INDEX IF NOT EXISTS recruitment_messages_latest_idx ON recruitment_messages (conversation_id, id DESC);

CREATE TABLE IF NOT EXISTS database_backup_downloads (
  admin_id integer NOT NULL REFERENCES users(id),
  filename text NOT NULL,
  requested_at timestamptz NOT NULL DEFAULT now()
);

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'loker1_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON employment_types TO loker1_app;
    GRANT UPDATE (deleted_at, deleted_by) ON jobs TO loker1_app;
    GRANT UPDATE (archived_at, chat_suspended_at) ON users TO loker1_app;
    GRANT INSERT ON database_backup_downloads TO loker1_app;
    GRANT DELETE ON companies TO loker1_app;
  END IF;
END $$;

COMMIT;
