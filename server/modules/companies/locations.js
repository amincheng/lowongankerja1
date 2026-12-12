import { pool } from '../../database/pool.js';
import { positiveId } from '../access/policy.js';
import { isDistrictCode, regionCodes, tagCoversRegion } from '../locations/tags.js';

const locationColumns = `company_locations.id, label, address, company_locations.active,
  company_locations.country_code AS "countryCode", company_locations.province_code AS "provinceCode",
  company_locations.city_code AS "cityCode", provinces.name AS "provinceName", cities.name AS "cityName",
  company_locations.district_code AS "districtCode", districts.name AS "districtName",
  company_locations.type_code AS "typeCode", location_tag_types.name AS "typeName",
  company_locations.master_tag_id AS "masterTagId",
  (location_tags.active AND ${tagCoversRegion('location_tags.id', 'company_locations.country_code',
    'company_locations.province_code', 'company_locations.city_code', 'company_locations.district_code')}) AS "masterTagActive"`;

async function readLocations(companyId, locationId = null) {
  const { rows } = await pool.query(
    `SELECT ${locationColumns}
     FROM company_locations
     JOIN provinces ON provinces.country_code = company_locations.country_code
       AND provinces.code = company_locations.province_code
     JOIN cities ON cities.country_code = company_locations.country_code
       AND cities.province_code = company_locations.province_code AND cities.code = company_locations.city_code
     LEFT JOIN districts ON (districts.country_code, districts.province_code, districts.city_code, districts.code) =
       (company_locations.country_code, company_locations.province_code, company_locations.city_code, company_locations.district_code)
     LEFT JOIN location_tag_types ON location_tag_types.code = company_locations.type_code
     LEFT JOIN location_tags ON location_tags.id = company_locations.master_tag_id
     WHERE company_id = $1 AND ($2::integer IS NULL OR company_locations.id = $2)
     ORDER BY company_locations.active DESC, label, company_locations.id`,
    [companyId, locationId]
  );
  return rows;
}

export async function listLocations(_req, res) {
  res.json({ locations: await readLocations(res.locals.company.id) });
}

export async function saveLocation(req, res) {
  const updating = req.method === 'PUT';
  const locationId = updating ? positiveId(req.params.locationId) : null;
  if (updating && !locationId) return res.status(404).json({ error: 'Lokasi perusahaan tidak ditemukan.' });

  const { countryCode, provinceCode, cityCode, districtCode = null, masterTagId = null, address = '', active = true } = req.body ?? {};
  if (!regionCodes(countryCode, provinceCode, cityCode) ||
      (districtCode !== null && districtCode !== '' && !isDistrictCode(districtCode)) ||
      (masterTagId !== null && (!Number.isInteger(masterTagId) || masterTagId < 1 || masterTagId > 2147483647)) ||
      typeof address !== 'string' || address.length > 300 || address.includes('\0') || typeof active !== 'boolean') {
    return res.status(400).json({ error: 'Pilih wilayah yang valid dan periksa alamat.' });
  }

  const companyId = res.locals.company.id;
  const { rows: [result] } = await pool.query(
    `WITH region AS (
       SELECT cities.country_code, cities.province_code, cities.code, districts.code AS district_code,
         COALESCE(location_tags.name, districts.name, cities.name) AS label,
         location_tags.type_code, location_tags.id AS master_tag_id
       FROM cities
       LEFT JOIN districts ON (districts.country_code, districts.province_code, districts.city_code, districts.code) = ($2, $3, $4, $5)
       LEFT JOIN location_tags ON location_tags.id = $9 AND (
         (location_tags.active AND ${tagCoversRegion('location_tags.id', '$2', '$3', '$4', '$5::text')}) OR EXISTS (
           SELECT 1 FROM company_locations AS previous WHERE previous.id = $8 AND previous.company_id = $1
             AND previous.master_tag_id = location_tags.id
             AND (previous.country_code, previous.province_code, previous.city_code) = ($2, $3, $4)
             AND previous.district_code IS NOT DISTINCT FROM $5
         ))
       WHERE (cities.country_code, cities.province_code, cities.code) = ($2, $3, $4)
         AND ($5 IS NULL OR districts.code IS NOT NULL)
         AND ($9::integer IS NULL OR location_tags.id IS NOT NULL)
     ), saved AS (
       ${updating ? `UPDATE company_locations SET country_code = region.country_code, province_code = region.province_code,
         city_code = region.code, district_code = region.district_code, label = region.label, address = $6, active = $7,
         type_code = region.type_code, master_tag_id = region.master_tag_id
         FROM region WHERE company_locations.company_id = $1 AND company_locations.id = $8
         RETURNING company_locations.id` : `INSERT INTO company_locations
         (company_id, country_code, province_code, city_code, district_code, label, address, active, type_code, master_tag_id)
         SELECT $1, country_code, province_code, code, district_code, label, $6, $7, type_code, master_tag_id FROM region
         RETURNING id`}
     )
     SELECT EXISTS (SELECT 1 FROM region) AS "validRegion", (SELECT id FROM saved) AS id`,
    [companyId, countryCode, provinceCode, cityCode, districtCode || null, address.trim(), active, locationId, masterTagId]
  );
  if (!result.validRegion) return res.status(400).json({ error: 'Periksa wilayah atau tag master yang dipilih.' });
  if (!result.id) return res.status(404).json({ error: 'Lokasi perusahaan tidak ditemukan.' });
  const [location] = await readLocations(companyId, result.id);
  res.status(updating ? 200 : 201).json({ location });
}
