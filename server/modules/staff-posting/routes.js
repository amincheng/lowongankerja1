import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { pool } from '../../database/pool.js';
import { positiveId } from '../access/policy.js';
import { hashPassword } from '../auth/routes.js';
import { companyContactValues, validEmployerType } from '../companies/profile.js';
import { insertJob, jobTitleError, postingError, prepareLocations, validJobTitle, validText } from '../employers/posting.js';
import { publicListing, validRequestKey } from '../job-packages/credits.js';
import { requireWebsitePermission } from '../jobs/publication.js';
import { normalizeArrangement } from '../jobs/arrangement.js';
import { readJobContent } from '../jobs/content.js';
import { readSchedule } from '../jobs/schedule.js';
import { validEmploymentTypeName } from '../jobs/employment-types.js';
import { jobCodePath } from '../jobs/public-url.js';
import { recruitmentOptions, validId } from '../recruitment/rules.js';
import { companyLogoBody, companyLogoUrl, uploadCompanyLogo } from '../storage/company-logo.js';
import { storageEnabled } from '../storage/r2.js';
import { mailConfig } from '../email/settings.js';
import { normalizeEmail, sendPostingEmail } from './mail.js';

export const staffPosting = Router();
staffPosting.use(requireWebsitePermission('post_employer_jobs'));

const postings = `SELECT jobs.id, jobs.title, jobs.company, users.email, users.id AS "employerId",
       jobs.company_id AS "companyId", ${companyLogoUrl} AS "logoUrl",
       (${publicListing}) AS "isPublic", jobs.listing_starts_at AS "listingStartsAt",
       (jobs.publication_status = 'active' AND jobs.listing_starts_at > now()) AS scheduled,
       staff_job_postings.notified_at AS "notifiedAt", staff_job_postings.test_sent_at AS "testSentAt",
       employer_setups.user_id IS NOT NULL AS "needsSetup"
  FROM staff_job_postings JOIN jobs ON jobs.id = staff_job_postings.job_id
  JOIN companies ON companies.id = jobs.company_id
  JOIN users ON users.id = staff_job_postings.employer_id
  LEFT JOIN employer_setups ON employer_setups.user_id = users.id`;
const visiblePostings = '($1::integer IS NULL OR staff_job_postings.posted_by = $1)';
const postingPageSize = 20;
const actorFilter = user => user.role === 'super_admin' ? null : user.id;
const displayPosting = ({ id, title, company, email, notifiedAt, testSentAt, needsSetup, isPublic, listingStartsAt, scheduled, logoUrl }) => ({
  id, title, company, email, notifiedAt, testSentAt, needsSetup, isPublic, listingStartsAt, scheduled, logoUrl, url: jobCodePath(id)
});

class PostingError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function readPosting(client, user, jobId) {
  const { rows: [posting] } = await client.query(
    postings + ' WHERE ' + visiblePostings + ' AND jobs.id = $2', [actorFilter(user), jobId]
  );
  return posting;
}

staffPosting.get('/', async (req, res) => {
  const before = req.query.before === undefined ? null : positiveId(req.query.before);
  if (req.query.before !== undefined && !before) return res.status(400).json({ error: 'Halaman lowongan tidak valid.' });
  const { rows } = await pool.query(
    `${postings} WHERE jobs.deleted_at IS NULL AND ${visiblePostings} AND ($2::integer IS NULL OR jobs.id < $2)
      ORDER BY jobs.id DESC LIMIT $3`, [actorFilter(res.locals.websiteUser), before, postingPageSize + 1]
  );
  res.json({ posts: rows.slice(0, postingPageSize).map(displayPosting),
    next: rows.length > postingPageSize ? rows[postingPageSize - 1].id : null,
    mailEnabled: Boolean(await mailConfig()), logoEnabled: storageEnabled('media') });
});

