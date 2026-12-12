import express from 'express';
import { fileURLToPath } from 'node:url';
import { auth } from './modules/auth/routes.js';
import { profile } from './modules/job-seekers/routes.js';
import { employers } from './modules/employers/routes.js';
import { jobs, renderJobDetail } from './modules/jobs/routes.js';
import { websiteManagement } from './modules/jobs/publication.js';
import { taxonomy } from './modules/taxonomy/routes.js';
import { masterAdmin } from './modules/taxonomy/admin.js';
import { pageTitleAdmin, pageTitles, renderJobPage } from './modules/taxonomy/page-titles.js';
import { dashboard } from './modules/dashboard/routes.js';
import { adminPeople } from './modules/dashboard/people.js';
import { adminRecords } from './modules/dashboard/admin-records.js';
import { databaseBackup } from './modules/dashboard/database-backup.js';
import { access } from './modules/access/routes.js';
import { articles, renderArticlePage } from './modules/articles/routes.js';
import { locations } from './modules/locations/routes.js';
import { locationAdmin } from './modules/locations/admin.js';
import { chatAdmin, recruitment } from './modules/recruitment/chat.js';
import { candidateApplications } from './modules/recruitment/applications.js';
import { packageAdmin } from './modules/job-packages/routes.js';
import { serveLogo, storageAdmin } from './modules/storage/media.js';
import { staffPosting } from './modules/staff-posting/routes.js';
import { jobEditor } from './modules/jobs/admin.js';
import { publicEmploymentTypes } from './modules/jobs/employment-types.js';
import { serveCompanyLogo } from './modules/storage/company-logo.js';
import { sitePages, sitePageTitle } from './site-pages.js';
import { sendPage } from './render-page.js';
import { adminSiteCopy, publicSiteCopy, readSitePage } from './modules/dashboard/site-copy.js';
import { ownPromotion, publicPromotions, readPublicPromotion } from './modules/promotions/routes.js';

export const app = express();
app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.set({
    'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'",
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY'
  });
  if (process.env.COOKIE_SECURE === 'true') {
    res.set('Strict-Transport-Security', 'max-age=31536000');
  }
  next();
});
app.use('/api/auth/management/staff-postings', express.json({ limit: '64kb' }));
app.post('/api/auth/employer/jobs', express.json({ limit: '64kb' }));
app.use('/api/auth/management/job-editor', express.json({ limit: '64kb' }));
app.use('/api/auth/admin/site-copy', express.json({ limit: '96kb' }));
app.use(express.json({ limit: '16kb' }));
app.use('/api/auth', auth);
auth.use('/profile', profile);
auth.use('/employer', employers);
auth.use('/dashboard', dashboard);
auth.use('/promotion', ownPromotion);
auth.use('/admin/access', access);
auth.use('/admin/master', masterAdmin);
auth.use('/admin/people', adminPeople);
auth.use('/admin/records', adminRecords);
auth.use('/admin/database-backup', databaseBackup);
auth.use('/admin/site-copy', adminSiteCopy);
auth.use('/admin/locations', locationAdmin);
auth.use('/management', websiteManagement);
auth.use('/management/staff-postings', staffPosting);
auth.use('/management/job-editor', jobEditor);
auth.use('/admin/page-titles', pageTitleAdmin);
auth.use('/admin/chat', chatAdmin);
auth.use('/admin/job-packages', packageAdmin);
auth.use('/admin/storage', storageAdmin);
auth.use('/recruitment', recruitment);
recruitment.use((_req, res, next) => {
  if (res.locals.recruitmentUser.role !== 'job_seeker') {
    return res.status(403).json({ error: 'Fitur ini tersedia untuk pencari kerja.' });
  }
  next();
});
recruitment.use(candidateApplications);
app.use('/api/categories', taxonomy);
app.use('/api/page-titles', pageTitles);
app.use('/api/jobs', jobs);
app.use('/api/employment-types', publicEmploymentTypes);
app.use('/api/articles', articles);
app.use('/api/locations', locations);
app.use('/api/site-content', publicSiteCopy);
app.use('/api/promotions', publicPromotions);

app.use('/api', (_req, res) => res.status(404).json({ error: 'Endpoint tidak ditemukan.' }));
app.get(['/', '/index.html', '/lowongan/kategori/:category', '/lowongan/kategori/:category/:subcategory'], renderJobPage);
app.get('/lowongan/:reference', renderJobDetail);
app.get(['/media/logo', '/lowongankerja1-logo.png'], serveLogo);
app.get('/media/companies/:companyId/logo', serveCompanyLogo);
for (const page of sitePages) {
  app.get(page.path, async (req, res) => {
    if (req.path !== page.path) {
      const { search } = new URL(req.originalUrl, 'http://localhost');
      return res.redirect(301, page.path + search);
    }
    const current = await readSitePage(page);
    return sendPage(res, sitePageTitle(current), current.description);
  });
}
app.get('/promosikan-diri', (_req, res) => sendPage(res, 'Promosikan Diri | LowonganKerja1'));
app.get('/promosi-pencari-kerja/:code', async (req, res) => {
  const promotion = await readPublicPromotion(req.params.code);
  if (!promotion) return sendPage(res.status(404), 'Promosi Diri Tidak Tersedia | LowonganKerja1');
  return sendPage(res, promotion.headline + ' | LowonganKerja1');
});
app.use(express.static(fileURLToPath(new URL('../dist/', import.meta.url))));
app.get(['/artikel', '/artikel/:slug', '/artikel/kategori/:category'], renderArticlePage);

app.use((error, _req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.status >= 400 && error.status < 500) {
    return res.status(error.status).json({ error: 'Permintaan tidak valid.' });
  }
  console.error(error);
  res.status(500).json({ error: 'Server sedang mengalami gangguan. Coba lagi sebentar.' });
});
