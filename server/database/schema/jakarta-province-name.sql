BEGIN;

DO $$
DECLARE
  old_name CONSTANT text := '(^|, | · )(Daerah Khusus (Ibu[[:space:]]*Kota )?Jakarta|DKI Jakarta)(?=$|,| · )';
BEGIN
  INSERT INTO schema_migrations (name) VALUES ('jakarta_province_name_v1') ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN; END IF;

  UPDATE provinces SET name = 'Jakarta'
  WHERE country_code = 'ID' AND code = '31' AND name IS DISTINCT FROM 'Jakarta';

  -- Refresh display labels saved before the province was renamed.
  UPDATE jobs SET location = regexp_replace(location, old_name, '\1Jakarta', 'gi')
  WHERE location ~* old_name;
  UPDATE job_seeker_profiles SET location = regexp_replace(location, old_name, '\1Jakarta', 'gi')
  WHERE location ~* old_name;
  UPDATE companies SET location = regexp_replace(location, old_name, '\1Jakarta', 'gi')
  WHERE location ~* old_name;
  UPDATE companies SET profile_region = jsonb_set(profile_region, '{provinceName}', '"Jakarta"')
  WHERE profile_region @> '{"countryCode":"ID","provinceCode":"31"}'
    AND profile_region->>'provinceName' IS DISTINCT FROM 'Jakarta';

  UPDATE candidate_promotions SET location = regexp_replace(location, old_name, '\1Jakarta', 'gi')
  WHERE location ~* old_name;
  UPDATE candidate_promotions
  SET details = jsonb_set(details, '{domicile,name}',
    to_jsonb(regexp_replace(details #>> '{domicile,name}', old_name, '\1Jakarta', 'gi')))
  WHERE details #>> '{domicile,key}' ~ '^(district|city|province):ID:31(:|$)'
    AND details #>> '{domicile,name}' ~* old_name;
  WITH updated_cities AS (
    SELECT promotion.id, jsonb_agg(
      CASE WHEN item.value->>'key' LIKE 'city:ID:31:%' AND item.value->>'name' ~* old_name
        THEN jsonb_set(item.value, '{name}', to_jsonb(regexp_replace(item.value->>'name', old_name, '\1Jakarta', 'gi')))
        ELSE item.value END ORDER BY item.ordinality
    ) AS cities
    FROM candidate_promotions AS promotion
    CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(promotion.details->'preferredCities') = 'array'
      THEN promotion.details->'preferredCities' ELSE '[]'::jsonb END) WITH ORDINALITY AS item
    GROUP BY promotion.id
  )
  UPDATE candidate_promotions AS promotion
  SET details = jsonb_set(promotion.details, '{preferredCities}', updated_cities.cities)
  FROM updated_cities WHERE promotion.id = updated_cities.id
    AND promotion.details->'preferredCities' IS DISTINCT FROM updated_cities.cities;
END $$;

COMMIT;
