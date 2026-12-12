import { Router } from 'express';
import { pool } from '../../database/pool.js';
import { sendPage } from '../../render-page.js';

export const articles = Router();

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

  const { rows } = await pool.query(
    `SELECT content.locale, content.slug, content.title, content.excerpt, content.published_at AS "publishedAt",
        articles.category_code AS "categoryCode", category_names.name AS category
     FROM article_translations AS content JOIN articles ON articles.id = content.article_id
     LEFT JOIN article_category_translations AS category_names
       ON category_names.category_code = articles.category_code AND category_names.locale = content.locale
     WHERE content.locale = $1 AND content.published_at <= now()
       AND ($2 = '' OR articles.category_code = $2)
       AND strpos(lower(concat_ws(' ', content.title, content.excerpt)), lower($3)) > 0
     ORDER BY content.published_at DESC, content.article_id DESC LIMIT 13 OFFSET $4`,
    [res.locals.articleLocale, category, q.trim(), (Number(page) - 1) * 12]
  );
  res.json({ articles: rows.slice(0, 12), hasNext: rows.length > 12 });
});

async function findPublishedArticle(slug, locale) {
  if (slug.length > 200 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
    return null;
  }
  const { rows: [article] } = await pool.query(
    `SELECT content.locale, content.slug, content.title, content.excerpt, content.body,
       content.published_at AS "publishedAt", articles.category_code AS "categoryCode", category_names.name AS category
     FROM article_translations AS content JOIN articles ON articles.id = content.article_id
     LEFT JOIN article_category_translations AS category_names
       ON category_names.category_code = articles.category_code AND category_names.locale = content.locale
     WHERE content.locale = $1 AND content.slug = $2 AND content.published_at <= now()`,
    [locale, slug]
  );
  return article ?? null;
}

articles.get('/:slug', async (req, res) => {
  const article = await findPublishedArticle(req.params.slug, res.locals.articleLocale);
  if (!article) return res.status(404).json({ error: 'Artikel tidak ditemukan.' });
  res.json({ article });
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
  await sendPage(res, title + ' | LowonganKerja1');
}
