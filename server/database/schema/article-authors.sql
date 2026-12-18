ALTER TABLE articles ADD COLUMN IF NOT EXISTS created_by integer REFERENCES users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS articles_creator_idx ON articles (created_by, id) WHERE deleted_at IS NULL;
