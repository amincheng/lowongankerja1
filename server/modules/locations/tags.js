import { pool } from '../../database/pool.js';

export function regionCodes(countryCode, provinceCode, cityCode) {
  return typeof countryCode === 'string' && /^[A-Z]{2}$/.test(countryCode) &&
    typeof provinceCode === 'string' && /^[A-Z0-9-]{1,30}$/.test(provinceCode) &&
    typeof cityCode === 'string' && /^[A-Z0-9.-]{1,30}$/.test(cityCode);
}

export function isDistrictCode(code) {
  return typeof code === 'string' && /^[A-Z0-9.-]{1,30}$/.test(code);
}

export async function listTags(countryCode, provinceCode, cityCode, includeInactive = false) {
  const { rows } = await pool.query(
    `SELECT location_tags.id, location_tags.name, location_tags.active, type_code AS "typeCode",
       location_tag_types.name AS "typeName", location_tags.district_code AS "districtCode",
       districts.name AS "districtName"
     FROM location_tags JOIN location_tag_types ON location_tag_types.code = type_code
     LEFT JOIN districts ON (districts.country_code, districts.province_code, districts.city_code, districts.code) =
       (location_tags.country_code, location_tags.province_code, location_tags.city_code, location_tags.district_code)
     WHERE location_tags.country_code = $1 AND location_tags.province_code = $2 AND location_tags.city_code = $3 AND (active OR $4)
     ORDER BY active DESC, location_tags.name, location_tags.id`,
    [countryCode, provinceCode, cityCode, includeInactive]
  );
  return rows;
}
