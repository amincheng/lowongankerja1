BEGIN;

ALTER TABLE categories ADD COLUMN IF NOT EXISTS slug text CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
ALTER TABLE subcategories ADD COLUMN IF NOT EXISTS slug text CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
CREATE UNIQUE INDEX IF NOT EXISTS categories_slug_idx ON categories (slug);
CREATE UNIQUE INDEX IF NOT EXISTS subcategories_category_slug_idx ON subcategories (category, slug);

CREATE FUNCTION pg_temp.taxonomy_slug(name text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT AS $$
  SELECT trim(BOTH '-' FROM left(regexp_replace(
    regexp_replace(lower(normalize(name, NFKD)), U&'[\0300-\036F]', '', 'g'),
    '[^a-z0-9]+', '-', 'g'
  ), 140));
$$;

DO $$
DECLARE
  item record;
  base text;
  candidate text;
  suffix integer;
BEGIN
  FOR item IN SELECT name FROM categories WHERE slug IS NULL ORDER BY name LOOP
    base := COALESCE(NULLIF(pg_temp.taxonomy_slug(item.name), ''), 'kategori');
    candidate := base;
    suffix := 1;
    WHILE EXISTS (SELECT 1 FROM categories WHERE slug = candidate) LOOP
      suffix := suffix + 1;
      candidate := base || '-' || suffix;
    END LOOP;
    UPDATE categories SET slug = candidate WHERE name = item.name;
  END LOOP;

  FOR item IN SELECT id, category, name FROM subcategories WHERE slug IS NULL ORDER BY id LOOP
    base := COALESCE(NULLIF(pg_temp.taxonomy_slug(item.name), ''), 'subkategori');
    candidate := base;
    suffix := 1;
    WHILE EXISTS (SELECT 1 FROM subcategories WHERE category = item.category AND slug = candidate) LOOP
      suffix := suffix + 1;
      candidate := base || '-' || suffix;
    END LOOP;
    UPDATE subcategories SET slug = candidate WHERE id = item.id;
  END LOOP;
END $$;

DROP FUNCTION pg_temp.taxonomy_slug(text);

WITH first_run AS (
  INSERT INTO schema_migrations (name) VALUES ('homepage_title_terbaru_terpercaya_v1')
  ON CONFLICT DO NOTHING RETURNING name
)
UPDATE home_page_settings SET page_title = 'Lowongan Kerja Terbaru & Terpercaya | LowonganKerja1'
WHERE singleton AND EXISTS (SELECT 1 FROM first_run);

COMMIT;