async function employerForPosting(client, email) {
  const passwordHash = await hashPassword(randomBytes(24).toString('base64url'));
  const { rows: [created] } = await client.query(
    `INSERT INTO users (email, password_hash, role) VALUES ($1, $2, 'employer')
     ON CONFLICT (email) DO NOTHING RETURNING id`, [email, passwordHash]
  );
  if (created) {
    await client.query('INSERT INTO employer_setups (user_id, temporary_hash) VALUES ($1, $2)', [created.id, passwordHash]);
    return created.id;
  }
  const { rows: [employer] } = await client.query('SELECT id, role FROM users WHERE email = $1 FOR UPDATE', [email]);
  if (employer?.role !== 'employer') throw new PostingError(409, 'Email ini sudah dipakai oleh akun selain pemberi kerja.');
  return employer.id;
}

async function companyForPosting(client, employerId, { name, profile, employerType, industry, website, whatsapp }) {
  const { rows: [match] } = await client.query(
    `SELECT companies.id, (membership.status = 'active' AND
       (membership.role = 'owner' OR 'publish_jobs' = ANY(membership.permissions))) AS allowed
     FROM companies JOIN company_memberships AS membership ON membership.company_id = companies.id
     WHERE membership.user_id = $1 AND lower(btrim(companies.name)) = lower($2) AND companies.employer_type = $3
     ORDER BY allowed DESC, companies.id LIMIT 1 FOR NO KEY UPDATE OF companies FOR SHARE OF membership`,
    [employerId, name, employerType]
  );
  if (match) {
    if (!match.allowed) throw new PostingError(403, 'Akun pemberi kerja ini tidak memiliki izin aktif untuk menerbitkan lowongan di perusahaan tersebut.');
    if (industry || website || whatsapp) await client.query(
      `UPDATE companies SET industry = CASE WHEN btrim(industry) = '' THEN $2 ELSE industry END,
         website = CASE WHEN btrim(website) = '' THEN $3 ELSE website END,
         whatsapp = CASE WHEN whatsapp = '' THEN $4 ELSE whatsapp END
       WHERE id = $1 AND (($2 <> '' AND btrim(industry) = '') OR ($3 <> '' AND btrim(website) = '') OR ($4 <> '' AND whatsapp = ''))`,
      [match.id, industry, website, whatsapp]
    );
    return match.id;
  }
  const { rows: [company] } = await client.query(
    `INSERT INTO companies (created_by, name, description, employer_type, industry, website, whatsapp)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [employerId, name, profile, employerType, industry, website, whatsapp]
  );
  await client.query(
    "INSERT INTO company_memberships (company_id, user_id, role) VALUES ($1, $2, 'owner')", [company.id, employerId]
  );
  return company.id;
}

staffPosting.post('/', async (req, res) => {
  const { requestKey, email, company, title, employmentType, category, subcategoryId, employerType = 'company', industry = '',
    locations, openingBlocks, companyProfileBlocks, requirementsText, descriptionBlocks, requirementsBlocks, applicationInstructions,
    salary = '' } = req.body ?? {};
  const arrangement = normalizeArrangement(req.body?.arrangement ?? 'Di kantor');
  if (!validJobTitle(title)) return res.status(400).json({ error: jobTitleError });
  const contact = companyContactValues(req.body?.companyWebsite, req.body?.companyWhatsapp);
  if (contact.error) return res.status(400).json({ error: contact.error });
  const recipient = normalizeEmail(email);
  const description = readJobContent(descriptionBlocks, req.body?.description, 3000, false);
  const requirements = readJobContent(requirementsBlocks, requirementsText, 2000);
  const opening = readJobContent(openingBlocks, req.body?.opening, 1000);
  const companyProfile = readJobContent(companyProfileBlocks, req.body?.companyProfile, 3000);
  if (!description || !requirements || !opening || !companyProfile) {
    return res.status(400).json({ error: 'Periksa isi dan batas karakter profil pemberi kerja, pembukaan, persyaratan, serta deskripsi.' });
  }
  const fields = [[company, 120], [applicationInstructions, 1500]];
  if (!recipient || !requestKey || !validRequestKey(requestKey) ||
      fields.some(([value, limit]) => !validText(value, limit) || !value.trim()) || !validText(salary, 80) ||
      !validEmployerType(employerType) || !validText(industry, 120) ||
      (category !== undefined && (!validText(category, 120) || !category.trim())) ||
      !validId(subcategoryId) || !validEmploymentTypeName(employmentType) ||
      !['Di kantor', 'Hybrid', 'Remote'].includes(arrangement)) {
    return res.status(400).json({ error: 'Periksa email perusahaan dan kelengkapan data iklan.' });
  }
  const prepared = Array.isArray(locations) && locations.length <= 20 && prepareLocations(locations);
  const settings = recruitmentOptions(req.body.recruitment);
  const schedule = readSchedule(req.body);
  if (!schedule) return res.status(400).json({ error: 'Periksa waktu mulai dan waktu akhir tayang WIB.' });
  if (!prepared || !settings || (settings.applicationEmail && !normalizeEmail(settings.applicationEmail))) {
    return res.status(400).json({ error: 'Periksa lokasi kerja, persyaratan kandidat, dan pilihan melamar.' });
  }
  const actor = res.locals.websiteUser;
  const allowAnyTagRegion = actor.role === 'super_admin';
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 815931))', [actor.id + ':' + requestKey]);
    const { rows: [previous] } = await client.query(
      'SELECT job_id FROM staff_job_postings WHERE posted_by = $1 AND request_key = $2', [actor.id, requestKey]
    );
    let jobId = previous?.job_id;
    if (!jobId) {
      if (category !== undefined) {
        const { rowCount } = await client.query('SELECT id FROM subcategories WHERE id = $1 AND category = $2', [subcategoryId, category]);
        if (!rowCount) throw new PostingError(400, 'Subkategori tidak cocok dengan kategori lowongan.');
      }
      const userId = await employerForPosting(client, recipient);
      const companyId = await companyForPosting(client, userId, {
        name: company.trim(), profile: companyProfile.text, employerType, industry: industry.trim(),
        website: contact.website, whatsapp: contact.whatsapp
      });
      const posting = await insertJob(client, {
        companyId, title, prepared, employmentType, arrangement, salary, description, requirements, opening, companyProfile,
        userId, subcategoryId, settings, schedule, allowAnyTagRegion
      });
      if (!posting.allowed) throw new PostingError(403, 'Izin perusahaan belum aktif.');
      const error = postingError(posting, { allowAnyTagRegion });
      if (error) throw new PostingError(400, error);
      jobId = posting.job.id;
      await client.query(
        `INSERT INTO staff_job_postings (job_id, posted_by, employer_id, request_key, company_profile, opening,
            requirements_text, application_instructions)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [jobId, actor.id, userId, requestKey, companyProfile.text, opening.text, requirements.text, applicationInstructions.trim()]
      );
    }
    const job = await readPosting(client, actor, jobId);
    await client.query('COMMIT');
    res.status(previous ? 200 : 201).json({ job: displayPosting(job), mailEnabled: Boolean(await mailConfig(client)), logoEnabled: storageEnabled('media') });
  } catch (error) {
    await client.query('ROLLBACK');
    if (error instanceof PostingError) return res.status(error.status).json({ error: error.message });
    throw error;
  } finally {
    client.release();
  }
});

