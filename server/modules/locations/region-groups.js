import { Router } from 'express';
import { pool } from '../../database/pool.js';
import { positiveId } from '../access/policy.js';
import { regionCodes } from './tags.js';

export const regionGroups = Router();

regionGroups.get('/', async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT groups.id, groups.name, groups.active,
       COALESCE(json_agg(json_build_object('countryCode', members.country_code, 'provinceCode', members.province_code,
         'cityCode', members.city_code, 'city', cities.name, 'province', provinces.name) ORDER BY cities.name)
         FILTER (WHERE members.region_group_id IS NOT NULL), '[]') AS cities
     FROM region_groups AS groups
     LEFT JOIN region_group_cities AS members ON members.region_group_id = groups.id
     LEFT JOIN cities ON (cities.country_code, cities.province_code, cities.code) =
       (members.country_code, members.province_code, members.city_code)
     LEFT JOIN provinces ON (provinces.country_code, provinces.code) = (members.country_code, members.province_code)
     GROUP BY groups.id ORDER BY groups.name`
  );
  res.json({ groups: rows });
});

async function saveGroup(req, res) {
  const update = req.method === 'PUT';
  const id = positiveId(req.params.id);
  const { name, active, cities } = req.body ?? {};
  if ((update && !id) || typeof name !== 'string' || !name.trim() || name.length > 120 || name.includes('\0') ||
      typeof active !== 'boolean' || !Array.isArray(cities) || cities.length > 100 || (active && !cities.length) ||
      cities.some(city => !regionCodes(city?.countryCode, city?.provinceCode, city?.cityCode))) {
    return res.status(400).json({ error: 'Masukkan nama dan kota yang valid. Grup aktif membutuhkan minimal satu kota.' });
  }

  const cityKeys = cities.map(city => [city.countryCode, city.provinceCode, city.cityCode].join(':'));
  if (new Set(cityKeys).size !== cityKeys.length) return res.status(400).json({ error: 'Setiap kota hanya boleh dipilih satu kali.' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: [group] } = await client.query(
      update ? 'UPDATE region_groups SET name = $1, active = $2 WHERE id = $3 RETURNING id' :
        'INSERT INTO region_groups (name, active) VALUES ($1, $2) RETURNING id',
      update ? [name.trim(), active, id] : [name.trim(), active]
    );
    if (!group) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Grup wilayah tidak ditemukan.' });
    }
    await client.query('DELETE FROM region_group_cities WHERE region_group_id = $1', [group.id]);
    await client.query(
      `INSERT INTO region_group_cities (region_group_id,country_code,province_code,city_code)
       SELECT $1, country, province, city FROM unnest($2::text[], $3::text[], $4::text[]) AS members(country, province, city)`,
      [group.id, cities.map(city => city.countryCode), cities.map(city => city.provinceCode), cities.map(city => city.cityCode)]
    );
    await client.query('COMMIT');
    res.status(update ? 200 : 201).json(group);
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23505') return res.status(409).json({ error: 'Nama grup wilayah sudah digunakan.' });
    if (error.code === '23503') return res.status(400).json({ error: 'Ada kota yang belum terdaftar.' });
    throw error;
  } finally {
    client.release();
  }
}

regionGroups.post('/', saveGroup);
regionGroups.put('/:id', saveGroup);
regionGroups.delete('/:id', async (req, res) => {
  const id = positiveId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Grup wilayah tidak valid.' });
  const { rowCount } = await pool.query('DELETE FROM region_groups WHERE id = $1', [id]);
  if (!rowCount) return res.status(404).json({ error: 'Grup wilayah tidak ditemukan.' });
  res.json({ deleted: true });
});
