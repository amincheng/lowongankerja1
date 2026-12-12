BEGIN;

CREATE TABLE IF NOT EXISTS site_copy (
  key text PRIMARY KEY CHECK (key IN ('tentang-kami', 'kebijakan-privasi', 'syarat-ketentuan', 'copyright')),
  value jsonb NOT NULL,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0)
);

CREATE TABLE IF NOT EXISTS candidate_promotions (
  user_id integer PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  code uuid NOT NULL UNIQUE,
  display_name text NOT NULL DEFAULT '',
  headline text NOT NULL DEFAULT '',
  location text NOT NULL DEFAULT '',
  summary text NOT NULL DEFAULT '',
  published_at timestamptz,
  photo_version uuid,
  local_photo bytea CHECK (octet_length(local_photo) < 100000),
  CHECK (local_photo IS NULL OR photo_version IS NOT NULL),
  CHECK (published_at IS NULL OR
    (btrim(display_name) <> '' AND btrim(headline) <> '' AND btrim(location) <> '' AND btrim(summary) <> ''))
);

CREATE INDEX IF NOT EXISTS candidate_promotions_published_idx
  ON candidate_promotions (published_at DESC, code) WHERE published_at IS NOT NULL;

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'loker1_app') THEN
    GRANT SELECT, INSERT, UPDATE ON site_copy, candidate_promotions TO loker1_app;
  END IF;
END $$;

COMMIT;
