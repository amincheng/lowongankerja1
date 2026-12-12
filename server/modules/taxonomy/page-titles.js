import { Router } from 'express';
import { pool } from '../../database/pool.js';
import { sendPage } from '../../render-page.js';
import { positiveId } from '../access/policy.js';
import { requireSuperAdmin } from '../auth/routes.js';

const homeTitle = 'Lowongan Kerja Terbaru & Terpercaya | LowonganKerja1';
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
  const friendly = req.params.category !== undefined;
  const legacy = !friendly && (req.query.kategori !== undefined || req.query.subkategori !== undefined);
  let title = homeTitle;
  try {
    if (friendly || legacy) {
      const page = await findJobTaxonomy(req, legacy);
      if (!page) return sendPage(res.status(404), 'Kategori lowongan tidak ditemukan | LowonganKerja1');
      if (legacy || req.path.endsWith('/')) {
        const path = '/lowongan/kategori/' + page.categorySlug + (page.subcategorySlug ? '/' + page.subcategorySlug : '');
        const params = new URL(req.originalUrl, 'http://localhost').searchParams;
        params.delete('kategori');
        params.delete('subkategori');
        return res.redirect(301, path + (params.size ? '?' + params : ''));
      }
      title = titleResult(page).title;
    } else {
      title = (await readTitle(target({})))?.title ?? homeTitle;
    }
  } catch (error) {
    console.error('Judul halaman lowongan belum dapat dimuat.', error.code ?? '');
    if (friendly || legacy) return sendPage(res.status(503), 'Kategori lowongan belum dapat dimuat | LowonganKerja1');
  }
  await sendPage(res, title);
}

async function findJobTaxonomy(req, legacy) {
  let values;
  if (legacy) {
    const page = target(req.query);
    if (!page?.values.length) return null;
    values = [page.values[0], page.values[1] ?? null];
  } else {
    const { category, subcategory } = req.params;
    const validSlug = value => value.length <= 160 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value);
    if (!validSlug(category) || (subcategory !== undefined && !validSlug(subcategory))) return null;
    values = [category, subcategory ?? null];
  }
  const { rows: [page] } = await pool.query(
    `SELECT categories.slug AS "categorySlug", subcategories.slug AS "subcategorySlug",
       COALESCE(subcategories.name, categories.name) AS name,
       CASE WHEN subcategories.id IS NULL THEN categories.page_title ELSE subcategories.page_title END AS "customTitle"
     FROM categories LEFT JOIN subcategories
       ON subcategories.category = categories.name AND ${legacy ? 'subcategories.id = $2::integer' : 'subcategories.slug = $2'}
     WHERE ${legacy ? 'categories.name' : 'categories.slug'} = $1 AND categories.slug IS NOT NULL
       AND ($2 IS NULL OR subcategories.slug IS NOT NULL)`,
    values
  );
  return page ?? null;
}
