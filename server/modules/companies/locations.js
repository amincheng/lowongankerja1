import { pool } from '../../database/pool.js';
import { positiveId } from '../access/policy.js';
import { regionCodes } from '../locations/tags.js';

const locationColumns = `company_locations.id, label, address, active,
  company_locations.country_code AS "countryCode", company_locations.province_code AS "provinceCode",
  company_locations.city_code AS "cityCode", provinces.name AS "provinceName", cities.name AS "cityName",
  company_locations.type_code AS "typeCode", location_tag_types.name AS "typeName",
  company_locations.master_tag_id AS "masterTagId"`;

async function readLocations(companyId, locationId = null) {
  const { rows } = await pool.query(
    `SELECT ${locationColumns}
     FROM company_locations
     JOIN provinces ON provinces.country_code = company_locations.country_code
       AND provinces.code = company_locations.province_code
     JOIN cities ON cities.country_code = company_locations.country_code
       AND cities.province_code = company_locations.province_code AND cities.code = company_locations.city_code
     LEFT JOIN location_tag_types ON location_tag_types.code = company_locations.type_code
     WHERE company_id = $1 AND ($2::integer IS NULL OR company_locations.id = $2)
     ORDER BY active DESC, label, company_locations.id`,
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

  const { countryCode, provinceCode, cityCode, label, typeCode, masterTagId = null, address = '', active = true } = req.body ?? {};
  if (!regionCodes(countryCode, provinceCode, cityCode) ||
      typeof label !== 'string' || !label.trim() || label.length > 120 || label.includes('\0') ||
      typeof typeCode !== 'string' || !/^[a-z]{1,25}$/.test(typeCode) ||
      (masterTagId !== null && (!Number.isInteger(masterTagId) || masterTagId < 1 || masterTagId > 2147483647)) ||
      typeof address !== 'string' || address.length > 300 || address.includes('\0') ||
      typeof active !== 'boolean') {
    return res.status(400).json({ error: 'Isi nama lokasi, pilih provinsi dan kabupaten/kota yang valid, lalu periksa alamat.' });
  }

  const companyId = res.locals.company.id;
  const { rows: [result] } = await pool.query(
    `WITH region AS (
       SELECT cities.country_code, cities.province_code, cities.code,
         COALESCE(location_tags.name, $5) AS label, COALESCE(location_tags.type_code, location_tag_types.code) AS type_code,
         location_tags.id AS master_tag_id
       FROM cities JOIN location_tag_types ON location_tag_types.code = $9
       LEFT JOIN location_tags ON location_tags.id = $10 AND location_tags.country_code = $2
         AND location_tags.province_code = $3 AND location_tags.city_code = $4
         AND (location_tags.active OR EXISTS (
           SELECT 1 FROM company_locations AS previous WHERE previous.id = $8 AND previous.company_id = $1
             AND previous.master_tag_id = location_tags.id
         ))
       WHERE cities.country_code = $2 AND cities.province_code = $3 AND cities.code = $4
         AND ($10::integer IS NULL OR location_tags.id IS NOT NULL)
     ), saved AS (
       ${updating ? `UPDATE company_locations SET country_code = region.country_code, province_code = region.province_code,
         city_code = region.code, label = region.label, address = $6, active = $7,
         type_code = region.type_code, master_tag_id = region.master_tag_id
         FROM region WHERE company_locations.company_id = $1 AND company_locations.id = $8::integer
         RETURNING company_locations.id` : `INSERT INTO company_locations
         (company_id, country_code, province_code, city_code, label, address, active, type_code, master_tag_id)
         SELECT $1, country_code, province_code, code, label, $6, $7, type_code, master_tag_id FROM region
         RETURNING id`}
     )
     SELECT EXISTS (SELECT 1 FROM region) AS "validRegion", (SELECT id FROM saved) AS id`,
    [companyId, countryCode, provinceCode, cityCode, label.trim(), address.trim(), active, locationId, typeCode, masterTagId]
  );
  if (!result.validRegion) return res.status(400).json({ error: 'Periksa wilayah, jenis lokasi, atau status tag master yang dipilih.' });
  if (!result.id) return res.status(404).json({ error: 'Lokasi perusahaan tidak ditemukan.' });
  const [location] = await readLocations(companyId, result.id);
  res.status(updating ? 200 : 201).json({ location });
}
