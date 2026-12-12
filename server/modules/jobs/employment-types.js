import { Router } from 'express';
import { pool } from '../../database/pool.js';

export const publicEmploymentTypes = Router();
export const employmentTypeAdmin = Router();
export const validEmploymentTypeName = name => typeof name === 'string' && name.trim().length > 0 &&
  name.length <= 80 && !/[\u0000-\u001F]/.test(name);

export async function hasEmploymentType(name, client = pool) {
  if (!validEmploymentTypeName(name)) return false;
  const { rowCount } = await client.query('SELECT name FROM employment_types WHERE name = $1 FOR KEY SHARE', [name]);
  return rowCount > 0;
}

async function list(_req, res) {
  const { rows } = await pool.query('SELECT name FROM employment_types ORDER BY name');
  res.json({ items: rows });
}

async function save(req, res) {
  const creating = req.method === 'POST';
  const { name } = req.body ?? {};
  const previous = req.params.name;
  if (!validEmploymentTypeName(name) || (!creating && !validEmploymentTypeName(previous))) {
    return res.status(400).json({ error: 'Isi nama tipe kerja hingga 80 karakter.' });
  }
  try {
    const { rows: [item] } = await pool.query(creating
      ? 'INSERT INTO employment_types (name) VALUES ($1) RETURNING name'
      : 'UPDATE employment_types SET name = $1 WHERE name = $2 RETURNING name',
    creating ? [name.trim()] : [name.trim(), previous]);
    if (!item) return res.status(404).json({ error: 'Tipe kerja tidak ditemukan.' });
    res.status(creating ? 201 : 200).json({ item });
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ error: 'Nama tipe kerja sudah digunakan.' });
    throw error;
  }
}

publicEmploymentTypes.get('/', list);
employmentTypeAdmin.get('/', list);
employmentTypeAdmin.post('/', save);
employmentTypeAdmin.put('/:name', save);
employmentTypeAdmin.delete('/:name', async (req, res) => {
  if (!validEmploymentTypeName(req.params.name)) return res.status(400).json({ error: 'Tipe kerja tidak valid.' });
  try {
    const { rowCount } = await pool.query('DELETE FROM employment_types WHERE name = $1', [req.params.name]);
    if (!rowCount) return res.status(404).json({ error: 'Tipe kerja tidak ditemukan.' });
    res.json({ deleted: true });
  } catch (error) {
    if (error.code === '23503') return res.status(409).json({ error: 'Tipe kerja ini masih dipakai oleh lowongan.' });
    throw error;
  }
});
