import express from 'express';
import { fileURLToPath } from 'node:url';
import { emailAdmin } from './modules/email/routes.js';
import { auth } from './modules/auth/routes.js';
import { profile } from './modules/job-seekers/routes.js';
import { employers } from './modules/employers/routes.js';
import { jobs, renderCompanyListing, renderJobDetail } from './modules/jobs/routes.js';
import { searchSynonymAdmin } from './modules/jobs/search-synonym-admin.js';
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
import { articleAdmin } from './modules/articles/admin.js';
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
import { employerPostingPath, dashboardRedirect, promotionEditorPath, promotionManagePath, sitePages, sitePageTitle } from './site-pages.js';
import { sendPage } from './render-page.js';
import { adminSiteCopy, publicSiteCopy, readSitePage } from './modules/dashboard/site-copy.js';
import { ownPromotion, publicPromotions, readPublicPromotion } from './modules/promotions/routes.js';

import { promotionAdmin, promotionContact } from './modules/promotions/management.js';

export const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_CADDY_PROXY === 'true') app.set('trust proxy', 1);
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
app.put('/api/auth/promotion', express.json({ limit: '96kb' }));
app.post('/api/auth/admin/promotions/:code/review', express.json({ limit: '96kb' }));
app.use('/api/auth/management/job-editor', express.json({ limit: '64kb' }));
app.use('/api/auth/admin/site-copy', express.json({ limit: '96kb' }));
app.use('/api/auth/admin/articles', articleAdmin);
app.use(express.json({ limit: '16kb' }));
app.use('/api/auth', auth);
auth.use('/profile', profile);
auth.use('/employer', employers);
auth.use('/dashboard', dashboard);
auth.use('/promotion', ownPromotion);
auth.use('/promotion-contact', promotionContact);
auth.use('/admin/promotions', promotionAdmin);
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
auth.use('/admin/job-search-synonyms', searchSynonymAdmin);
auth.use('/admin/email', emailAdmin);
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
app.get('/pasang-lowongan', (req, res) => {
  const queryStart = req.originalUrl.indexOf('?');
  res.redirect(301, employerPostingPath + (queryStart < 0 ? '' : req.originalUrl.slice(queryStart)));
});
app.get(employerPostingPath, (_req, res) => sendPage(res, 'Pasang Iklan Lowongan Kerja | Lowongan1'));
app.get(['/dashboard', '/dashboard/:section', '/dashboard/:section/:detail'], (req, res) => {
  res.set('X-Robots-Tag', 'noindex');
  const destination = dashboardRedirect(req.path);
  if (destination) {
    const queryStart = req.originalUrl.indexOf('?');
    return res.redirect(301, destination + (queryStart < 0 ? '' : req.originalUrl.slice(queryStart)));
  }
  return sendPage(res, 'Dashboard | Lowongan1');
});
app.get('/lowongan/perusahaan/:reference', renderCompanyListing);
app.get('/lowongan/:reference', renderJobDetail);
app.get(['/media/logo', '/lowongan1-logo.png', '/lowongankerja1-logo.png'], serveLogo);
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
app.get('/butuh-kerjaan', (_req, res) => res.redirect(301, '/cari-kerja'));
app.get('/promosikan-diri', (req, res) => {
  const queryStart = req.originalUrl.indexOf('?');
  res.redirect(301, promotionEditorPath + (queryStart < 0 ? '' : req.originalUrl.slice(queryStart)));
});
app.get('/cari-kerja/iklan-saya', (_req, res) => res.redirect(302, promotionManagePath));
app.get(['/butuh-kerjaan/:code', '/promosi-pencari-kerja/:code'], (req, res) =>
  res.redirect(301, '/cari-kerja/' + encodeURIComponent(req.params.code)));
app.get('/cari-kerja', (_req, res) => sendPage(res, 'Cari Kerja | Lowongan1'));
app.get(promotionEditorPath, (_req, res) => sendPage(res, 'Pasang Iklan Cari Kerja | Lowongan1'));
app.get([promotionManagePath, promotionManagePath + '/:code'], (req, res) => sendPage(
  res.set('X-Robots-Tag', 'noindex'),
  (req.params.code ? 'Edit Iklan Cari Kerja' : 'Iklan Cari Kerja Saya') + ' | Lowongan1'
));
app.get('/cari-kerja/contoh', (_req, res) => sendPage(res, 'Contoh Iklan Cari Kerja | Lowongan1'));
app.get('/cari-kerja/:code', async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  const promotion = await readPublicPromotion(req.params.code);
  if (!promotion) return sendPage(res.status(404), 'Iklan Cari Kerja Tidak Tersedia | Lowongan1');
  return sendPage(res, promotion.headline + ' | Cari Kerja | Lowongan1');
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
