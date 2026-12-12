import { Router } from 'express';
import { pool } from '../../database/pool.js';
import { defaultCopyright, sitePages } from '../../site-pages.js';
import { requireSuperAdmin } from '../auth/routes.js';

export const adminSiteCopy = Router();
export const publicSiteCopy = Router();
const copyKeys = new Set([...sitePages.map(page => page.path.slice(1)), 'copyright']);
const validText = (value, limit) => typeof value === 'string' && value.trim().length > 0 &&
  value.length <= limit && !value.includes('\0');

function override(defaults, record) {
  return record ? { ...defaults, ...record.value, revision: record.revision } : defaults;
}

export async function readSitePage(page) {
  const { rows: [record] } = await pool.query('SELECT value, revision FROM site_copy WHERE key = $1', [page.path.slice(1)]);
  return override(page, record);
}

publicSiteCopy.get('/', async (_req, res) => {
  const { rows } = await pool.query('SELECT key, value, revision FROM site_copy');
  const byKey = new Map(rows.map(item => [item.key, item]));
  res.set('Cache-Control', 'no-cache').json({
    pages: sitePages.map(page => override(page, byKey.get(page.path.slice(1)))),
    copyright: override(defaultCopyright, byKey.get('copyright'))
  });
});

function readContent(key, input) {
  if (key === 'copyright') return validText(input.text, 240) ? { text: input.text.trim() } : null;

  const { title, intro, description, sections } = input;
  if (!validText(title, 100) || !validText(intro, 1000) || !validText(description, 250) ||
      !Array.isArray(sections) || sections.length < 1 || sections.length > 12 ||
      !sections.every(section => validText(section?.id, 60) && /^[a-z0-9-]+$/.test(section.id) &&
        validText(section.title, 120) && validText(section.body, 5000)) ||
      new Set(sections.map(section => section.id)).size !== sections.length ||
      sections.reduce((total, section) => total + section.body.length, 0) > 20000) return null;

  return {
    title: title.trim(), intro: intro.trim(), description: description.trim(),
    sections: sections.map(({ id, title, body }) => ({ id, title: title.trim(), body: body.trim() }))
  };
}

adminSiteCopy.use(requireSuperAdmin);
adminSiteCopy.put('/:key', async (req, res) => {
  const { key } = req.params;
  const input = req.body ?? {};
  if (!copyKeys.has(key)) return res.status(404).json({ error: 'Halaman pengaturan tidak ditemukan.' });
  const value = readContent(key, input);
  if (!value || !Number.isSafeInteger(input.revision) || input.revision < 0 || input.revision >= 2147483647) {
    return res.status(400).json({ error: 'Lengkapi isi dan periksa batas karakter.' });
  }
  const { rows: [saved] } = await pool.query(input.revision === 0
    ? 'INSERT INTO site_copy (key, value) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING RETURNING revision'
    : 'UPDATE site_copy SET value = $2, revision = revision + 1 WHERE key = $1 AND revision = $3 RETURNING revision',
  [key, JSON.stringify(value), ...(input.revision === 0 ? [] : [input.revision])]);
  if (!saved) return res.status(409).json({ error: 'Teks sudah diperbarui dari sesi lain. Muat ulang pengaturan sebelum menyimpan.' });
  res.json({ ...value, revision: saved.revision });
});
