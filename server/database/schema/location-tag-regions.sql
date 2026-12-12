BEGIN;

CREATE TABLE IF NOT EXISTS location_tag_regions (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tag_id integer NOT NULL REFERENCES location_tags(id) ON DELETE CASCADE,
  country_code text NOT NULL,
  province_code text NOT NULL,
  city_code text,
  district_code text,
  CHECK (district_code IS NULL OR city_code IS NOT NULL),
  FOREIGN KEY (country_code, province_code) REFERENCES provinces(country_code, code),
  FOREIGN KEY (country_code, province_code, city_code) REFERENCES cities(country_code, province_code, code),
  FOREIGN KEY (country_code, province_code, city_code, district_code) REFERENCES districts(country_code, province_code, city_code, code),
  UNIQUE NULLS NOT DISTINCT (tag_id, country_code, province_code, city_code, district_code)
);

CREATE INDEX IF NOT EXISTS location_tag_regions_scope_idx
  ON location_tag_regions (country_code, province_code, city_code, district_code, tag_id);

ALTER TABLE location_tags
  ALTER COLUMN country_code DROP NOT NULL,
  ALTER COLUMN province_code DROP NOT NULL,
  ALTER COLUMN city_code DROP NOT NULL;

INSERT INTO location_tag_regions (tag_id, country_code, province_code, city_code, district_code)
SELECT id, country_code, province_code, city_code, district_code FROM location_tags WHERE city_code IS NOT NULL
ON CONFLICT DO NOTHING;

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'loker1_app') THEN
    GRANT SELECT, INSERT, DELETE ON location_tag_regions TO loker1_app;
  END IF;
END $$;

COMMIT;
