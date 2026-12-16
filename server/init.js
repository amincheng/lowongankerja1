import { readFile } from 'node:fs/promises';
import { runDatabaseOperation } from './database/operations.js';
import { seedArticles } from './database/seeds/articles.js';

const files = [
  'schema/core.sql', 'schema/profile.sql', 'schema/companies.sql', 'schema/access.sql',
  'schema/articles.sql', 'schema/locations.sql', 'schema/districts.sql', 'schema/region-names.sql', 'schema/page-titles.sql', 'schema/taxonomy-slugs.sql', 'schema/recruitment.sql',
  'schema/job-management.sql', 'schema/job-packages.sql', 'schema/work-history.sql', 'schema/storage.sql',
  'schema/staff-posting.sql', 'schema/employer-profiles.sql', 'seeds/districts-id.sql', 'schema/master-data.sql', 'schema/job-content.sql',
  'schema/job-administration.sql', 'schema/job-subcategories.sql', 'schema/location-tag-regions.sql', 'schema/site-and-promotions.sql', 'schema/admin-operations.sql',
  'seeds/job-categories-domestic-and-services.sql', 'schema/cari-kerja.sql', 'schema/promotion-access.sql', 'schema/seeker-profile-details.sql',
  'schema/seeker-personal-details.sql', 'schema/education-levels.sql', 'schema/promotion-onboarding.sql', 'schema/promotion-domicile.sql',
  'schema/employer-dashboard.sql', 'schema/company-opening-template.sql', 'schema/company-profile-region.sql', 'schema/lowongan1-brand.sql', 'schema/email-activation.sql',
  'schema/demo-account-emails.sql', 'schema/email-settings.sql', 'schema/account-deletion.sql', 'schema/promotion-payments.sql', 'schema/promotion-payment-years.sql', 'schema/promotion-payment-contacts.sql', 'schema/jakarta-province-name.sql',
  'seeds/skills-operasional-dan-jasa.sql', 'seeds/skills-percetakan-event-dan-jasa.sql', 'seeds/skills-properti-kuliner-dan-jasa.sql',
  'seeds/skills-hewan-perawatan-dan-operasional.sql', 'seeds/skills-penataan-kelompok.sql', 'seeds/skills-ritel-kuliner-dan-layanan-lapangan.sql',
  'seeds/skills-bengkel-ritel-dan-layanan.sql', 'seeds/skills-konveksi-toko-dan-rumah-tangga.sql', 'seeds/skills-perawatan-hajatan-dan-lapangan.sql',
  'seeds/skills-teknologi-digital-dan-jasa.sql', 'seeds/skills-low-code-media-dan-layanan.sql', 'seeds/skills-cloud-otomotif-dan-perawatan.sql',
  'seeds/skills-integrasi-umkm-dan-perawatan.sql', 'seeds/skills-aplikasi-bisnis-dan-jasa-rumahan.sql',
  'seeds/skills-hapus-entri-mirip.sql'
];
const stages = files.map(file => [file, async client => {
  await client.query(await readFile(new URL('./database/' + file, import.meta.url), 'utf8'));
}]);
stages.push(['Artikel', seedArticles]);

await runDatabaseOperation('migration', stages);
console.log('Migrasi database selesai.');
