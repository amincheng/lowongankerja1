import { randomUUID } from 'node:crypto';
import { json, Router } from 'express';
import { pool } from '../../database/pool.js';
import { positiveId } from '../access/policy.js';
import { hasWebsitePermission, requireWebsitePermission } from '../jobs/publication.js';
import { deleteObject, putObject, storageEnabled } from '../storage/r2.js';
import { resizedImageType, shrinkImage } from '../storage/image.js';
import { coverKey, sendArticleCover } from './covers.js';
import { suggestArticleLinks } from './links.js';
import { articleExcerpt, safeArticleHref } from '../../article-content.js';

export const articleAdmin = Router();
const locale = 'id';
const coverLimit = 4 * 1024 * 1024;
const validSlug = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const segment = '[a-z0-9]+(?:-[a-z0-9]+)*';
const internalPath = new RegExp('^(?:/artikel/' + segment + '|/lowongan/kategori/' + segment + '(?:/' + segment + ')?)$');
const validRevision = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const text = (value, size) => typeof value === 'string' && value.length <= size && !value.includes('\0');
const fields = `a.id, t.title, t.slug, t.excerpt, a.category_code AS "categoryCode", t.body,
  t.published_at AS "publishedAt", t.planned_publication_at AS "plannedPublicationAt", t.internal_links AS links, t.edit_revision AS revision,
  t.cover_version AS "coverVersion", t.cover_alt AS "coverAlt", t.cover_credit AS "coverCredit"`;
const source = 'FROM article_translations t JOIN articles a ON a.id = t.article_id';
const available = 'a.deleted_at IS NULL';
const invalid = (res, error) => res.status(400).json({ error });
const missing = res => res.status(404).json({ error: 'Artikel tidak ditemukan.' });

const canManageArticles = res => hasWebsitePermission(res, 'manage_articles');
const articleOwner = res => canManageArticles(res) ? null : res.locals.websiteUser.id;

articleAdmin.use(requireWebsitePermission('manage_articles', 'write_own_articles'));
articleAdmin.use((_req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); });
articleAdmin.use(json({ limit: '6mb' }));

articleAdmin.get('/', async (req, res) => {
  const { q = '', before = '' } = req.query;
  const cursor = before === '' ? null : positiveId(before);
  if (!text(q, 120) || (before !== '' && !cursor)) return invalid(res, 'Filter artikel tidak valid.');
  const { rows } = await pool.query(
    `SELECT a.id, t.slug, t.title, t.published_at AS "publishedAt", t.planned_publication_at AS "plannedPublicationAt"
     ${source} LEFT JOIN article_translations AS cursor ON cursor.article_id = $2 AND cursor.locale = $1
       AND ($4::integer IS NULL OR EXISTS (SELECT FROM articles AS cursor_article
         WHERE cursor_article.id = cursor.article_id AND cursor_article.created_by = $4))
     WHERE ${available} AND t.locale = $1
       AND ($4::integer IS NULL OR a.created_by = $4)
       AND (cursor.article_id IS NULL OR
         (COALESCE(t.published_at, t.planned_publication_at, '-infinity'), a.id) <
         (COALESCE(cursor.published_at, cursor.planned_publication_at, '-infinity'), cursor.article_id))
       AND strpos(lower(t.title), lower($3)) > 0
     ORDER BY COALESCE(t.published_at, t.planned_publication_at) DESC NULLS LAST, a.id DESC LIMIT 26`,
    [locale, cursor, q.trim(), articleOwner(res)]
  );
  res.json({ items: rows.slice(0, 25), next: rows.length > 25 ? rows[24].id : null, canDelete: canManageArticles(res) });
});

