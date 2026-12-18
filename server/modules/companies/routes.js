import { Router } from 'express';
import { pool } from '../../database/pool.js';
import { companyPermissions, positiveId, validPermissions } from '../access/policy.js';
import { employerCompanies } from './queries.js';
import { listLocations, saveLocation } from './locations.js';
import { companyProfileRegion, companyValues } from './profile.js';
import { companyLogoBody, companyLogoUrl, uploadCompanyLogo } from '../storage/company-logo.js';

export const companies = Router();

companies.get('/', async (_req, res) => {
  res.json({ companies: await employerCompanies(res.locals.employerId) });
});

companies.post('/', async (req, res) => {
  const { error, values, address, email, whatsapp, openingTemplate, employerType = 'company' } = companyValues(req.body ?? {}, true);
  if (error) return res.status(400).json({ error });
  const region = await companyProfileRegion(req.body?.profileRegion);
  if (region.error) return res.status(400).json({ error: region.error });

  const { rows: [company] } = await pool.query(
    `WITH created AS (
       INSERT INTO companies (created_by, name, industry, location, website, description, employer_type,
         address, email, opening_template, profile_region, whatsapp)
       VALUES ($1, $2, $3, COALESCE($12, $4), $5, $6, $7, COALESCE($8, ''), COALESCE($9, ''), COALESCE($10, ''), $11, COALESCE($13, ''))
       RETURNING id, name, industry, location, website, description, address, email, whatsapp, opening_template AS "openingTemplate",
         employer_type AS "employerType", profile_region AS "profileRegion", ${companyLogoUrl} AS "logoUrl"
     ), membership AS (
       INSERT INTO company_memberships (company_id, user_id, role)
       SELECT id, $1, 'owner' FROM created RETURNING role, status, permissions
     )
     SELECT created.*, membership.* FROM created CROSS JOIN membership`,
    [res.locals.employerId, ...values, employerType, address, email, openingTemplate, region.profileRegion ?? null, region.location ?? null, whatsapp]
  );
  res.status(201).json({
    company,
    members: [{ id: res.locals.employerId, email: res.locals.employerEmail, role: 'owner', status: company.status, permissions: company.permissions }]
  });
});

companies.use('/:companyId', async (req, res, next) => {
  const companyId = positiveId(req.params.companyId);
  if (!companyId) {
    return res.status(404).json({ error: 'Perusahaan tidak ditemukan.' });
  }
  const { rows: [company] } = await pool.query(
    `SELECT companies.id, companies.name, industry, location, website, description, companies.address, companies.email, companies.whatsapp,
       companies.employer_type AS "employerType", companies.opening_template AS "openingTemplate",
       companies.profile_region AS "profileRegion", ${companyLogoUrl} AS "logoUrl",
       company_memberships.role, company_memberships.status, company_memberships.permissions
     FROM companies JOIN company_memberships ON company_memberships.company_id = companies.id
     WHERE companies.id = $1 AND company_memberships.user_id = $2`,
    [companyId, res.locals.employerId]
  );
  if (!company) return res.status(404).json({ error: 'Perusahaan tidak ditemukan.' });
  if (company.status !== 'active') return res.status(403).json({ error: 'Keanggotaan perusahaan belum aktif.' });
  res.locals.company = company;
  next();
});

function requireOwner(_req, res, next) {
  if (res.locals.company.role !== 'owner') {
    return res.status(403).json({ error: 'Hanya pemilik perusahaan yang bisa melakukan perubahan ini.' });
  }
  next();
}

function requireEditor(_req, res, next) {
  const { role, permissions } = res.locals.company;
  if (role !== 'owner' && !permissions.includes('edit_company')) {
    return res.status(403).json({ error: 'Kamu belum memiliki izin untuk mengedit profil perusahaan.' });
  }
  next();
}

companies.get('/:companyId/locations', listLocations);
companies.post('/:companyId/locations', requireEditor, saveLocation);
companies.put('/:companyId/locations/:locationId', requireEditor, saveLocation);

companies.put('/:companyId/logo', requireEditor, companyLogoBody, async (req, res) => {
  await uploadCompanyLogo(req, res, {
    companyId: res.locals.company.id,
    permission: `EXISTS (
      SELECT FROM company_memberships JOIN users ON users.id = company_memberships.user_id AND users.active
      WHERE company_id = companies.id AND user_id = $3 AND status = 'active'
        AND (company_memberships.role = 'owner' OR 'edit_company' = ANY(permissions))
      FOR SHARE OF company_memberships, users
    )`,
    values: [res.locals.employerId]
  });
});

