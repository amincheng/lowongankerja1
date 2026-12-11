import { Router } from 'express';
import { pool } from '../../database/pool.js';

export const taxonomy = Router();

taxonomy.get('/', async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT categories.name,
       COALESCE(json_agg(json_build_object('id', subcategories.id, 'name', subcategories.name)
         ORDER BY subcategories.name) FILTER (WHERE subcategories.id IS NOT NULL), '[]') AS subcategories
     FROM categories LEFT JOIN subcategories ON subcategories.category = categories.name
     GROUP BY categories.name ORDER BY categories.name`
  );
  res.json(rows);
});
