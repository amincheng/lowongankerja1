import { Router } from 'express';
import { pool } from '../../database/pool.js';
import { positiveId } from '../access/policy.js';
import { isCountryCode, isDistrictCode, isProvinceCode, listTags, regionCodes } from './tags.js';

export const adminTags = Router();
const tagFields = `location_tags.id, location_tags.name, active, type_code AS "typeCode", location_tag_types.name AS "typeName"`;
const coverageFields = `COALESCE((
  SELECT json_agg(json_build_object('id', coverage.id, 'countryCode', coverage.country_code, 'provinceCode', coverage.province_code,
    'cityCode', coverage.city_code, 'districtCode', coverage.district_code, 'provinceName', provinces.name,
    'cityName', cities.name, 'districtName', districts.name) ORDER BY provinces.name, cities.name, districts.name, coverage.id)
  FROM location_tag_regions AS coverage
  JOIN provinces ON (provinces.country_code, provinces.code) = (coverage.country_code, coverage.province_code)
  LEFT JOIN cities ON (cities.country_code, cities.province_code, cities.code) = (coverage.country_code, coverage.province_code, coverage.city_code)
  LEFT JOIN districts ON (districts.country_code, districts.province_code, districts.city_code, districts.code) =
    (coverage.country_code, coverage.province_code, coverage.city_code, coverage.district_code)
  WHERE coverage.tag_id = location_tags.id
), '[]') AS regions`;

function validCoverage({ countryCode, provinceCode, cityCode = null, districtCode = null }) {
  return isCountryCode(countryCode) && isProvinceCode(provinceCode) &&
    (cityCode === null || isDistrictCode(cityCode)) &&
    (districtCode === null || (cityCode !== null && isDistrictCode(districtCode)));
}

async function readTag(client, id) {
  const { rows: [tag] } = await client.query(
    `SELECT ${tagFields}, ${coverageFields} FROM location_tags
     JOIN location_tag_types ON location_tag_types.code = type_code WHERE location_tags.id = $1`, [id]
  );
  return tag;
}

async function insertRegion(client, id, { countryCode, provinceCode, cityCode = null, districtCode = null }) {
  await client.query(
    `INSERT INTO location_tag_regions (tag_id, country_code, province_code, city_code, district_code)
     VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING`, [id, countryCode, provinceCode, cityCode, districtCode]
  );
}

function locationErrors(res, error) {
  if (error.code === '23503') return res.status(400).json({ error: 'Jenis tag atau wilayah yang dipilih tidak ditemukan.' });
  throw error;
}

function tagSearchParameters({ q = '', before = '' }) {
  const cursor = before === '' ? null : positiveId(before);
  if (typeof q !== 'string' || q.length > 120 || q.includes('\0') || (before !== '' && !cursor)) {
    return null;
  }
  return [q.trim(), cursor];
}

adminTags.get('/', async (req, res) => {
  const params = tagSearchParameters(req.query);
  if (!params) return res.status(400).json({ error: 'Pencarian tag tidak valid.' });
  const { rows } = await pool.query(
    `SELECT ${tagFields}, ${coverageFields} FROM location_tags
     JOIN location_tag_types ON location_tag_types.code = type_code
     WHERE ($2::integer IS NULL OR location_tags.id < $2)
       AND strpos(lower(concat_ws(' ', location_tags.name, location_tag_types.name)), lower($1)) > 0
     ORDER BY location_tags.id DESC LIMIT 26`, params
  );
  res.json({ tags: rows.slice(0, 25), next: rows.length > 25 ? rows[24].id : null });
});

adminTags.get('/options', async (req, res) => {
  const params = tagSearchParameters(req.query);
  if (!params) return res.status(400).json({ error: 'Pencarian tag tidak valid.' });
  const { rows } = await pool.query(
    `SELECT ${tagFields} FROM location_tags
     JOIN location_tag_types ON location_tag_types.code = type_code
     WHERE active AND ($2::integer IS NULL OR location_tags.id < $2)
       AND strpos(lower(location_tags.name), lower($1)) > 0
     ORDER BY location_tags.id DESC LIMIT 26`, params
  );
  res.json({ tags: rows.slice(0, 25), next: rows.length > 25 ? rows[24].id : null });
});

