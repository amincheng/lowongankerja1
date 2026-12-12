import { Router } from 'express';
import { pool } from '../../database/pool.js';
import { positiveId } from '../access/policy.js';
import { requireSuperAdmin } from '../auth/routes.js';
import { removeCompanyLogo } from '../storage/company-logo.js';

export const adminRecords = Router();
adminRecords.use(requireSuperAdmin);

function listing(query, field) {
  return async (req, res) => {
    const { before = '', q = '' } = req.query;
    const cursor = before === '' ? null : positiveId(before);
    if (typeof q !== 'string' || q.length > 120 || q.includes('\0') || (before !== '' && !cursor)) {
      return res.status(400).json({ error: 'Filter daftar tidak valid.' });
    }
    const { rows } = await pool.query(query, [q.trim(), cursor]);
    res.json({ [field]: rows.slice(0, 25), next: rows.length > 25 ? rows[24].id : null });
  };
}

adminRecords.get('/applications', listing(
  `SELECT applications.id, applications.name, applications.email, applications.message,
     applications.created_at AS "createdAt", jobs.title, jobs.deleted_at IS NOT NULL AS "jobDeleted",
     COALESCE(NULLIF(companies.name, ''), jobs.company) AS company
   FROM applications JOIN jobs ON jobs.id = applications.job_id LEFT JOIN companies ON companies.id = jobs.company_id
   WHERE strpos(lower(concat_ws(' ', applications.name, applications.email, jobs.title, companies.name, jobs.company)), lower($1)) > 0
     AND ($2::integer IS NULL OR applications.id < $2)
   ORDER BY applications.id DESC LIMIT 26`, 'applications'
));

adminRecords.get('/companies', listing(
  `SELECT companies.id, name, industry, location,
     (SELECT count(*)::integer FROM company_memberships JOIN users ON users.id = user_id AND users.active
       WHERE company_id = companies.id AND status = 'active') AS members
   FROM companies WHERE strpos(lower(concat_ws(' ', name, industry, location)), lower($1)) > 0
     AND ($2::integer IS NULL OR companies.id < $2)
   ORDER BY companies.id DESC LIMIT 26`, 'companies'
));

adminRecords.delete('/companies/:id', async (req, res) => {
  const id = positiveId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Perusahaan tidak valid.' });
  const client = await pool.connect();
  let company;
  try {
    await client.query('BEGIN');
    const { rows: [found] } = await client.query('SELECT logo_version FROM companies WHERE id = $1 FOR UPDATE', [id]);
    if (!found) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Perusahaan tidak ditemukan.' });
    }
    const { rowCount } = await client.query(
      `DELETE FROM companies WHERE id = $1 AND NOT EXISTS (SELECT 1 FROM jobs WHERE company_id = $1)
        AND NOT EXISTS (SELECT 1 FROM company_job_credits WHERE company_id = $1)
        AND NOT EXISTS (SELECT 1 FROM recruitment_conversations WHERE company_id = $1)`, [id]
    );
    if (!rowCount) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Perusahaan masih memiliki riwayat lowongan, kuota, atau percakapan.' });
    }
    company = found;
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23503') return res.status(409).json({ error: 'Profil perusahaan masih dipakai oleh data lain.' });
    throw error;
  } finally {
    client.release();
  }
  if (company.logo_version) await removeCompanyLogo(id, company.logo_version);
  res.json({ id });
});
