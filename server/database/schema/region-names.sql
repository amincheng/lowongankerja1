BEGIN;

CREATE OR REPLACE FUNCTION normalized_region_name(region_name text, is_district boolean)
RETURNS text LANGUAGE sql IMMUTABLE STRICT AS $$
  SELECT CASE WHEN is_district THEN
    'Kec. ' || regexp_replace(trimmed.name, '^(kecamatan|kec[.])[[:space:]]+(?=[^[:space:]])', '', 'i')
  ELSE
    regexp_replace(
      regexp_replace(trimmed.name, '^kota([[:space:]]+administrasi)?[[:space:]]+(?=[^[:space:]])', '', 'i'),
      '^(kabupaten|kab[.])[[:space:]]+(?=[^[:space:]])', 'Kab. ', 'i'
    )
  END
  FROM (SELECT regexp_replace(region_name, '^[[:space:]]+|[[:space:]]+$', '', 'g') AS name) AS trimmed;
$$;

CREATE OR REPLACE FUNCTION normalize_region_name()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.name := normalized_region_name(NEW.name, TG_TABLE_NAME = 'districts');
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS strip_administrative_city_prefix ON cities;
DROP FUNCTION IF EXISTS strip_administrative_city_prefix();

CREATE OR REPLACE TRIGGER normalize_region_name
  BEFORE INSERT OR UPDATE OF name ON cities
  FOR EACH ROW EXECUTE FUNCTION normalize_region_name();

CREATE OR REPLACE TRIGGER normalize_region_name
  BEFORE INSERT OR UPDATE OF name ON districts
  FOR EACH ROW EXECUTE FUNCTION normalize_region_name();

UPDATE cities SET name = name WHERE name IS DISTINCT FROM normalized_region_name(name, false);
UPDATE districts SET name = name WHERE name IS DISTINCT FROM normalized_region_name(name, true);

COMMIT;