articleAdmin.post('/suggest-links', async (req, res) => {
  const { title, excerpt = '', intro = '', categoryCode, slug = '' } = req.body ?? {};
  if (!text(title, 200) || !title.trim() || !text(excerpt, 600) || !text(intro, 600) || !text(categoryCode, 80) ||
      !validSlug.test(categoryCode) || !text(slug, 200) || (slug && !validSlug.test(slug))) {
    return invalid(res, 'Isi judul dan kategori sebelum membuat tautan.');
  }
  const [{ rows: candidates }, { rows: categories }] = await Promise.all([
    pool.query(`SELECT t.slug, t.title ${source} WHERE ${available} AND t.locale = $1 AND a.category_code = $2
      AND t.published_at <= now() AND t.slug <> $3
      ORDER BY (t.slug > $3) DESC, t.slug`, [locale, categoryCode, slug]),
    pool.query(`SELECT c.name, c.slug, COALESCE(json_agg(json_build_object('name', s.name, 'slug', s.slug)
      ORDER BY s.name) FILTER (WHERE s.slug IS NOT NULL), '[]'::json) AS subcategories
      FROM categories c LEFT JOIN subcategories s ON s.category = c.name
      WHERE c.slug IS NOT NULL GROUP BY c.name, c.slug`)
  ]);
  res.json({ links: suggestArticleLinks({ title, excerpt, categoryCode, slug, locale, body: [{ type: 'paragraph', text: intro }] }, candidates, categories) });
});

articleAdmin.get('/:id/cover', async (req, res) => {
  const id = positiveId(req.params.id);
  if (!id) return res.sendStatus(404);
  const { rows: [cover] } = await pool.query(
    `SELECT a.id, t.cover_version AS version, t.cover_data AS data ${source}
     WHERE a.id = $1 AND t.locale = $2 AND ${available} AND ($3::integer IS NULL OR a.created_by = $3)`,
    [id, locale, articleOwner(res)]
  );
  await sendArticleCover(res, cover);
});

articleAdmin.get('/:id', async (req, res) => {
  const id = positiveId(req.params.id);
  if (!id) return missing(res);
  const { rows: [article] } = await pool.query(
    `SELECT ${fields} ${source} WHERE a.id = $1 AND t.locale = $2 AND ${available}
       AND ($3::integer IS NULL OR a.created_by = $3)`, [id, locale, articleOwner(res)]
  );
  if (!article) return missing(res);
  res.json({ article });
});

articleAdmin.delete('/:id', async (req, res) => {
  if (!canManageArticles(res)) return res.status(403).json({ error: 'Akun penulis tidak memiliki izin untuk menghapus artikel.' });
  const id = positiveId(req.params.id);
  if (!id) return missing(res);
  const { rowCount } = await pool.query(
    'UPDATE articles SET deleted_at = now() WHERE id = $1 AND deleted_at IS NULL', [id]
  );
  if (!rowCount) return missing(res);
  res.json({ message: 'Artikel dihapus dari situs.' });
});

function readBody(body) {
  if (!Array.isArray(body) || !body.length || body.length > 1000) return null;
  let length = 0;
  const blocks = [];
  for (const block of body) {
    const type = block?.type;
    const isText = ['paragraph', 'heading', 'subheading'].includes(type);
    if (!isText && type !== 'bullet' && type !== 'numbered') return null;
    const lines = isText ? [block.text] : block.lines;
    if (!Array.isArray(lines) || !lines.length || lines.length > 1000 ||
        lines.some(line => !text(line, 60000) || !line.trim())) return null;
    const values = lines.map(line => line.trim());
    const normalized = isText ? { type, text: values[0] } : { type, lines: values };
    if (block.inline !== undefined) {
      if (!Array.isArray(block.inline) || block.inline.length !== values.length) return null;
      let inlineLength = 0;
      const rows = [];
      for (const [index, row] of block.inline.entries()) {
        if (!Array.isArray(row) || !row.length || row.length > 1000) return null;
        const runs = [];
        for (const run of row) {
          if (!text(run?.text, 60000) || !run.text.length) return null;
          const href = run.href === undefined ? null : safeArticleHref(run.href);
          if (run.href !== undefined && !href) return null;
          inlineLength += run.text.length;
          if (inlineLength + length > 60000) return null;
          runs.push({ text: run.text, ...(run.bold === true && { bold: true }), ...(run.italic === true && { italic: true }),
            ...(href && { href }) });
        }
        if (runs.map(run => run.text).join('').trim() !== values[index]) return null;
        rows.push(runs);
      }
      normalized.inline = rows;
      length += inlineLength + values.length;
    } else {
      length += values.join('\n').length + 1;
    }
    if (length > 60001) return null;
    blocks.push(normalized);
  }
  return blocks;
}