companies.get('/:companyId', async (_req, res) => {
  const company = res.locals.company;
  let members = [];
  if (company.role === 'owner') {
    const result = await pool.query(
      `SELECT users.id, users.email, company_memberships.role, company_memberships.status, company_memberships.permissions
       FROM company_memberships JOIN users ON users.id = company_memberships.user_id
       WHERE company_memberships.company_id = $1 ORDER BY company_memberships.role DESC, users.email`,
      [company.id]
    );
    members = result.rows;
  }
  res.json({ company, members });
});

companies.put('/:companyId', requireEditor, async (req, res) => {
  const { error, values, address, email, whatsapp, openingTemplate, employerType } = companyValues(req.body ?? {}, true);
  if (error) return res.status(400).json({ error });
  const region = await companyProfileRegion(req.body?.profileRegion);
  if (region.error) return res.status(400).json({ error: region.error });

  const { rows: [company] } = await pool.query(
    `WITH allowed AS (
       SELECT company_id, role, status, permissions FROM company_memberships
       WHERE company_id = $1 AND user_id = $7 AND status = 'active'
         AND (role = 'owner' OR 'edit_company' = ANY(permissions))
       FOR SHARE
     )
     UPDATE companies SET name = $2, industry = $3, location = COALESCE($13, $4), website = $5, description = $6,
       employer_type = COALESCE($8, companies.employer_type),
       address = COALESCE($9, companies.address), email = COALESCE($10, companies.email),
       opening_template = COALESCE($11, companies.opening_template), profile_region = COALESCE($12, companies.profile_region),
       whatsapp = COALESCE($14, companies.whatsapp)
     FROM allowed WHERE companies.id = allowed.company_id
     RETURNING companies.id, name, industry, location, website, description, companies.address, companies.email, companies.whatsapp,
       companies.employer_type AS "employerType",
       companies.opening_template AS "openingTemplate", companies.profile_region AS "profileRegion",
       ${companyLogoUrl} AS "logoUrl", allowed.role, allowed.status, allowed.permissions`,
    [res.locals.company.id, ...values, res.locals.employerId, employerType ?? null, address, email, openingTemplate,
      region.profileRegion ?? null, region.location ?? null, whatsapp]
  );
  if (!company) return res.status(403).json({ error: 'Izin mengedit profil perusahaan belum aktif.' });
  res.json({ company });
});

companies.post('/:companyId/members', requireOwner, async (req, res) => {
  const { email } = req.body ?? {};
  if (typeof email !== 'string' || email.length > 254 || email.includes('\0') ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return res.status(400).json({ error: 'Isi email akun pemberi kerja yang valid.' });
  }

  const { rows: [member] } = await pool.query(
    `WITH account AS (SELECT id, email FROM users WHERE email = $2 AND role = 'employer'),
          added AS (
            INSERT INTO company_memberships (company_id, user_id, role, status, permissions)
            SELECT $1, id, 'member', 'pending', '{}' FROM account
            ON CONFLICT DO NOTHING RETURNING user_id, role, status, permissions
          )
     SELECT account.id, account.email, added.role, added.status, added.permissions
     FROM account LEFT JOIN added ON added.user_id = account.id`,
    [res.locals.company.id, email.trim().toLowerCase()]
  );
  if (!member) return res.status(404).json({ error: 'Akun pemberi kerja dengan email ini tidak ditemukan.' });
  if (!member.role) return res.status(409).json({ error: 'Akun ini sudah menjadi bagian dari perusahaan.' });
  res.status(201).json({ member });
});

companies.put('/:companyId/members/:memberId/permissions', requireOwner, async (req, res) => {
  const memberId = positiveId(req.params.memberId);
  const { permissions } = req.body ?? {};
  if (!memberId || !validPermissions(permissions, companyPermissions)) {
    return res.status(400).json({ error: 'Periksa anggota dan daftar izinnya.' });
  }
  const { rows: [updated] } = await pool.query(
    `UPDATE company_memberships SET permissions = $3
     WHERE company_id = $1 AND user_id = $2 AND role = 'member' RETURNING permissions`,
    [res.locals.company.id, memberId, permissions]
  );
  if (!updated) return res.status(404).json({ error: 'Anggota tim tidak ditemukan.' });
  res.json(updated);
});

companies.delete('/:companyId/members/:memberId', requireOwner, async (req, res) => {
  const memberId = positiveId(req.params.memberId);
  if (!memberId) {
    return res.status(404).json({ error: 'Anggota tim tidak ditemukan.' });
  }
  const { rowCount } = await pool.query(
    "DELETE FROM company_memberships WHERE company_id = $1 AND user_id = $2 AND role = 'member'",
    [res.locals.company.id, memberId]
  );
  if (!rowCount) return res.status(404).json({ error: 'Anggota tim tidak ditemukan.' });
  res.status(204).end();
});
