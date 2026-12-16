import { Router } from 'express';
import { pool } from '../../database/pool.js';
import { positiveId } from '../access/policy.js';
import { requireSuperAdmin } from '../auth/routes.js';
import { employmentTypeAdmin } from '../jobs/employment-types.js';
import { skillSuggestionAdmin } from './skill-suggestions.js';

export const masterAdmin = Router();
masterAdmin.use(requireSuperAdmin);
masterAdmin.use('/employment-types', employmentTypeAdmin);
masterAdmin.use('/skill-suggestions', skillSuggestionAdmin);

const validName = value => typeof value === 'string' && value.trim() && value.length <= 120 && !value.includes('\0');
const validSlug = value => value.length <= 160 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value);
const orderValid = value => Number.isInteger(value) && value >= 0 && value <= 100000;

function mutation(handler, status = 200) {
  return async (req, res) => {
    try {
      const item = await handler(req);
      if (!item) return res.status(404).json({ error: 'Data master tidak ditemukan.' });
      res.status(status).json({ item });
    } catch (error) {
      if (error.status === 400 || error.status === 409) return res.status(error.status).json({ error: error.message });
      if (error.code === '23505') return res.status(409).json({ error: 'Nama atau kode ini sudah digunakan dalam daftar tersebut.' });
      if (error.code === '23503') return res.status(409).json({ error: 'Data masih dipakai dan belum bisa dihapus.' });
      throw error;
    }
  };
}

function invalid(message = 'Periksa kembali isian data master.') {
  throw Object.assign(new Error(message), { status: 400 });
}

async function record(client, sql, values) {
  const { rows: [item] } = await client.query(sql, values);
  return item;
}

function slugBase(name, fallback, limit) {
  return name.normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+/, '').slice(0, limit).replace(/-+$/, '') || fallback;
}