function readLinks(links, slug) {
  if (links === null) return null;
  if (!Array.isArray(links) || links.length > 15) return undefined;
  const seen = new Set();
  const result = [];
  for (const item of links) {
    if (!text(item?.label, 220) || !item.label.trim() || !text(item.href, 360) ||
        !internalPath.test(item.href) || item.href === '/artikel/' + slug || seen.has(item.href)) return undefined;
    seen.add(item.href);
    result.push({ label: item.label.trim(), href: item.href });
  }
  return result;
}

async function removeObject(key) {
  try {
    await deleteObject('media', key);
  } catch (error) {
    console.error('Sampul artikel lama belum dapat dihapus.', error.name);
  }
}

function readPublicationDate(value) {
  if (value === undefined || value === '') return null;
  if (typeof value !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return false;
  const localClock = new Date(value + ':00Z');
  if (!Number.isFinite(localClock.getTime()) || localClock.toISOString().slice(0, 16) !== value) return false;
  return new Date(value + ':00+07:00').toISOString();
}

articleAdmin.put('/:id', async (req, res) => {
  const create = req.params.id === 'baru';
  const id = positiveId(req.params.id);
  if (!create && !id) return missing(res);
  const { title, categoryCode, body, links = null, publish, publicationDate, revision = null,
    coverAlt = '', coverCredit = '', cover = null, removeCover = false } = req.body ?? {};
  if (!text(title, 200) || !title.trim() || !text(categoryCode, 80) ||
      !validSlug.test(categoryCode) || typeof publish !== 'boolean' ||
      (revision !== null && (typeof revision !== 'string' || !validRevision.test(revision))) ||
      !text(coverAlt, 250) || !text(coverCredit, 250) || typeof removeCover !== 'boolean') {
    return invalid(res, 'Periksa judul, kategori, dan data sampul artikel.');
  }
  const blocks = readBody(body);
  if (!blocks) return invalid(res, 'Isi artikel wajib diisi. Periksa format dan tautan, maksimal 60.000 karakter.');
  const date = readPublicationDate(publicationDate);
  if (date === false) return invalid(res, 'Tanggal dan jam tayang tidak valid.');
  const excerpt = articleExcerpt(blocks);
  let image = null;
  if (cover !== null) {
    if (removeCover || typeof cover !== 'string' || cover.length > Math.ceil(coverLimit / 3) * 4 ||
        !/^[a-z0-9+/]+={0,2}$/i.test(cover)) return invalid(res, 'Pilih foto sampul berukuran maksimal 4 MB.');
    const buffer = Buffer.from(cover, 'base64');
    if (buffer.length > coverLimit) return invalid(res, 'Pilih foto sampul berukuran maksimal 4 MB.');
    image = await shrinkImage(buffer, { width: 1200, height: 800 });
    if (!image) return invalid(res, 'Gunakan foto JPEG, PNG, atau WebP yang dapat diperkecil hingga di bawah 100 KB.');
  }
  const external = image && storageEnabled('media');
  if (image && !external && process.env.NODE_ENV === 'production') {
    return res.status(503).json({ error: 'Bucket media R2 belum dikonfigurasi.' });
  }
  const client = await pool.connect();
  let newKey;
  let oldKey;
  let committing = false;
  let article;
  try {
    await client.query('BEGIN');
    const { rows: [category] } = await client.query('SELECT code FROM article_categories WHERE code = $1 FOR KEY SHARE', [categoryCode]);
    if (!category) return invalid(res, 'Kategori artikel tidak tersedia.');
    let current;
    if (!create) {
      const result = await client.query(
        `SELECT a.id, t.slug, t.edit_revision AS revision, t.cover_version AS "coverVersion",
           t.cover_data IS NULL AS "externalCover",
           COALESCE(t.published_at, t.planned_publication_at) AS "previousPublicationDate" ${source}
         WHERE a.id = $1 AND t.locale = $2 AND ${available}
           AND ($3::integer IS NULL OR a.created_by = $3) FOR UPDATE OF a, t`, [id, locale, articleOwner(res)]
      );
      current = result.rows[0];
      if (!current) return missing(res);
      if (current.revision !== revision) return res.status(409).json({ error: 'Artikel sudah diubah. Muat ulang sebelum menyimpan.' });
    } else {
      const { rows: [created] } = await client.query(
        'INSERT INTO articles (code, category_code, created_by) VALUES ($1, $2, $3) RETURNING id',
        ['editor-' + randomUUID(), categoryCode, res.locals.websiteUser.id]
      );
      const base = title.normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+/, '').slice(0, 170).replace(/-+$/, '') || 'artikel';
      current = { ...created, slug: base + '-' + created.id };
    }
    const internalLinks = readLinks(links, current.slug);
    if (internalLinks === undefined) return invalid(res, 'Periksa tautan internal. Gunakan tujuan artikel atau kategori lowongan yang berbeda.');
    const publicationTime = publicationDate === undefined ? current.previousPublicationDate ?? null : date;
    const version = image ? randomUUID() : null;
    if (external) {
      newKey = coverKey(current.id, version);
      try {
        await putObject('media', newKey, image, resizedImageType);
      } catch (error) {
        console.error('Sampul artikel belum tersimpan di R2.', error.name);
        return res.status(502).json({ error: 'Sampul belum bisa disimpan ke R2. Coba lagi.' });
      }
    }
    const coverChanged = Boolean(image || removeCover);
    if (coverChanged && current.externalCover && current.coverVersion) oldKey = coverKey(current.id, current.coverVersion);
    if (!create) await client.query('UPDATE articles SET category_code = $2 WHERE id = $1', [current.id, categoryCode]);
    await client.query(
      `INSERT INTO article_translations (article_id, locale, slug, title, excerpt, body, published_at,
          internal_links, cover_version, cover_data, cover_alt, cover_credit, edit_revision, planned_publication_at)
       VALUES ($1, $2, $3, $4, $5, $6, CASE WHEN $7 THEN COALESCE($15::timestamptz, now()) END, $8, $9, $10, $11, $12, $13,
         CASE WHEN NOT $7 THEN $15::timestamptz END)
       ON CONFLICT (article_id, locale) DO UPDATE SET title = EXCLUDED.title, excerpt = EXCLUDED.excerpt, body = EXCLUDED.body,
         published_at = EXCLUDED.published_at, planned_publication_at = EXCLUDED.planned_publication_at,
         internal_links = EXCLUDED.internal_links, cover_alt = EXCLUDED.cover_alt, cover_credit = EXCLUDED.cover_credit,
         cover_version = CASE WHEN $14 THEN EXCLUDED.cover_version ELSE article_translations.cover_version END,
         cover_data = CASE WHEN $14 THEN EXCLUDED.cover_data ELSE article_translations.cover_data END,
         edit_revision = EXCLUDED.edit_revision`,
      [current.id, locale, current.slug, title.trim(), excerpt.trim(), JSON.stringify(blocks), publish,
        internalLinks === null ? null : JSON.stringify(internalLinks), version, external ? null : image,
        removeCover ? null : coverAlt.trim(), removeCover ? null : coverCredit.trim(), randomUUID(), coverChanged, publicationTime]
    );
    const result = await client.query(`SELECT ${fields} ${source} WHERE a.id = $1 AND t.locale = $2 AND ${available}`, [current.id, locale]);
    article = result.rows[0];
    committing = true;
    await client.query('COMMIT');
  } finally {
    try {
      await client.query('ROLLBACK');
    } finally {
      client.release();
      if (newKey && !committing) await removeObject(newKey);
    }
  }
  if (oldKey) await removeObject(oldKey);
  res.status(create ? 201 : 200).json({ article });
});
