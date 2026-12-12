BEGIN;

CREATE TABLE IF NOT EXISTS region_groups (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  active boolean NOT NULL DEFAULT true
);
CREATE UNIQUE INDEX IF NOT EXISTS region_groups_name_idx ON region_groups (lower(name));

CREATE TABLE IF NOT EXISTS region_group_cities (
  region_group_id integer NOT NULL REFERENCES region_groups(id) ON DELETE CASCADE,
  country_code text NOT NULL,
  province_code text NOT NULL,
  city_code text NOT NULL,
  PRIMARY KEY (region_group_id, country_code, province_code, city_code),
  FOREIGN KEY (country_code, province_code, city_code) REFERENCES cities(country_code, province_code, code)
);

WITH first_run AS (
  INSERT INTO schema_migrations (name) VALUES ('region_groups_v1') ON CONFLICT DO NOTHING RETURNING name
), seed(name, city_codes) AS (VALUES
  ('Jabodetabek', ARRAY['31.71','31.72','31.73','31.74','31.75','32.01','32.16','32.71','32.75','32.76','36.03','36.71','36.74']),
  ('Bandung Raya', ARRAY['32.04','32.17','32.73','32.77']),
  ('Surabaya dan Sekitarnya', ARRAY['35.15','35.25','35.78'])
), inserted AS (
  INSERT INTO region_groups (name)
  SELECT seed.name FROM seed CROSS JOIN first_run ON CONFLICT DO NOTHING RETURNING id, name
)
INSERT INTO region_group_cities (region_group_id, country_code, province_code, city_code)
SELECT inserted.id, cities.country_code, cities.province_code, cities.code
FROM inserted JOIN seed USING (name)
JOIN cities ON cities.country_code = 'ID' AND cities.code = ANY(seed.city_codes);

ALTER TABLE jobs
  ADD COLUMN IF NOT EXISTS publication_status text NOT NULL DEFAULT 'active'
    CHECK (publication_status IN ('active','employer_inactive','admin_inactive','reactivation_requested')),
  ADD COLUMN IF NOT EXISTS publication_updated_at timestamptz,
  ADD COLUMN IF NOT EXISTS min_experience_months smallint CHECK (min_experience_months BETWEEN 0 AND 960);
CREATE INDEX IF NOT EXISTS jobs_publication_status_idx ON jobs (publication_status, id DESC);

ALTER TABLE users ADD COLUMN IF NOT EXISTS activation_pending boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS users_activation_pending_idx ON users (id DESC) WHERE activation_pending;
ALTER TABLE job_seeker_profiles ADD COLUMN IF NOT EXISTS experience_months smallint CHECK (experience_months BETWEEN 0 AND 960);
ALTER TABLE applications ADD COLUMN IF NOT EXISTS candidate_experience_months smallint CHECK (candidate_experience_months BETWEEN 0 AND 960);

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_constraint WHERE conrelid = 'support_access'::regclass AND conname = 'support_access_permissions_check'
      AND position('manage_job_publication' IN pg_get_constraintdef(oid)) = 0) THEN
    ALTER TABLE support_access DROP CONSTRAINT support_access_permissions_check;
    ALTER TABLE support_access ADD CONSTRAINT support_access_permissions_check
      CHECK (permissions <@ ARRAY['view_operations','view_companies','view_memberships','manage_job_publication','activate_users']::text[]);
  END IF;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'loker1_app') THEN
    GRANT SELECT, INSERT, UPDATE ON region_groups TO loker1_app;
    GRANT SELECT, INSERT, DELETE ON region_group_cities TO loker1_app;
    GRANT UPDATE (publication_status, publication_updated_at) ON jobs TO loker1_app;
    GRANT UPDATE (activation_pending) ON users TO loker1_app;
  END IF;
END $$;

COMMIT;
