import { Router } from 'express';
import { pool } from '../../database/pool.js';

export const taxonomy = Router();

taxonomy.get('/', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT categories.name, categories.slug,
       COALESCE(json_agg(json_build_object('id', subcategories.id, 'name', subcategories.name, 'slug', subcategories.slug)
         ORDER BY subcategories.name) FILTER (WHERE subcategories.id IS NOT NULL), '[]') AS subcategories
     FROM categories LEFT JOIN subcategories ON subcategories.category = categories.name
     WHERE (NOT $1::boolean OR categories.candidate_listing_enabled)
     GROUP BY categories.name ORDER BY categories.name`, [req.query.scope === 'cari-kerja']
  );
  res.json(rows);
});
