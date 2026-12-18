import { Router } from 'express';
import { pool } from '../../database/pool.js';
import { positiveId } from '../access/policy.js';
import { requireSuperAdmin } from '../auth/routes.js';
import { companyProfileRegion, companyValues } from '../companies/profile.js';
import { listLocations, saveLocation } from '../companies/locations.js';
import { companyLogoUrl } from '../storage/company-logo.js';
import { profileCatalog, readProfile, saveProfile } from '../job-seekers/routes.js';
import { workHistory } from '../job-seekers/work-history.js';

export const adminPeople = Router();
adminPeople.use(requireSuperAdmin);

function listPeople(role) {
  return async (req, res) => {
    const { q = '', before = '' } = req.query;
    const cursor = before === '' ? null : positiveId(before);
    if (typeof q !== 'string' || q.length > 120 || q.includes('\0') || (before && !cursor)) {
      return res.status(400).json({ error: 'Filter akun tidak valid.' });
    }
    const { rows } = await pool.query(
      `SELECT users.id, email, active, activation_pending AS "activationPending", profile.full_name AS "fullName",
         businesses.names AS "companyNames", users.registered_at AS "registeredAt", users.activated_at AS "activatedAt"
       FROM users LEFT JOIN job_seeker_profiles AS profile ON profile.user_id = users.id AND $1 = 'job_seeker'
       LEFT JOIN LATERAL (
         SELECT string_agg(companies.name, ', ' ORDER BY companies.name) AS names
         FROM company_memberships JOIN companies ON companies.id = company_id WHERE user_id = users.id
       ) AS businesses ON $1 = 'employer'
       WHERE users.archived_at IS NULL AND users.role = $1 AND ($3::integer IS NULL OR (COALESCE(users.registered_at, '-infinity'), users.id) <
         (COALESCE((SELECT registered_at FROM users WHERE id = $3), '-infinity'), $3))
         AND strpos(lower(concat_ws(' ', email, profile.full_name, businesses.names)), lower($2)) > 0
       ORDER BY users.registered_at DESC NULLS LAST, users.id DESC LIMIT 26`, [role, q.trim(), cursor]
    );
    res.json({ users: rows.slice(0, 25), next: rows.length > 25 ? rows[24].id : null });
  };
}

adminPeople.get('/employers', listPeople('employer'));
adminPeople.get('/seekers', listPeople('job_seeker'));
adminPeople.get('/skills', profileCatalog);

function loadAccount(role) {
  return async (req, res, next) => {
    const id = positiveId(req.params.userId);
    const { rows: [account] } = await pool.query(
      'SELECT id, email, active, activation_pending AS "activationPending", registered_at AS "registeredAt", activated_at AS "activatedAt" FROM users WHERE id = $1 AND role = $2 AND archived_at IS NULL', [id, role]
    );
    if (!account) return res.status(404).json({ error: 'Akun tidak ditemukan.' });
    res.locals.account = account;
    res.locals.userId = account.id;
    res.locals.adminProfile = true;
    if (role === 'job_seeker' && req.method === 'GET') {
      console.info(JSON.stringify({ event: 'admin.candidate.read', actorId: res.locals.adminId, candidateId: id }));
    }
    next();
  };
}

adminPeople.use('/seekers/:userId', loadAccount('job_seeker'));
adminPeople.get('/seekers/:userId/profile', readProfile);
adminPeople.put('/seekers/:userId/profile', saveProfile);
adminPeople.use('/seekers/:userId/profile/work-history', workHistory);

adminPeople.get('/employers/:userId', loadAccount('employer'), async (_req, res) => {
  const { rows: companies } = await pool.query(
    `SELECT companies.id, name, industry, employer_type AS "employerType", membership.role, membership.status
     FROM company_memberships AS membership JOIN companies ON companies.id = membership.company_id
     WHERE membership.user_id = $1 ORDER BY name, companies.id`, [res.locals.userId]
  );
  res.json({ account: res.locals.account, companies });
});

adminPeople.use('/companies/:companyId', async (req, res, next) => {
  const id = positiveId(req.params.companyId);
  const { rows: [company] } = await pool.query(
    `SELECT id, name, industry, location, website, description, address, email, whatsapp, opening_template AS "openingTemplate",
       employer_type AS "employerType", profile_region AS "profileRegion", ${companyLogoUrl} AS "logoUrl"
     FROM companies WHERE id = $1`, [id]
  );
  if (!company) return res.status(404).json({ error: 'Profil pemberi kerja tidak ditemukan.' });
  res.locals.company = company;
  next();
});

adminPeople.get('/companies/:companyId', async (_req, res) => {
  const company = res.locals.company;
  const { rows: members } = await pool.query(
    `SELECT users.id, users.email, users.active, membership.role, membership.status
     FROM company_memberships AS membership JOIN users ON users.id = membership.user_id
     WHERE membership.company_id = $1 ORDER BY membership.role DESC, users.email`, [company.id]
  );
  res.json({ company, members });
});

adminPeople.put('/companies/:companyId/owners/:userId', async (req, res) => {
  const userId = positiveId(req.params.userId);
  if (!userId) return res.status(400).json({ error: 'Anggota tim tidak valid.' });
  const { rows: [member] } = await pool.query(
    `WITH company AS (SELECT id FROM companies WHERE id=$1 FOR UPDATE)
     UPDATE company_memberships AS membership SET role='owner'
     FROM company, users
     WHERE membership.company_id=company.id AND membership.user_id=$2 AND membership.user_id=users.id
       AND membership.status='active' AND users.active AND users.archived_at IS NULL AND users.role='employer'
     RETURNING membership.user_id AS id, membership.role`, [res.locals.company.id, userId]
  );
  if (!member) return res.status(409).json({ error: 'Pilih pemberi kerja dengan akun dan keanggotaan aktif.' });
  res.json({ member });
});

adminPeople.put('/companies/:companyId', async (req, res) => {
  const { error, values, address, email, whatsapp, openingTemplate, employerType } = companyValues(req.body ?? {}, true, 3000);
  if (error) return res.status(400).json({ error });
  const region = await companyProfileRegion(req.body?.profileRegion);
  if (region.error) return res.status(400).json({ error: region.error });
  const { rows: [company] } = await pool.query(
    `UPDATE companies SET name = $2, industry = $3, location = COALESCE($12, $4), website = $5, description = $6,
       employer_type = COALESCE($7, employer_type), address = COALESCE($8, address), email = COALESCE($9, email),
       opening_template = COALESCE($10, opening_template), profile_region = COALESCE($11, profile_region),
       whatsapp = COALESCE($13, whatsapp)
     WHERE id = $1
     RETURNING id, name, industry, location, website, description, address, email, whatsapp, opening_template AS "openingTemplate",
       employer_type AS "employerType", profile_region AS "profileRegion", ${companyLogoUrl} AS "logoUrl"`,
    [res.locals.company.id, ...values, employerType ?? null, address, email, openingTemplate,
      region.profileRegion ?? null, region.location ?? null, whatsapp]
  );
  if (!company) return res.status(404).json({ error: 'Profil pemberi kerja tidak ditemukan.' });
  res.json({ company });
});

adminPeople.get('/companies/:companyId/locations', listLocations);
adminPeople.post('/companies/:companyId/locations', saveLocation);
adminPeople.put('/companies/:companyId/locations/:locationId', saveLocation);
