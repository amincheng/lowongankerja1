import { Router } from 'express';
import { pool } from '../../database/pool.js';
import { positiveId } from '../access/policy.js';
import { requireSuperAdmin } from '../auth/routes.js';
import { regionGroups } from './region-groups.js';
import { isDistrictCode, listTags, regionCodes } from './tags.js';

export const locationAdmin = Router();
locationAdmin.use(requireSuperAdmin);
locationAdmin.use('/groups', regionGroups);

const validName = name => typeof name === 'string' && name.trim() && name.length <= 120 && !name.includes('\0');
const validCode = (code, pattern) => typeof code === 'string' && pattern.test(code);
const countryCodePattern = /^[A-Z]{2}$/;
const provinceCodePattern = /^[A-Z0-9-]{1,30}$/;
const cityCodePattern = /^[A-Z0-9.-]{1,30}$/;
const kinds = ['regency', 'city', 'administrative_regency', 'administrative_city'];

function saveRegion({ path, codePattern, alternateField, alternatePattern, insert, update }) {
  async function save(req, res) {
    const creating = req.method === 'POST';
    const { code: inputCode, name, [alternateField]: alternate } = req.body ?? {};
    const code = creating ? inputCode : req.params.code;
    const { countryCode, provinceCode, cityCode } = req.params;
    if (!validCode(code, codePattern) || !validName(name) ||
        (countryCode !== undefined && !validCode(countryCode, countryCodePattern)) ||
        (provinceCode !== undefined && !validCode(provinceCode, provinceCodePattern)) ||
        (cityCode !== undefined && !validCode(cityCode, cityCodePattern)) ||
        (alternatePattern && !alternatePattern(alternate))) {
      return res.status(400).json({ error: 'Periksa kode, nama, dan jenis wilayah.' });
    }

    const scope = [countryCode, provinceCode, cityCode].filter(value => value !== undefined);
    const parameters = [...scope, code, name.trim(), ...(alternateField ? [alternate] : [])];
    try {
      const { rows: [region] } = await pool.query(creating ? insert : update, parameters);
      if (!region) return res.status(404).json({ error: 'Wilayah tidak ditemukan.' });
      res.status(creating ? 201 : 200).json({ region });
    } catch (error) {
      if (error.code === '23505') return res.status(409).json({ error: 'Kode wilayah sudah digunakan.' });
      if (error.code === '23503') return res.status(400).json({ error: 'Wilayah induk tidak ditemukan.' });
      throw error;
    }
  }
  locationAdmin.post(path, save);
  locationAdmin.put(path + '/:code', save);
}

saveRegion({
  path: '/countries',
  codePattern: countryCodePattern,
  alternateField: 'alpha3',
  alternatePattern: value => validCode(value, /^[A-Z]{3}$/),
  insert: 'INSERT INTO countries (code, name, alpha3) VALUES ($1, $2, $3) RETURNING code, name, alpha3',
  update: 'UPDATE countries SET name = $2, alpha3 = $3 WHERE code = $1 RETURNING code, name, alpha3'
});

saveRegion({
  path: '/countries/:countryCode/provinces',
  codePattern: provinceCodePattern,
  insert: 'INSERT INTO provinces (country_code, code, name) VALUES ($1, $2, $3) RETURNING code, name',
  update: 'UPDATE provinces SET name = $3 WHERE country_code = $1 AND code = $2 RETURNING code, name'
});

saveRegion({
  path: '/countries/:countryCode/provinces/:provinceCode/cities',
  codePattern: cityCodePattern,
  alternateField: 'kind',
  alternatePattern: value => kinds.includes(value),
  insert: 'INSERT INTO cities (country_code, province_code, code, name, kind) VALUES ($1, $2, $3, $4, $5) RETURNING code, name, kind',
  update: 'UPDATE cities SET name = $4, kind = $5 WHERE country_code = $1 AND province_code = $2 AND code = $3 RETURNING code, name, kind'
});

const cityRegionPath = '/countries/:countryCode/provinces/:provinceCode/cities/:cityCode';
saveRegion({
  path: cityRegionPath + '/districts',
  codePattern: cityCodePattern,
  insert: 'INSERT INTO districts (country_code, province_code, city_code, code, name) VALUES ($1, $2, $3, $4, $5) RETURNING code, name',
  update: 'UPDATE districts SET name = $5 WHERE country_code = $1 AND province_code = $2 AND city_code = $3 AND code = $4 RETURNING code, name'
});

const cityPath = cityRegionPath + '/tags';
locationAdmin.get(cityPath, async (req, res) => {
  const { countryCode, provinceCode, cityCode } = req.params;
  if (!regionCodes(countryCode, provinceCode, cityCode)) return res.status(400).json({ error: 'Kode wilayah tidak valid.' });
  res.json({ tags: await listTags(countryCode, provinceCode, cityCode, true) });
});

async function saveTag(req, res) {
  const { countryCode, provinceCode, cityCode } = req.params;
  const { name, typeCode, active = true, districtCode = null } = req.body ?? {};
  const creating = req.method === 'POST';
  const id = creating ? null : positiveId(req.params.id);
  if (!regionCodes(countryCode, provinceCode, cityCode) || !validName(name) ||
      !validCode(typeCode, /^[a-z]{1,25}$/) || typeof active !== 'boolean' || (!creating && !id) ||
      (districtCode !== null && districtCode !== '' && !isDistrictCode(districtCode))) {
    return res.status(400).json({ error: 'Periksa nama, jenis, dan status tag.' });
  }
  try {
    const { rows: [tag] } = await pool.query(creating
      ? `INSERT INTO location_tags (country_code, province_code, city_code, name, type_code, active, district_code)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, name, type_code AS "typeCode", active`
      : `UPDATE location_tags SET name = $4, type_code = $5, active = $6, district_code = $7
         WHERE country_code = $1 AND province_code = $2 AND city_code = $3 AND id = $8
         RETURNING id, name, type_code AS "typeCode", active`,
    [countryCode, provinceCode, cityCode, name.trim(), typeCode, active, districtCode || null, ...(creating ? [] : [id])]);
    if (!tag) return res.status(404).json({ error: 'Tag lokasi tidak ditemukan.' });
    res.status(creating ? 201 : 200).json({ tag });
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ error: 'Tag dengan nama dan jenis itu sudah ada di kabupaten/kota ini.' });
    if (error.code === '23503') return res.status(400).json({ error: 'Kabupaten/kota, kecamatan, atau jenis tag tidak ditemukan.' });
    throw error;
  }
}
locationAdmin.post(cityPath, saveTag);
locationAdmin.put(cityPath + '/:id', saveTag);
