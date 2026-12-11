import { Router } from 'express';
import { pool } from '../../database/pool.js';
import { listTags, regionCodes } from './tags.js';
import { searchLocations } from './search.js';

export const locations = Router();
locations.get('/search', searchLocations);

locations.get('/countries', async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT countries.code, alpha3, countries.name, count(provinces.code)::integer AS "provinceCount"
     FROM countries LEFT JOIN provinces ON provinces.country_code = countries.code
     GROUP BY countries.code ORDER BY countries.name`
  );
  res.json({ countries: rows });
});

locations.get('/countries/:countryCode/provinces', async (req, res) => {
  const countryCode = req.params.countryCode.toUpperCase();
  if (!/^[A-Z]{2}$/.test(countryCode)) return res.status(400).json({ error: 'Kode negara tidak valid.' });
  const { rows } = await pool.query(
    `SELECT provinces.code, provinces.name, count(cities.code)::integer AS "cityCount"
     FROM provinces LEFT JOIN cities ON cities.country_code = provinces.country_code AND cities.province_code = provinces.code
     WHERE provinces.country_code = $1
     GROUP BY provinces.country_code, provinces.code ORDER BY provinces.name`,
    [countryCode]
  );
  res.json({ provinces: rows });
});

locations.get('/countries/:countryCode/provinces/:provinceCode/cities', async (req, res) => {
  const { countryCode, provinceCode } = req.params;
  if (!/^[a-z]{2}$/i.test(countryCode) || !/^[A-Z0-9-]{1,30}$/.test(provinceCode)) {
    return res.status(400).json({ error: 'Kode wilayah tidak valid.' });
  }
  const { rows } = await pool.query(
    `SELECT code, name, kind FROM cities
     WHERE country_code = $1 AND province_code = $2 ORDER BY name, code`,
    [countryCode.toUpperCase(), provinceCode]
  );
  res.json({ cities: rows });
});

locations.get('/tag-types', async (_req, res) => {
  const { rows } = await pool.query('SELECT code, name FROM location_tag_types ORDER BY sort_order, code');
  res.json({ types: rows });
});

locations.get('/countries/:countryCode/provinces/:provinceCode/cities/:cityCode/districts', async (req, res) => {
  const { countryCode, provinceCode, cityCode } = req.params;
  if (!regionCodes(countryCode, provinceCode, cityCode)) return res.status(400).json({ error: 'Kode wilayah tidak valid.' });
  const { rows } = await pool.query(
    'SELECT code, name FROM districts WHERE country_code = $1 AND province_code = $2 AND city_code = $3 ORDER BY name, code',
    [countryCode, provinceCode, cityCode]
  );
  res.json({ districts: rows });
});

locations.get('/countries/:countryCode/provinces/:provinceCode/cities/:cityCode/tags', async (req, res) => {
  const { countryCode, provinceCode, cityCode } = req.params;
  if (!regionCodes(countryCode, provinceCode, cityCode)) return res.status(400).json({ error: 'Kode wilayah tidak valid.' });
  res.json({ tags: await listTags(countryCode, provinceCode, cityCode) });
});
