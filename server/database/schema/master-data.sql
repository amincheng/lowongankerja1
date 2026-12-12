BEGIN;

DO $$
BEGIN
  INSERT INTO schema_migrations (name) VALUES ('managed_job_taxonomy_references_v1') ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN; END IF;

  ALTER TABLE subcategories DROP CONSTRAINT subcategories_category_fkey;
  ALTER TABLE subcategories ADD CONSTRAINT subcategories_category_fkey
    FOREIGN KEY (category) REFERENCES categories(name) ON UPDATE CASCADE;
  ALTER TABLE jobs DROP CONSTRAINT jobs_category_subcategory_fkey;
  ALTER TABLE jobs ADD CONSTRAINT jobs_category_subcategory_fkey
    FOREIGN KEY (category, subcategory_id) REFERENCES subcategories(category, id) ON UPDATE CASCADE;
  ALTER TABLE jobs ADD CONSTRAINT jobs_category_fkey
    FOREIGN KEY (category) REFERENCES categories(name) ON UPDATE CASCADE;
END $$;

CREATE INDEX IF NOT EXISTS jobs_master_category_idx ON jobs (category, subcategory_id);

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'loker1_app') THEN
    GRANT INSERT, DELETE ON categories, subcategories TO loker1_app;
    GRANT UPDATE (name) ON categories, subcategories TO loker1_app;
    GRANT INSERT, UPDATE, DELETE ON skills, article_categories, article_category_translations, location_tag_types TO loker1_app;
    GRANT DELETE ON countries, provinces, cities, districts, location_tags, region_groups TO loker1_app;
  END IF;
END $$;

COMMIT;