staffPosting.put('/:id/logo', companyLogoBody, async (req, res) => {
  const id = positiveId(req.params.id);
  const actor = res.locals.websiteUser;
  const job = id && await readPosting(pool, actor, id);
  if (!job) return res.status(404).json({ error: 'Iklan tidak ditemukan.' });
  await uploadCompanyLogo(req, res, {
    companyId: job.companyId,
    permission: `EXISTS (
      SELECT FROM staff_job_postings JOIN jobs ON jobs.id = staff_job_postings.job_id
      JOIN users AS actor ON actor.id = $4 AND actor.active
      WHERE staff_job_postings.job_id = $3 AND jobs.company_id = companies.id
        AND (actor.role = 'super_admin' OR (actor.role = 'support' AND staff_job_postings.posted_by = actor.id AND EXISTS (
          SELECT FROM support_access WHERE user_id = actor.id AND 'post_employer_jobs' = ANY(permissions)
        )))
    )`,
    values: [id, actor.id]
  });
});

staffPosting.post('/:id/email', async (req, res) => {
  const id = positiveId(req.params.id);
  const to = normalizeEmail(req.body?.to);
  if (!id || !to) return res.status(400).json({ error: 'Periksa iklan dan alamat email penerima.' });
  const config = await mailConfig();
  if (!config) return res.status(503).json({ error: 'SMTP belum dikonfigurasi. Iklan tetap tersimpan.' });

  const actor = res.locals.websiteUser;
  const client = await pool.connect();
  let transaction = false;
  try {
    const original = await readPosting(client, actor, id);
    if (!original) return res.status(404).json({ error: 'Iklan tidak ditemukan.' });
    const { rows: [{ locked }] } = await client.query(
      'SELECT pg_try_advisory_lock(815932, $1::integer) AS locked', [original.employerId]
    );
    if (!locked) return res.status(409).json({ error: 'Email untuk perusahaan ini sedang diproses.' });

    const job = await readPosting(client, actor, id);
    if (!job) return res.status(404).json({ error: 'Iklan tidak ditemukan.' });
    if (!job.isPublic) return res.status(409).json({ error: 'Aktifkan iklan sebelum mengirim tautannya.' });
    const test = to !== job.email;
    const lastSent = test ? job.testSentAt : job.notifiedAt;
    if (lastSent && Date.now() - new Date(lastSent).valueOf() < 30000) {
      return res.set('Retry-After', '30').status(429).json({ error: 'Tunggu 30 detik sebelum mengirim ulang email.' });
    }

    await client.query('BEGIN');
    transaction = true;
    let password = test && job.needsSetup ? 'CONTOH-KATA-SANDI' : null;
    if (!test && job.needsSetup) {
      const { rowCount: active } = await client.query(
        `SELECT id FROM users WHERE id = $1 AND email = $2 AND role = 'employer'
         AND active AND NOT activation_pending AND archived_at IS NULL FOR UPDATE`, [job.employerId, to]
      );
      if (!active) return res.status(409).json({ error: 'Periksa email dan status akun sebelum mengirim detail login.' });
      const { rowCount: needsPassword } = await client.query(
        'DELETE FROM employer_setups WHERE user_id = $1', [job.employerId]
      );
      if (needsPassword) {
        password = randomBytes(18).toString('base64url');
        await client.query('UPDATE users SET password_hash = $2 WHERE id = $1', [job.employerId, await hashPassword(password)]);
      }
    }
    try {
      await sendPostingEmail(config, { job, to, test, password });
    } catch (error) {
      console.error('Pengiriman email lowongan gagal.', error.code ?? error.name);
      return res.status(502).json({ error: 'Email belum berhasil dikirim. Iklan tetap tersimpan dan bisa dicoba lagi.' });
    }
    await client.query(
      test ? 'UPDATE staff_job_postings SET test_sent_at = now() WHERE job_id = $1' :
        'UPDATE staff_job_postings SET notified_at = now() WHERE job_id = $1', [id]
    );
    const updated = await readPosting(client, actor, id);
    await client.query('COMMIT');
    transaction = false;
    res.json({ job: displayPosting(updated), message: test ? 'Email tes sudah dikirim.' : 'Email sudah dikirim ke perusahaan.' });
  } finally {
    try {
      if (transaction) await client.query('ROLLBACK');
    } finally {
      // Closing the connection releases the advisory lock.
      client.release(true);
    }
  }
});
