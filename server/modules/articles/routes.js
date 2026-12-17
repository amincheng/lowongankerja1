import { jobCategoryName, relatedArticle } from './links.js';
import { Router } from 'express';
import { pool } from '../../database/pool.js';
import { sendPage } from '../../render-page.js';
import { sendArticleCover } from './covers.js';

export const articles = Router();
const pageSize = 12;
const sentenceSegmenter = new Intl.Segmenter('id', { granularity: 'sentence' });

function articlePreview(intro, excerpt) {
  return Array.from(sentenceSegmenter.segment(intro?.trim() || excerpt), item => item.segment.trim())
    .filter(Boolean).slice(0, 3).join(' ');
}

function validLocale(locale) {
  return typeof locale === 'string' && locale.length <= 30 && /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/.test(locale);
}

articles.use((req, res, next) => {
  const { lang = 'id' } = req.query;
  if (!validLocale(lang)) {
    return res.status(400).json({ error: 'Kode bahasa tidak valid.' });
  }
  res.locals.articleLocale = lang;
  next();
});

articles.get('/categories', async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT article_categories.code, article_category_translations.name
     FROM article_categories JOIN article_category_translations ON category_code = article_categories.code
     WHERE locale = $1 ORDER BY sort_order, code`, [res.locals.articleLocale]
  );
  res.json({ categories: rows });
});

articles.get('/', async (req, res) => {
  const { q = '', category = '', page = '1' } = req.query;
  if (typeof q !== 'string' || q.length > 120 || q.includes('\0') || typeof category !== 'string' ||
      category.length > 80 || (category && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(category)) ||
      typeof page !== 'string' || !/^[1-9]\d{0,4}$/.test(page)) {
    return res.status(400).json({ error: 'Filter artikel tidak valid.' });
  }

  const pageNumber = Number(page);
  const { rows } = await pool.query(
    `WITH matching AS (
       SELECT content.article_id AS "articleId", content.locale, content.slug, content.title, content.excerpt,
         content.published_at AS "publishedAt", articles.category_code AS "categoryCode",
         (content.cover_version IS NOT NULL) AS "hasCover", content.cover_alt AS "coverAlt"
       FROM article_translations AS content JOIN articles ON articles.id = content.article_id
       WHERE content.locale = $1 AND articles.deleted_at IS NULL AND content.published_at <= now()
         AND ($2 = '' OR articles.category_code = $2)
         AND strpos(lower(concat_ws(' ', content.title, content.excerpt)), lower($3)) > 0
     )
     SELECT totals.total, listing.*,
       (SELECT string_agg(paragraph.text, ' ' ORDER BY paragraph.position)
        FROM (
          SELECT block->>'text' AS text, position
          FROM jsonb_array_elements(details.body) WITH ORDINALITY AS blocks(block, position)
          WHERE block->>'type' = 'paragraph' AND btrim(block->>'text') <> ''
          ORDER BY position LIMIT 3
        ) AS paragraph) AS intro
     FROM (SELECT count(*)::integer AS total FROM matching) AS totals
     LEFT JOIN LATERAL (
       SELECT matching.*, category_names.name AS category
       FROM matching LEFT JOIN article_category_translations AS category_names
         ON category_names.category_code = matching."categoryCode" AND category_names.locale = matching.locale
       ORDER BY matching."publishedAt" DESC, matching."articleId" DESC LIMIT $4 OFFSET $5
     ) AS listing ON true
     LEFT JOIN article_translations AS details ON details.article_id = listing."articleId" AND details.locale = listing.locale
     ORDER BY listing."publishedAt" DESC, listing."articleId" DESC`,
    [res.locals.articleLocale, category, q.trim(), pageSize, (pageNumber - 1) * pageSize]
  );
  const totalPages = Math.ceil(rows[0].total / pageSize);
  const entries = rows.flatMap(({ total, articleId, intro, ...article }) => articleId === null ? [] : [
    { ...article, preview: articlePreview(intro, article.excerpt) }
  ]);
  res.json({ articles: entries, hasNext: pageNumber < totalPages, totalPages });
});

async function findPublishedArticle(slug, locale) {
  if (slug.length > 200 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
    return null;
  }
  const { rows: [article] } = await pool.query(
    `SELECT content.locale, content.slug, content.title, content.excerpt, content.body,
       content.published_at AS "publishedAt", articles.category_code AS "categoryCode", category_names.name AS category,
       (content.cover_version IS NOT NULL) AS "hasCover", content.cover_alt AS "coverAlt", content.cover_credit AS "coverCredit",
       CASE WHEN content.internal_links IS NOT NULL THEN COALESCE((
         SELECT jsonb_agg(item.link ORDER BY item.position)
         FROM jsonb_array_elements(content.internal_links) WITH ORDINALITY AS item(link, position)
         WHERE item.link->>'href' NOT LIKE '/artikel/%' OR EXISTS (
           SELECT FROM article_translations linked JOIN articles linked_article ON linked_article.id = linked.article_id
           WHERE linked.slug = substr(item.link->>'href', length('/artikel/') + 1)
             AND linked.locale = 'id' AND linked.published_at <= now() AND linked_article.deleted_at IS NULL
         )
       ), '[]'::jsonb) END AS links
     FROM article_translations AS content JOIN articles ON articles.id = content.article_id
     LEFT JOIN article_category_translations AS category_names
       ON category_names.category_code = articles.category_code AND category_names.locale = content.locale
     WHERE content.locale = $1 AND content.slug = $2 AND articles.deleted_at IS NULL AND content.published_at <= now()`,
    [locale, slug]
  );
  return article ?? null;
}

articles.get('/:slug/cover', async (req, res) => {
  const { slug } = req.params;
  if (slug.length > 200 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return res.sendStatus(404);
  const { rows: [cover] } = await pool.query(
    `SELECT a.id, t.cover_version AS version, t.cover_data AS data
     FROM article_translations t JOIN articles a ON a.id = t.article_id
     WHERE t.slug = $1 AND t.locale = $2 AND t.published_at <= now() AND a.deleted_at IS NULL`, [slug, res.locals.articleLocale]
  );
  res.set('Cache-Control', 'no-store');
  await sendArticleCover(res, cover);
});

articles.get('/:slug', async (req, res) => {
  const article = await findPublishedArticle(req.params.slug, res.locals.articleLocale);
  if (!article) return res.status(404).json({ error: 'Artikel tidak ditemukan.' });
  if (article.links !== null) return res.json({ article });
  const { rows: [links] } = await pool.query(
    `SELECT
       (SELECT json_build_object('name', name, 'slug', slug)
        FROM categories WHERE name = $1 AND slug IS NOT NULL) AS "jobCategory",
       (SELECT json_agg(json_build_object('slug', t.slug, 'title', t.title)
                       ORDER BY (t.slug > $2) DESC, t.slug)
        FROM article_translations t JOIN articles a ON a.id = t.article_id
        WHERE t.locale = $3 AND t.published_at <= now() AND a.deleted_at IS NULL AND t.slug <> $2
          AND a.category_code = $4) AS candidates`,
    [jobCategoryName(article), article.slug, article.locale, article.categoryCode]
  );
  res.json({ article: {
    ...article,
    jobCategory: links.jobCategory,
    related: relatedArticle(article, links.candidates ?? [])
  } });
});

export async function renderArticlePage(req, res) {
  const { slug, category } = req.params;
  const { lang = 'id', category: legacyCategory, ...filters } = req.query;
  if (!slug && !category && typeof legacyCategory === 'string' && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(legacyCategory)) {
    const params = new URLSearchParams(filters);
    if (lang !== 'id' && validLocale(lang)) params.set('lang', lang);
    return res.redirect(301, '/artikel/kategori/' + legacyCategory + (params.size ? '?' + params : ''));
  }
  let title = 'Artikel Dunia Kerja & HRD';
  if (slug && validLocale(lang)) {
    try {
      const article = await findPublishedArticle(slug, lang);
      if (article) title = article.title;
      else res.status(404);
    } catch (error) {
      console.error('Judul artikel belum dapat dimuat.', error.code ?? '');
    }
  }
  if (category && validLocale(lang)) {
    const { rows: [item] } = await pool.query(
      'SELECT name FROM article_category_translations WHERE category_code = $1 AND locale = $2', [category, lang]
    );
    if (!item) res.status(404);
    else title = 'Artikel tentang ' + item.name;
  }
  await sendPage(res, title + ' | Lowongan1');
}
