import { readFile } from 'node:fs/promises';
import { runDatabaseOperation } from './database/operations.js';
import { seedArticles } from './database/seeds/articles.js';
import { expandSkillCatalog, seedSkillCatalog } from './database/seeds/skill-catalog.js';

const files = [
  'schema/core.sql', 'schema/profile.sql', 'schema/companies.sql', 'schema/access.sql',
  'schema/articles.sql', 'schema/article-editor.sql', 'schema/locations.sql', 'schema/districts.sql', 'schema/region-names.sql', 'schema/page-titles.sql', 'schema/taxonomy-slugs.sql', 'schema/recruitment.sql',
  'schema/job-management.sql', 'schema/job-packages.sql', 'schema/work-history.sql', 'schema/storage.sql',
  'schema/staff-posting.sql', 'schema/employer-profiles.sql', 'seeds/districts-id.sql', 'schema/master-data.sql', 'schema/job-content.sql',
  'schema/job-administration.sql', 'schema/job-subcategories.sql', 'schema/location-tag-regions.sql', 'schema/site-and-promotions.sql', 'schema/admin-operations.sql',
  'seeds/job-categories-domestic-and-services.sql', 'schema/cari-kerja.sql', 'schema/promotion-access.sql', 'schema/seeker-profile-details.sql',
  'schema/seeker-personal-details.sql', 'schema/education-levels.sql', 'schema/promotion-onboarding.sql', 'schema/promotion-domicile.sql',
  'schema/employer-dashboard.sql', 'schema/company-opening-template.sql', 'schema/company-profile-region.sql', 'schema/lowongan1-brand.sql', 'schema/email-activation.sql',
  'schema/demo-account-emails.sql', 'schema/email-settings.sql', 'schema/account-deletion.sql', 'schema/promotion-payments.sql', 'schema/promotion-payment-years.sql', 'schema/promotion-payment-contacts.sql', 'schema/jakarta-province-name.sql', 'schema/job-search-synonyms.sql',
  'schema/promotion-shared-payment-phone.sql', 'schema/hybrid-label.sql', 'schema/skill-suggestions.sql',
  'schema/promotion-reviews.sql', 'schema/promotion-review-decisions.sql', 'schema/promotion-contact-privacy.sql',
  'schema/company-whatsapp.sql', 'schema/article-authors.sql'
];
const stages = files.map(file => [file, async client => {
  await client.query(await readFile(new URL('./database/' + file, import.meta.url), 'utf8'));
}]);
stages.push(['Artikel', seedArticles]);
stages.push(['Master skill', seedSkillCatalog]);
stages.push(['Perluasan master skill', expandSkillCatalog]);

await runDatabaseOperation('migration', stages);
console.log('Migrasi database selesai.');
