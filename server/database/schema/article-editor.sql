BEGIN;

ALTER TABLE articles ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

ALTER TABLE article_translations
  ADD COLUMN IF NOT EXISTS internal_links jsonb CHECK (jsonb_typeof(internal_links) = 'array'),
  ADD COLUMN IF NOT EXISTS cover_version uuid,
  ADD COLUMN IF NOT EXISTS cover_data bytea,
  ADD COLUMN IF NOT EXISTS cover_alt text,
  ADD COLUMN IF NOT EXISTS cover_credit text,
  ADD COLUMN IF NOT EXISTS edit_revision uuid,
  ADD COLUMN IF NOT EXISTS planned_publication_at timestamptz;

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'loker1_app') THEN
    GRANT INSERT ON articles, article_translations TO loker1_app;
    GRANT UPDATE (category_code, deleted_at) ON articles TO loker1_app;
    GRANT UPDATE (title, excerpt, body, published_at, internal_links, cover_version, cover_data,
      cover_alt, cover_credit, edit_revision, planned_publication_at) ON article_translations TO loker1_app;
    GRANT USAGE ON SEQUENCE articles_id_seq TO loker1_app;
  END IF;
END $$;

COMMIT;
