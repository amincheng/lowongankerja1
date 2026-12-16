BEGIN;
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS email_activation_hash text CHECK (email_activation_hash IS NULL OR NOT active),
  ADD COLUMN IF NOT EXISTS email_activation_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS email_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS email_activation_promotion boolean NOT NULL DEFAULT false;

CREATE UNIQUE INDEX IF NOT EXISTS users_email_activation_idx ON users (email_activation_hash)
  WHERE email_activation_hash IS NOT NULL;

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'loker1_app') THEN
    GRANT UPDATE (email_activation_hash, email_activation_sent_at, email_verified_at, email_activation_promotion) ON users TO loker1_app;
  END IF;
END $$;
COMMIT;
