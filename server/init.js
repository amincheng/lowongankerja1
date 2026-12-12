import { readFile } from 'node:fs/promises';
import { runDatabaseOperation } from './database/operations.js';
import { seedArticles } from './database/seeds/articles.js';

const files = [
  'schema/core.sql', 'schema/profile.sql', 'schema/companies.sql', 'schema/access.sql',
  'schema/articles.sql', 'schema/locations.sql', 'schema/districts.sql', 'schema/page-titles.sql', 'schema/taxonomy-slugs.sql', 'schema/recruitment.sql',
  'schema/job-management.sql', 'schema/job-packages.sql', 'schema/work-history.sql', 'schema/storage.sql',
  'schema/staff-posting.sql', 'schema/employer-profiles.sql', 'seeds/districts-id.sql', 'schema/master-data.sql', 'schema/job-content.sql',
  'schema/job-administration.sql', 'schema/job-subcategories.sql', 'schema/location-tag-regions.sql', 'schema/site-and-promotions.sql', 'schema/admin-operations.sql'
];
const stages = files.map(file => [file, async client => {
  await client.query(await readFile(new URL('./database/' + file, import.meta.url), 'utf8'));
}]);
stages.push(['Artikel', seedArticles]);

await runDatabaseOperation('migration', stages);
console.log('Migrasi database selesai.');
