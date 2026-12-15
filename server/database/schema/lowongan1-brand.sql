BEGIN;

CREATE FUNCTION pg_temp.lowongan1_brand_copy(copy text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT AS $$
  SELECT regexp_replace(
    replace(copy, 'LowonganKerja1', 'Lowongan1'),
    'https?://(www[.])?lowongankerja1[.]com(?![[:alnum:].-])', 'https://www.lowongan1.com', 'gi'
  );
$$;

UPDATE home_page_settings
SET page_title = pg_temp.lowongan1_brand_copy(page_title)
WHERE page_title IS DISTINCT FROM pg_temp.lowongan1_brand_copy(page_title);

UPDATE categories
SET page_title = pg_temp.lowongan1_brand_copy(page_title)
WHERE page_title IS DISTINCT FROM pg_temp.lowongan1_brand_copy(page_title);

UPDATE subcategories
SET page_title = pg_temp.lowongan1_brand_copy(page_title)
WHERE page_title IS DISTINCT FROM pg_temp.lowongan1_brand_copy(page_title);

UPDATE site_copy
SET value = pg_temp.lowongan1_brand_copy(value::text)::jsonb, revision = revision + 1
WHERE value IS DISTINCT FROM pg_temp.lowongan1_brand_copy(value::text)::jsonb;

UPDATE article_translations
SET title = pg_temp.lowongan1_brand_copy(title), excerpt = pg_temp.lowongan1_brand_copy(excerpt),
    body = pg_temp.lowongan1_brand_copy(body::text)::jsonb
WHERE (title, excerpt, body) IS DISTINCT FROM
  (pg_temp.lowongan1_brand_copy(title), pg_temp.lowongan1_brand_copy(excerpt), pg_temp.lowongan1_brand_copy(body::text)::jsonb);

DROP FUNCTION pg_temp.lowongan1_brand_copy(text);

COMMIT;
