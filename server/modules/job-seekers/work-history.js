import { Router } from 'express';
import { pool } from '../../database/pool.js';
import { positiveId } from '../access/policy.js';

export const workHistory = Router();

export const workHistoryFields = `id, company, title, to_char(start_month, 'YYYY-MM') AS "startMonth",
  to_char(end_month, 'YYYY-MM') AS "endMonth", description`;

const dateFormat = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit' });

function currentMonth() {
  const parts = dateFormat.formatToParts(new Date());
  return parts.find(part => part.type === 'year').value + '-' + parts.find(part => part.type === 'month').value;
}

function readWorkEntry(data) {
  const { company, title, startMonth, endMonth = null, description = '' } = data ?? {};
  const today = currentMonth();
  const validMonth = value => typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) &&
    value >= '1900-01' && value <= today;
  const text = (value, max) => typeof value === 'string' && value.length <= max && !value.includes('\0');
  if (!text(company, 120) || !company.trim() || !text(title, 120) || !title.trim() ||
      !validMonth(startMonth) || (endMonth !== null && (!validMonth(endMonth) || endMonth < startMonth)) ||
      !text(description, 1500)) return null;
  return [company.trim(), title.trim(), startMonth + '-01', endMonth && endMonth + '-01', description.trim()];
}

workHistory.get('/', async (_req, res) => {
  const userId = res.locals.userId;
  const { rows: [{ entries, months }] } = await pool.query(
    `SELECT COALESCE((SELECT json_agg(work ORDER BY "startMonth" DESC, id DESC) FROM (
       SELECT ${workHistoryFields} FROM job_seeker_work_history WHERE user_id = $1
     ) AS work), '[]') AS entries,
       (SELECT months FROM job_seeker_work_experience WHERE user_id = $1) AS months`, [userId]
  );
  res.json({ entries, months });
});

workHistory.post('/', async (req, res) => {
  const values = readWorkEntry(req.body);
  if (!values) return res.status(400).json({ error: 'Periksa nama perusahaan, jabatan, dan periode pekerjaan.' });
  const userId = res.locals.userId;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rowCount } = await client.query('SELECT user_id FROM job_seeker_profiles WHERE user_id = $1 FOR UPDATE', [userId]);
    if (!rowCount) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Simpan data diri sebelum menambahkan riwayat kerja.' });
    }
    const { rows: [entry] } = await client.query(
      `INSERT INTO job_seeker_work_history (user_id, company, title, start_month, end_month, description)
       SELECT $1, $2, $3, $4, $5, $6 WHERE (SELECT count(*) FROM job_seeker_work_history WHERE user_id = $1) < 40
       RETURNING ${workHistoryFields}`, [userId, ...values]
    );
    await client.query('COMMIT');
    if (!entry) return res.status(409).json({ error: 'Batas 40 riwayat kerja tercapai.' });
    res.status(201).json(entry);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
});

workHistory.put('/:id', async (req, res) => {
  const id = positiveId(req.params.id);
  const values = readWorkEntry(req.body);
  if (!id || !values) return res.status(400).json({ error: 'Riwayat kerja atau periodenya tidak valid.' });
  const { rows: [entry] } = await pool.query(
    `UPDATE job_seeker_work_history SET company = $3, title = $4, start_month = $5, end_month = $6, description = $7
     WHERE user_id = $1 AND id = $2 RETURNING ${workHistoryFields}`, [res.locals.userId, id, ...values]
  );
  if (!entry) return res.status(404).json({ error: 'Riwayat kerja tidak ditemukan.' });
  res.json(entry);
});

workHistory.delete('/:id', async (req, res) => {
  const id = positiveId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Riwayat kerja tidak valid.' });
  const { rowCount } = await pool.query('DELETE FROM job_seeker_work_history WHERE user_id = $1 AND id = $2',
    [res.locals.userId, id]);
  if (!rowCount) return res.status(404).json({ error: 'Riwayat kerja tidak ditemukan.' });
  res.json({ id });
});
