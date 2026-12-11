import { readFile } from 'node:fs/promises';
import { pool } from './database/pool.js';
import { seedArticles } from './database/seeds/articles.js';

try {
  await pool.query(await readFile(new URL('./database/schema/core.sql', import.meta.url), 'utf8'));
  await pool.query(await readFile(new URL('./database/schema/profile.sql', import.meta.url), 'utf8'));
  await pool.query(await readFile(new URL('./database/schema/companies.sql', import.meta.url), 'utf8'));
  await pool.query(await readFile(new URL('./database/schema/access.sql', import.meta.url), 'utf8'));
  await pool.query(await readFile(new URL('./database/schema/articles.sql', import.meta.url), 'utf8'));
  await pool.query(await readFile(new URL('./database/schema/locations.sql', import.meta.url), 'utf8'));
  await pool.query(await readFile(new URL('./database/schema/districts.sql', import.meta.url), 'utf8'));
  await pool.query(await readFile(new URL('./database/seeds/districts-id.sql', import.meta.url), 'utf8'));
  await seedArticles();
  console.log('Tabel dan data demo siap.');
} finally {
  await pool.end();
}
