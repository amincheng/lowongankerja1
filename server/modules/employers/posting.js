import { randomUUID } from 'node:crypto';
import { pool } from '../../database/pool.js';
import { isDistrictCode, regionCodes } from '../locations/tags.js';

const validId = id => Number.isInteger(id) && id > 0 && id <= 2147483647;
const validText = (text, limit) => typeof text === 'string' && text.length <= limit && !text.includes('\0');

function prepareLocations(locations) {
  if (!Array.isArray(locations) || !locations.length) return null;
  const keys = new Set();
  const prepared = [];
  for (const item of locations) {
    const { countryCode, provinceCode, cityCode, districtCode = null, address = '', tagIds = [] } = item ?? {};
    if (!regionCodes(countryCode, provinceCode, cityCode) ||
        (districtCode !== null && districtCode !== '' && !isDistrictCode(districtCode)) ||
        !validText(address, 300) || !Array.isArray(tagIds) || tagIds.some(id => !validId(id)) ||
        new Set(tagIds).size !== tagIds.length) return null;
    const key = [countryCode, provinceCode, cityCode, districtCode || ''].join(':');
    if (keys.has(key)) return null;
    keys.add(key);
    prepared.push({
      country_code: countryCode, province_code: provinceCode, city_code: cityCode,
      district_code: districtCode || null, address: address.trim(), tag_ids: tagIds
    });
  }
  return prepared;
}

const insertPosting = `WITH allowed_company AS (
  SELECT companies.id, companies.name
  FROM companies JOIN company_memberships ON company_memberships.company_id = companies.id
  WHERE companies.id = $2 AND company_memberships.user_id = $9 AND btrim(companies.name) <> ''
    AND company_memberships.status = 'active'
    AND (company_memberships.role = 'owner' OR 'publish_jobs' = ANY(company_memberships.permissions))
  FOR SHARE OF company_memberships, companies
), requested AS (
  SELECT * FROM jsonb_to_recordset($4::jsonb) AS places(
    country_code text, province_code text, city_code text, district_code text, address text, tag_ids integer[]
  )
), valid_places AS (
  SELECT requested.*, concat_ws(', ', districts.name, cities.name, provinces.name) AS display
  FROM requested JOIN cities ON (cities.country_code, cities.province_code, cities.code) =
    (requested.country_code, requested.province_code, requested.city_code)
  JOIN provinces ON (provinces.country_code, provinces.code) = (requested.country_code, requested.province_code)
  LEFT JOIN districts ON (districts.country_code, districts.province_code, districts.city_code, districts.code) =
    (requested.country_code, requested.province_code, requested.city_code, requested.district_code)
  WHERE requested.district_code IS NULL OR districts.code IS NOT NULL
), gathered_tags AS (
  SELECT valid_places.country_code, valid_places.province_code, valid_places.city_code, valid_places.district_code,
    location_tags.id, location_tags.name, location_tags.type_code
  FROM valid_places CROSS JOIN LATERAL unnest(valid_places.tag_ids) AS chosen(id)
  JOIN location_tags ON location_tags.id = chosen.id AND location_tags.active
    AND (location_tags.country_code, location_tags.province_code, location_tags.city_code) =
      (valid_places.country_code, valid_places.province_code, valid_places.city_code)
    AND (valid_places.district_code IS NULL OR location_tags.district_code IS NULL OR
      location_tags.district_code = valid_places.district_code)
  FOR SHARE OF location_tags
), checks AS (
  SELECT
    (SELECT count(*) FROM valid_places) = (SELECT count(*) FROM requested) AS valid_places,
    (SELECT count(*) FROM gathered_tags) = (SELECT sum(cardinality(tag_ids)) FROM requested) AS valid_tags,
    (SELECT string_agg(DISTINCT display, ' · ' ORDER BY display) FROM valid_places) AS location
), published AS (
  INSERT INTO jobs (slug, title, company, location, category, subcategory_id, employment_type,
    arrangement, salary, description, logo, color, employer_id, company_id)
  SELECT $1, $3, allowed_company.name, checks.location, category, subcategories.id, $5,
    $6, $7, $8, 'briefcase', 'green', $9, allowed_company.id
  FROM subcategories CROSS JOIN allowed_company CROSS JOIN checks
  WHERE subcategories.id = $10 AND checks.valid_places AND checks.valid_tags
  RETURNING id, slug, title, company_id
), places_saved AS (
  INSERT INTO job_work_locations (job_id, country_code, province_code, city_code, district_code, address)
  SELECT published.id, country_code, province_code, city_code, district_code, address
  FROM published CROSS JOIN valid_places
  RETURNING id, job_id, country_code, province_code, city_code, district_code
), tags_saved AS (
  INSERT INTO job_work_location_tags (work_location_id, tag_id, label, type_code, address)
  SELECT places_saved.id, gathered_tags.id, gathered_tags.name, gathered_tags.type_code,
    COALESCE((SELECT company_locations.address FROM company_locations
      WHERE company_locations.company_id = published.company_id AND company_locations.active
        AND company_locations.master_tag_id = gathered_tags.id
        AND company_locations.district_code IS NOT DISTINCT FROM places_saved.district_code
      ORDER BY company_locations.id LIMIT 1), '')
  FROM places_saved JOIN gathered_tags
    ON (places_saved.country_code, places_saved.province_code, places_saved.city_code) =
       (gathered_tags.country_code, gathered_tags.province_code, gathered_tags.city_code)
    AND places_saved.district_code IS NOT DISTINCT FROM gathered_tags.district_code
  JOIN published ON published.id = places_saved.job_id
)
SELECT EXISTS (SELECT 1 FROM allowed_company) AS allowed, valid_places AS "validLocations", valid_tags AS "validTags",
  (SELECT json_build_object('id', id, 'slug', slug, 'title', title) FROM published) AS job
FROM checks`;

export async function publishJob(req, res) {
  const { title, companyId, locations, employmentType, arrangement, salary, description, subcategoryId } = req.body ?? {};
  const fields = [[title, 120], [salary, 80], [description, 3000]];
  if (fields.some(([value, limit]) => !validText(value, limit) || !value.trim()) ||
      !['Penuh waktu', 'Paruh waktu', 'Kontrak', 'Magang'].includes(employmentType) ||
      !['Di kantor', 'Hibrida', 'Remote'].includes(arrangement) ||
      !validId(companyId) || !validId(subcategoryId)) {
    return res.status(400).json({ error: 'Periksa kembali semua kolom lowongan.' });
  }

  const prepared = prepareLocations(locations);
  if (!prepared) return res.status(400).json({ error: 'Isi provinsi dan kabupaten/kota untuk setiap lokasi yang berbeda.' });

  const { rows: [result] } = await pool.query(insertPosting, [
    randomUUID(), companyId, title.trim(), JSON.stringify(prepared), employmentType, arrangement,
    salary.trim(), description.trim(), res.locals.employerId, subcategoryId
  ]);
  if (!result.allowed) return res.status(403).json({ error: 'Izin menerbitkan lowongan untuk perusahaan ini belum aktif.' });
  if (!result.validLocations) return res.status(400).json({ error: 'Provinsi, kabupaten/kota, atau kecamatan tidak cocok.' });
  if (!result.validTags) return res.status(400).json({ error: 'Gunakan tag master yang aktif dan sesuai dengan wilayah iklan.' });
  if (!result.job) return res.status(400).json({ error: 'Subkategori tidak ditemukan.' });
  res.status(201).json({ job: result.job });
}
