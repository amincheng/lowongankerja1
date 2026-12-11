import { Router } from 'express';
import { readFile } from 'node:fs/promises';
import { pool } from '../../database/pool.js';
import { positiveId } from '../access/policy.js';
import { requireSuperAdmin } from '../auth/routes.js';

const homeTitle = 'LowonganKerja1 — Temukan pekerjaan impianmu';
const indexPage = new URL('../../../dist/index.html', import.meta.url);
export const pageTitles = Router();
export const pageTitleAdmin = Router();

function target({ kategori = '', subkategori = '' }) {
  if (typeof kategori !== 'string' || kategori.length > 120 || kategori.includes('\0')) return null;
  if (subkategori !== '') {
    const id = positiveId(subkategori);
    if (!kategori || !id) return null;
    return { table: 'subcategories', condition: 'category = $1 AND id = $2', values: [kategori, id], name: 'name' };
  }
  if (kategori) return { table: 'categories', condition: 'name = $1', values: [kategori], name: 'name' };
  return { table: 'home_page_settings', condition: 'singleton', values: [], name: 'NULL::text' };
}

function titleResult(row) {
  const defaultTitle = row.name ? 'Lowongan ' + row.name + ' | LowonganKerja1' : homeTitle;
  return { title: row.customTitle ?? defaultTitle, customTitle: row.customTitle, defaultTitle };
}

async function readTitle(page) {
  const { rows: [row] } = await pool.query(
    `SELECT ${page.name} AS name, page_title AS "customTitle" FROM ${page.table} WHERE ${page.condition}`,
    page.values
  );
  return row ? titleResult(row) : null;
}

pageTitles.get('/', async (req, res) => {
  const page = target(req.query);
  if (!page) return res.status(400).json({ error: 'Halaman tidak valid.' });
  const result = await readTitle(page);
  if (!result) return res.status(404).json({ error: 'Halaman tidak ditemukan.' });
  res.set('Cache-Control', 'no-cache').json(result);
});

pageTitleAdmin.put('/', requireSuperAdmin, async (req, res) => {
  const page = target(req.query);
  const { title } = req.body ?? {};
  if (!page || typeof title !== 'string' || title.length > 160 || /[\u0000-\u001f\u007f]/u.test(title)) {
    return res.status(400).json({ error: 'Pilih halaman yang valid dan masukkan judul maksimal 160 karakter.' });
  }
  const { rows: [row] } = await pool.query(
    `UPDATE ${page.table} SET page_title = $${page.values.length + 1} WHERE ${page.condition}
     RETURNING ${page.name} AS name, page_title AS "customTitle"`,
    [...page.values, title.trim() || null]
  );
  if (!row) return res.status(404).json({ error: 'Halaman tidak ditemukan.' });
  res.json(titleResult(row));
});

export async function renderJobPage(req, res) {
  const html = await readFile(indexPage, 'utf8');
  let title = homeTitle;
  try {
    const page = target(req.query);
    title = (page && await readTitle(page))?.title ?? homeTitle;
  } catch (error) {
    console.error('Judul halaman lowongan belum dapat dimuat.', error.code ?? '');
  }
  const escaped = title.replace(/[&<>]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[character]);
  res.type('html').set('Cache-Control', 'no-cache')
    .send(html.replace(/<title>[^<]*<\/title>/i, () => '<title>' + escaped + '</title>'));
}
