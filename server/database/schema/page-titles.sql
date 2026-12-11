BEGIN;

ALTER TABLE categories ADD COLUMN IF NOT EXISTS page_title text CHECK (char_length(page_title) BETWEEN 1 AND 160);
ALTER TABLE subcategories ADD COLUMN IF NOT EXISTS page_title text CHECK (char_length(page_title) BETWEEN 1 AND 160);

CREATE TABLE IF NOT EXISTS home_page_settings (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  page_title text CHECK (char_length(page_title) BETWEEN 1 AND 160)
);

INSERT INTO home_page_settings (singleton) VALUES (true) ON CONFLICT DO NOTHING;

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'loker1_app') THEN
    GRANT SELECT ON home_page_settings TO loker1_app;
    GRANT UPDATE (page_title) ON home_page_settings, categories, subcategories TO loker1_app;
  END IF;
END $$;

COMMIT;
