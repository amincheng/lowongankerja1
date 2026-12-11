BEGIN;

CREATE TABLE IF NOT EXISTS districts (
  country_code text NOT NULL,
  province_code text NOT NULL,
  city_code text NOT NULL,
  code text NOT NULL,
  name text NOT NULL,
  PRIMARY KEY (country_code, province_code, city_code, code),
  FOREIGN KEY (country_code, province_code, city_code) REFERENCES cities(country_code, province_code, code)
);

ALTER TABLE location_tags ADD COLUMN IF NOT EXISTS district_code text;
ALTER TABLE company_locations ADD COLUMN IF NOT EXISTS district_code text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
    WHERE conname = 'location_tags_district_fk' AND conrelid = 'location_tags'::regclass) THEN
    ALTER TABLE location_tags ADD CONSTRAINT location_tags_district_fk
      FOREIGN KEY (country_code, province_code, city_code, district_code)
      REFERENCES districts(country_code, province_code, city_code, code);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
    WHERE conname = 'company_locations_district_fk' AND conrelid = 'company_locations'::regclass) THEN
    ALTER TABLE company_locations ADD CONSTRAINT company_locations_district_fk
      FOREIGN KEY (country_code, province_code, city_code, district_code)
      REFERENCES districts(country_code, province_code, city_code, code);
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS location_tags_district_name_idx
  ON location_tags (country_code, province_code, city_code, COALESCE(district_code, ''), type_code, lower(name));
DROP INDEX IF EXISTS location_tags_region_name_idx;

CREATE TABLE IF NOT EXISTS job_work_locations (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  job_id integer NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  country_code text NOT NULL,
  province_code text NOT NULL,
  city_code text NOT NULL,
  district_code text,
  address text NOT NULL DEFAULT '',
  FOREIGN KEY (country_code, province_code, city_code) REFERENCES cities(country_code, province_code, code),
  FOREIGN KEY (country_code, province_code, city_code, district_code)
    REFERENCES districts(country_code, province_code, city_code, code)
);

CREATE UNIQUE INDEX IF NOT EXISTS job_work_locations_region_idx
  ON job_work_locations (job_id, country_code, province_code, city_code, COALESCE(district_code, ''));

CREATE TABLE IF NOT EXISTS job_work_location_tags (
  work_location_id integer NOT NULL REFERENCES job_work_locations(id) ON DELETE CASCADE,
  tag_id integer NOT NULL REFERENCES location_tags(id),
  label text NOT NULL,
  type_code text NOT NULL REFERENCES location_tag_types(code),
  address text NOT NULL DEFAULT '',
  PRIMARY KEY (work_location_id, tag_id)
);

COMMIT;
