BEGIN;
CREATE TABLE IF NOT EXISTS email_settings (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  encrypted_config text NOT NULL
);
DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'loker1_app') THEN
    GRANT SELECT, INSERT, UPDATE ON email_settings TO loker1_app;
  END IF;
END $$;
COMMIT;
