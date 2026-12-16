import { Router } from 'express';
import { pool } from '../../database/pool.js';
import { positiveId } from '../access/policy.js';

const label = value => typeof value === 'string' ? value.normalize('NFKC').trim().replace(/\s+/gu, ' ') : '';
const validLabel = value => value.length >= 2 && value.length <= 120 && /[\p{L}\p{N}]/u.test(value) && !/[\p{C}]/u.test(value);

export async function submitSkillSuggestion(req, res) {
  const name = label(req.body?.name);
  if (!validLabel(name)) return res.status(400).json({ error: 'Isi nama skill dengan 2–120 karakter.' });
  const { rows: [result] } = await pool.query(
    `WITH existing AS (
       SELECT name FROM skills WHERE regexp_replace(lower(name), '[^[:alnum:]+#]', '', 'g') =
         regexp_replace(lower($2), '[^[:alnum:]+#]', '', 'g')
     ), submitted AS (
       INSERT INTO skill_suggestions (user_id, name) SELECT $1, $2 WHERE NOT EXISTS (SELECT 1 FROM existing)
       ON CONFLICT DO NOTHING RETURNING id
     )
     SELECT (SELECT name FROM existing) AS existing, EXISTS (SELECT 1 FROM submitted) AS submitted`,
    [res.locals.userId, name]
  );
  if (result.existing) return res.status(409).json({ error: 'Skill sudah ada di master dengan nama ' + result.existing + '.' });
  res.status(result.submitted ? 201 : 200).json({
    message: result.submitted ? 'Usulan dikirim. Skill tersedia untuk dipilih setelah disetujui Super Admin.' :
      'Usulan untuk skill ini sudah menunggu tinjauan Super Admin.'
  });
}

// Mounted on the master data router, which requires a Super Admin session.
export const skillSuggestionAdmin = Router();
skillSuggestionAdmin.get('/', async (_req, res) => {
  const [pending, groups] = await Promise.all([
    pool.query("SELECT id, name FROM skill_suggestions WHERE status = 'pending' ORDER BY id LIMIT 100"),
    pool.query('SELECT DISTINCT skill_group FROM skills ORDER BY skill_group')
  ]);
  res.json({ items: pending.rows, groups: groups.rows.map(row => row.skill_group) });
});

skillSuggestionAdmin.put('/:id', async (req, res) => {
  const id = positiveId(req.params.id);
  const { action } = req.body ?? {};
  const name = label(req.body?.name);
  const group = label(req.body?.group);
  if (!id || !['approve', 'reject'].includes(action) ||
      (action === 'approve' && (!validLabel(name) || !validLabel(group)))) {
    return res.status(400).json({ error: 'Pilih tindakan. Untuk menyetujui, isi nama dan kelompok skill.' });
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rowCount } = await client.query(
      `UPDATE skill_suggestions SET status = $2, reviewed_at = now() WHERE id = $1 AND status = 'pending'`,
      [id, action === 'approve' ? 'approved' : 'rejected']
    );
    if (!rowCount) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Usulan ini sudah ditinjau atau tidak tersedia.' });
    }
    if (action === 'approve') {
      await client.query('INSERT INTO skills (name, skill_group) VALUES ($1, $2) ON CONFLICT DO NOTHING', [name, group]);
    }
    await client.query('COMMIT');
    res.json({ message: action === 'approve' ? 'Usulan disetujui. Skill tersedia di master.' : 'Usulan ditolak.' });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
});
