BEGIN;

CREATE TABLE IF NOT EXISTS skill_suggestions (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 120),
  name_key text GENERATED ALWAYS AS (regexp_replace(lower(name), '[^[:alnum:]+#]', '', 'g')) STORED,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS skill_suggestions_pending_name_idx ON skill_suggestions (name_key) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS skill_suggestions_user_idx ON skill_suggestions (user_id);

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'loker1_app') THEN
    GRANT SELECT, INSERT, UPDATE ON skill_suggestions TO loker1_app;
    GRANT USAGE ON SEQUENCE skill_suggestions_id_seq TO loker1_app;
  END IF;
END $$;

COMMIT;
