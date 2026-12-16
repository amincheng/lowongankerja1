import { Router } from 'express';
import { pool } from '../../database/pool.js';
import { positiveId } from '../access/policy.js';
import { requireSuperAdmin } from '../auth/routes.js';
import { normalizeSynonym, readSynonymGroups } from './search-synonyms.js';

export const searchSynonymAdmin = Router();
searchSynonymAdmin.use(requireSuperAdmin);

searchSynonymAdmin.get('/', async (_req, res) => {
  res.json({ groups: await readSynonymGroups() });
});

async function saveGroup(req, res) {
  const editing = req.method === 'PUT';
  const id = positiveId(req.params.id);
  const { terms, active = true } = req.body ?? {};
  if ((editing && !id) || typeof active !== 'boolean' || !Array.isArray(terms) || terms.length < 2 || terms.length > 20 ||
      terms.some(term => typeof term !== 'string' || term.length > 120)) {
    return res.status(400).json({ error: 'Masukkan 2 sampai 20 kata atau frasa untuk satu grup.' });
  }
  const normalized = terms.map(normalizeSynonym);
  if (new Set(normalized).size !== normalized.length || normalized.some(term =>
    term.length > 80 || !/[\p{L}\p{N}]/u.test(term) || !/^[\p{L}\p{M}\p{N} .+&/'’()#-]+$/u.test(term))) {
    return res.status(400).json({ error: 'Gunakan kata atau frasa yang berbeda, maksimal 80 karakter per istilah.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: [group] } = await client.query(
      editing ? 'UPDATE job_search_synonym_groups SET active = $1 WHERE id = $2 RETURNING id' :
        'INSERT INTO job_search_synonym_groups (active) VALUES ($1) RETURNING id', editing ? [active, id] : [active]
    );
    if (!group) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Grup sinonim tidak ditemukan.' });
    }
    if (editing) await client.query('DELETE FROM job_search_synonym_terms WHERE group_id = $1', [group.id]);
    await client.query('INSERT INTO job_search_synonym_terms (term, group_id) SELECT unnest($1::text[]), $2',
      [normalized, group.id]);
    await client.query('COMMIT');
    res.status(editing ? 200 : 201).json({ group: { id: group.id, active, terms: normalized } });
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23505' && error.constraint === 'job_search_synonym_terms_pkey') {
      return res.status(409).json({ error: 'Salah satu istilah sudah dipakai di grup lain. Edit grup tersebut untuk menambah sinonim.' });
    }
    throw error;
  } finally {
    client.release();
  }
}

searchSynonymAdmin.post('/', saveGroup);
searchSynonymAdmin.put('/:id', saveGroup);
searchSynonymAdmin.delete('/:id', async (req, res) => {
  const id = positiveId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Grup sinonim tidak valid.' });
  const { rowCount } = await pool.query('DELETE FROM job_search_synonym_groups WHERE id = $1', [id]);
  if (!rowCount) return res.status(404).json({ error: 'Grup sinonim tidak ditemukan.' });
  res.json({ deleted: true });
});