async function createSlugRecord(name, fallback, list, insert, limit = 140) {
  const base = slugBase(name, fallback, limit);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(683742, 1)');
    const used = new Set(await list(client, base));
    let slug = base;
    for (let suffix = 2; used.has(slug); suffix++) slug = base + '-' + suffix;
    const item = await insert(client, slug);
    await client.query('COMMIT');
    return item;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

masterAdmin.post('/categories', mutation(async ({ body: { name } = {} }) => {
  if (!validName(name)) invalid();
  return createSlugRecord(name, 'kategori', async (client, base) => {
    const { rows } = await client.query("SELECT slug FROM categories WHERE slug = $1 OR slug LIKE $1 || '-%'", [base]);
    return rows.map(row => row.slug);
  }, (client, slug) => record(client,
    'INSERT INTO categories (name, slug) VALUES ($1, $2) RETURNING name, slug', [name.trim(), slug]));
}, 201));

masterAdmin.put('/categories/:slug', mutation(({ params: { slug }, body: { name } = {} }) => {
  if (!validSlug(slug) || !validName(name)) invalid();
  return record(pool, 'UPDATE categories SET name = $2 WHERE slug = $1 RETURNING name, slug', [slug, name.trim()]);
}));

masterAdmin.delete('/categories/:slug', mutation(({ params: { slug } }) => {
  if (!validSlug(slug)) invalid();
  return record(pool, 'DELETE FROM categories WHERE slug = $1 RETURNING slug', [slug]);
}));

masterAdmin.post('/categories/:slug/subcategories', mutation(async ({ params: { slug }, body: { name } = {} }) => {
  if (!validSlug(slug) || !validName(name)) invalid();
  return createSlugRecord(name, 'subkategori', async (client, base) => {
    const { rows } = await client.query(
      `SELECT subcategories.slug FROM subcategories JOIN categories ON categories.name = subcategories.category
       WHERE categories.slug = $1 AND (subcategories.slug = $2 OR subcategories.slug LIKE $2 || '-%')`, [slug, base]
    );
    return rows.map(row => row.slug);
  }, (client, subSlug) => record(client,
    `INSERT INTO subcategories (category, name, slug)
     SELECT categories.name, $2, $3 FROM categories WHERE categories.slug = $1 RETURNING id, name, slug`, [slug, name.trim(), subSlug]));
}, 201));

masterAdmin.put('/subcategories/:id', mutation(({ params, body: { name } = {} }) => {
  const id = positiveId(params.id);
  if (!id || !validName(name)) invalid();
  return record(pool, 'UPDATE subcategories SET name = $2 WHERE id = $1 RETURNING id, name, slug', [id, name.trim()]);
}));

masterAdmin.delete('/subcategories/:id', mutation(({ params }) => {
  const id = positiveId(params.id);
  if (!id) invalid();
  return record(pool, 'DELETE FROM subcategories WHERE id = $1 RETURNING id', [id]);
}));

masterAdmin.get('/skills', async (_req, res) => {
  const { rows } = await pool.query('SELECT id, name, skill_group AS "group" FROM skills ORDER BY skill_group, name, id');
  res.json({ items: rows });
});

masterAdmin.post('/skills', mutation(({ body: { name, group } = {} }) => {
  if (!validName(name) || !validName(group)) invalid();
  return record(pool, 'INSERT INTO skills (name, skill_group) VALUES ($1, $2) RETURNING id, name, skill_group AS "group"',
    [name.trim(), group.trim()]);
}, 201));

masterAdmin.put('/skills/:id', mutation(({ params, body: { name, group } = {} }) => {
  const id = positiveId(params.id);
  if (!id || !validName(name) || !validName(group)) invalid();
  return record(pool, 'UPDATE skills SET name = $2, skill_group = $3 WHERE id = $1 RETURNING id, name, skill_group AS "group"',
    [id, name.trim(), group.trim()]);
}));

masterAdmin.delete('/skills/:id', mutation(async ({ params }) => {
  const id = positiveId(params.id);
  if (!id) invalid();
  const row = await record(pool,
    `WITH history AS (
       SELECT EXISTS (SELECT FROM applications WHERE candidate_skills @> ARRAY[$1::integer]) AS used
     ), deleted AS (
       DELETE FROM skills USING history WHERE id = $1 AND NOT history.used RETURNING id
     )
     SELECT history.used, (SELECT id FROM deleted) AS id FROM history`, [id]);
  if (row.used) throw Object.assign(new Error('Skill masih tercatat pada riwayat lamaran dan belum bisa dihapus.'), { status: 409 });
  return row.id ? { id: row.id } : null;
}));

masterAdmin.get('/article-categories', async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT article_categories.code, names.name, article_categories.sort_order AS "sortOrder"
     FROM article_categories LEFT JOIN article_category_translations AS names ON names.category_code = article_categories.code
       AND names.locale = 'id' ORDER BY article_categories.sort_order, article_categories.code`
  );
  res.json({ items: rows });
});

masterAdmin.post('/article-categories', mutation(({ body: { name, sortOrder } = {} }) => {
  if (!validName(name) || !orderValid(sortOrder)) invalid();
  return createSlugRecord(name, 'artikel', async (client, base) => {
    const { rows } = await client.query("SELECT code FROM article_categories WHERE code = $1 OR code LIKE $1 || '-%'", [base]);
    return rows.map(row => row.code);
  }, (client, slug) => record(client,
    `WITH created AS (INSERT INTO article_categories (code, sort_order) VALUES ($1, $3) RETURNING code)
     INSERT INTO article_category_translations (category_code, locale, name)
     SELECT code, 'id', $2 FROM created RETURNING category_code AS code, name, $3::integer AS "sortOrder"`,
    [slug, name.trim(), sortOrder]), 70);
}, 201));

masterAdmin.put('/article-categories/:code', mutation(({ params: { code }, body: { name, sortOrder } = {} }) => {
  if (!validSlug(code) || !validName(name) || !orderValid(sortOrder)) invalid();
  return record(pool,
    `WITH changed AS (UPDATE article_categories SET sort_order = $3 WHERE code = $1 RETURNING code)
     INSERT INTO article_category_translations (category_code, locale, name)
     SELECT code, 'id', $2 FROM changed ON CONFLICT (category_code, locale) DO UPDATE SET name = EXCLUDED.name
     RETURNING category_code AS code, name, $3::integer AS "sortOrder"`, [code, name.trim(), sortOrder]);
}));

masterAdmin.delete('/article-categories/:code', mutation(({ params: { code } }) => {
  if (!validSlug(code)) invalid();
  return record(pool, 'DELETE FROM article_categories WHERE code = $1 RETURNING code', [code]);
}));
