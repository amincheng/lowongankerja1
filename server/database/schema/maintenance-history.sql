BEGIN;

SELECT pg_advisory_xact_lock(138214, 1);

CREATE TABLE IF NOT EXISTS maintenance_history (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  operation text NOT NULL CHECK (operation IN ('deployment', 'migration', 'database_update')),
  release text CHECK (release ~ '^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$'),
  stage text NOT NULL,
  status text NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'succeeded', 'failed')),
  started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  finished_at timestamptz,
  CHECK ((status = 'running') = (finished_at IS NULL))
);

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'loker1_app') THEN
    GRANT SELECT ON maintenance_history TO loker1_app;
  END IF;
END $$;

COMMIT;
