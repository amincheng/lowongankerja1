import { pool } from '../../database/pool.js';

export const isCountryCode = code => typeof code === 'string' && /^[A-Z]{2}$/.test(code);
export const isProvinceCode = code => typeof code === 'string' && /^[A-Z0-9-]{1,30}$/.test(code);
export const isDistrictCode = code => typeof code === 'string' && /^[A-Z0-9.-]{1,30}$/.test(code);

export function regionCodes(countryCode, provinceCode, cityCode) {
  return isCountryCode(countryCode) && isProvinceCode(provinceCode) && isDistrictCode(cityCode);
}

export function tagCoversRegion(tagId, country, province, city, district) {
  return `EXISTS (
    SELECT 1 FROM location_tag_regions AS scope
    WHERE scope.tag_id = ${tagId} AND scope.country_code = ${country} AND scope.province_code = ${province}
      AND (scope.city_code IS NULL OR scope.city_code = ${city})
      AND (${district} IS NULL OR scope.district_code IS NULL OR scope.district_code = ${district})
  )`;
}

export async function listTags(countryCode, provinceCode, cityCode, includeInactive = false) {
  const { rows } = await pool.query(
    `SELECT location_tags.id, location_tags.name, location_tags.active, type_code AS "typeCode",
       location_tag_types.name AS "typeName", scope."districtCodes", scope."districtName",
       CASE WHEN cardinality(scope."districtCodes") = 1 THEN scope."districtCodes"[1] END AS "districtCode"
     FROM location_tags JOIN location_tag_types ON location_tag_types.code = type_code
     JOIN LATERAL (
       SELECT CASE WHEN bool_or(coverage.district_code IS NULL) THEN ARRAY[]::text[]
         ELSE array_agg(coverage.district_code ORDER BY coverage.district_code) END AS "districtCodes",
         CASE WHEN NOT bool_or(coverage.district_code IS NULL) THEN string_agg(districts.name, ' · ' ORDER BY districts.name) END AS "districtName"
       FROM location_tag_regions AS coverage LEFT JOIN districts
         ON (districts.country_code, districts.province_code, districts.city_code, districts.code) =
            (coverage.country_code, coverage.province_code, coverage.city_code, coverage.district_code)
       WHERE coverage.tag_id = location_tags.id AND coverage.country_code = $1 AND coverage.province_code = $2
         AND (coverage.city_code IS NULL OR coverage.city_code = $3)
       HAVING count(*) > 0
     ) AS scope ON true
     WHERE active OR $4 ORDER BY active DESC, location_tags.name, location_tags.id`,
    [countryCode, provinceCode, cityCode, includeInactive]
  );
  return rows;
}
