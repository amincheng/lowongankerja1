import { Router } from 'express';
import { pool } from '../../database/pool.js';

export const articles = Router();

articles.use((req, res, next) => {
  const { lang = 'id' } = req.query;
  if (typeof lang !== 'string' || lang.length > 30 || !/^[a-z]{2,3}(-[a-z0-9]{2,8})*$/.test(lang)) {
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

articles.get('/:slug', async (req, res) => {
  const { slug } = req.params;
  if (slug.length > 200 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
    return res.status(404).json({ error: 'Artikel tidak ditemukan.' });
  }
  const { rows: [article] } = await pool.query(
    `SELECT content.locale, content.slug, content.title, content.excerpt, content.body,
       content.published_at AS "publishedAt", articles.category_code AS "categoryCode", category_names.name AS category
     FROM article_translations AS content JOIN articles ON articles.id = content.article_id
     LEFT JOIN article_category_translations AS category_names
       ON category_names.category_code = articles.category_code AND category_names.locale = content.locale
     WHERE content.locale = $1 AND content.slug = $2 AND content.published_at <= now()`,
    [res.locals.articleLocale, slug]
  );
  if (!article) return res.status(404).json({ error: 'Artikel tidak ditemukan.' });
  res.json({ article });
});