async function saveTag(req, res) {
  const { name, typeCode, active = true } = req.body ?? {};
  const creating = req.method === 'POST';
  const id = creating ? null : positiveId(req.params.id);
  const legacy = req.params.cityCode && {
    ...req.params, districtCode: req.body?.districtCode === '' ? null : req.body?.districtCode ?? null
  };
  if ((!creating && !id) || typeof name !== 'string' || !name.trim() || name.length > 120 || name.includes('\0') ||
      typeof typeCode !== 'string' || !/^[a-z]{1,25}$/.test(typeCode) || typeof active !== 'boolean' ||
      (legacy && !validCoverage(legacy))) {
    return res.status(400).json({ error: 'Periksa nama, jenis, dan status tag lokasi.' });
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: [tag] } = await client.query(creating
      ? 'INSERT INTO location_tags (name, type_code, active) VALUES ($1, $2, $3) RETURNING id'
      : 'UPDATE location_tags SET name = $1, type_code = $2, active = $3 WHERE id = $4 RETURNING id',
    [name.trim(), typeCode, active, ...(creating ? [] : [id])]);
    if (!tag) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Tag lokasi tidak ditemukan.' });
    }
    if (legacy) {
      if (!creating) {
        const current = await readTag(client, tag.id);
        const scope = current.regions[0];
        if (current.regions.length !== 1 || scope.countryCode !== legacy.countryCode ||
            scope.provinceCode !== legacy.provinceCode || scope.cityCode !== legacy.cityCode) {
          await client.query('ROLLBACK');
          return res.status(409).json({ error: 'Edit cakupan tag ini dari menu Tag lokasi.' });
        }
      }
      await client.query('DELETE FROM location_tag_regions WHERE tag_id = $1', [tag.id]);
      await insertRegion(client, tag.id, legacy);
      await clearPreviousRegion(client, tag.id);
    }
    const saved = await readTag(client, tag.id);
    await client.query('COMMIT');
    res.status(creating ? 201 : 200).json({ tag: saved });
  } catch (error) {
    await client.query('ROLLBACK');
    locationErrors(res, error);
  } finally {
    client.release();
  }
}

async function clearPreviousRegion(client, id) {
  await client.query(
    'UPDATE location_tags SET country_code = NULL, province_code = NULL, city_code = NULL, district_code = NULL WHERE id = $1 AND city_code IS NOT NULL',
    [id]
  );
}

async function changeRegion(req, res) {
  const id = positiveId(req.params.id);
  const removing = req.method === 'DELETE';
  const regionId = removing ? positiveId(req.params.regionId) : null;
  const region = req.body ?? {};
  if (!id || (removing ? !regionId : !validCoverage(region))) {
    return res.status(400).json({ error: 'Pilih provinsi. Kabupaten/kota dan kecamatan dapat ditambahkan sesuai cakupan.' });
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rowCount } = await client.query('SELECT id FROM location_tags WHERE id = $1 FOR UPDATE', [id]);
    if (!rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Tag lokasi tidak ditemukan.' });
    }
    if (removing) {
      const result = await client.query('DELETE FROM location_tag_regions WHERE tag_id = $1 AND id = $2', [id, regionId]);
      if (!result.rowCount) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Cakupan tag tidak ditemukan.' });
      }
      await clearPreviousRegion(client, id);
    } else await insertRegion(client, id, region);
    const tag = await readTag(client, id);
    await client.query('COMMIT');
    res.status(removing ? 200 : 201).json({ tag });
  } catch (error) {
    await client.query('ROLLBACK');
    locationErrors(res, error);
  } finally {
    client.release();
  }
}

async function deleteTag(req, res) {
  const id = positiveId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Tag lokasi tidak valid.' });
  const { countryCode, provinceCode, cityCode } = req.params;
  if (cityCode && !regionCodes(countryCode, provinceCode, cityCode)) return res.status(400).json({ error: 'Wilayah tidak valid.' });
  try {
    const { rowCount } = await pool.query(
      `DELETE FROM location_tags WHERE id = $1 AND ($2::text IS NULL OR
        ((SELECT count(*) FROM location_tag_regions WHERE tag_id = $1) = 1 AND EXISTS (
          SELECT 1 FROM location_tag_regions WHERE tag_id = $1 AND (country_code, province_code, city_code) = ($2, $3, $4)
        )))`, [id, countryCode ?? null, provinceCode ?? null, cityCode ?? null]
    );
    if (!rowCount) return res.status(404).json({ error: 'Tag lokasi tidak ditemukan dalam cakupan ini.' });
    res.json({ deleted: true });
  } catch (error) {
    if (error.code === '23503') return res.status(409).json({ error: 'Tag sudah dipakai di profil perusahaan atau lowongan. Nonaktifkan tag bila diperlukan.' });
    throw error;
  }
}

adminTags.post('/', saveTag);
adminTags.put('/:id', saveTag);
adminTags.delete('/:id', deleteTag);
adminTags.post('/:id/regions', changeRegion);
adminTags.delete('/:id/regions/:regionId', changeRegion);

export function mountCityTagRoutes(router, path) {
  router.get(path, async (req, res) => {
    const { countryCode, provinceCode, cityCode } = req.params;
    if (!regionCodes(countryCode, provinceCode, cityCode)) return res.status(400).json({ error: 'Kode wilayah tidak valid.' });
    res.json({ tags: await listTags(countryCode, provinceCode, cityCode, true) });
  });
  router.post(path, saveTag);
  router.put(path + '/:id', saveTag);
  router.delete(path + '/:id', deleteTag);
}
