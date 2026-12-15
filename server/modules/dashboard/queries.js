import { pool } from '../../database/pool.js';
import { employerCompanies } from '../companies/queries.js';

async function row(sql, parameters) {
  const { rows: [result] } = await pool.query(sql, parameters);
  return result;
}

function recentCompanies() {
  return pool.query(`SELECT companies.id, name, industry, location,
    (SELECT count(*)::integer FROM company_memberships WHERE company_id = companies.id AND status = 'active') AS members
    FROM companies ORDER BY companies.id DESC LIMIT 20`);
}

export async function adminOverview() {
  const [totals, { rows: accounts }, { rows: companies }] = await Promise.all([
    row(`SELECT
      (SELECT count(*)::integer FROM users WHERE archived_at IS NULL) AS users,
      (SELECT count(*)::integer FROM jobs WHERE deleted_at IS NULL) AS jobs,
      (SELECT count(*)::integer FROM applications) AS applications,
      (SELECT count(*)::integer FROM companies) AS companies,
      (SELECT count(*)::integer FROM categories) AS categories,
      (SELECT count(*)::integer FROM subcategories) AS subcategories,
      (SELECT count(*)::integer FROM skills) AS skills,
      (SELECT count(*)::integer FROM location_tags) AS "locationTags"`),
    pool.query('SELECT role, count(*)::integer AS count FROM users WHERE archived_at IS NULL GROUP BY role ORDER BY role'),
    recentCompanies()
  ]);
  return { totals, accounts, companies };
}

async function supportOperations() {
  const [totals, { rows: recentJobs }] = await Promise.all([
    row(`SELECT (SELECT count(*)::integer FROM jobs WHERE deleted_at IS NULL) AS jobs,
      (SELECT count(*)::integer FROM applications WHERE created_at >= now() - interval '7 days') AS "recentApplications"`),
    pool.query(
      `SELECT jobs.id, title, COALESCE(NULLIF(companies.name, ''), jobs.company) AS company, category, posted_at AS "postedAt"
       FROM jobs LEFT JOIN companies ON companies.id = jobs.company_id WHERE jobs.deleted_at IS NULL
       ORDER BY posted_at DESC, jobs.id DESC LIMIT 10`
    )
  ]);
  return { totals, recentJobs };
}

export async function supportOverview(userId) {
  const access = await row('SELECT permissions FROM support_access WHERE user_id = $1', [userId]);
  const permissions = access?.permissions ?? [];
  const [operations, companies, memberships] = await Promise.all([
    permissions.includes('view_operations') ? supportOperations() : null,
    permissions.includes('view_companies') ? recentCompanies().then(result => result.rows) : null,
    permissions.includes('view_memberships') ? pool.query(
      'SELECT status, count(*)::integer AS count FROM company_memberships GROUP BY status'
    ).then(result => result.rows) : null
  ]);
  return { operations, companies, memberships, permissions };
}

export async function employerOverview(userId) {
  const [companies, totals, { rows: jobs }] = await Promise.all([
    employerCompanies(userId),
    row(`WITH owned_jobs AS (
      SELECT jobs.id, (company_memberships.role = 'owner' OR 'view_applications' = ANY(company_memberships.permissions)) AS may_view
      FROM jobs JOIN company_memberships ON company_memberships.company_id = jobs.company_id
      WHERE company_memberships.user_id = $1 AND company_memberships.status = 'active'
    )
    SELECT (SELECT count(*)::integer FROM owned_jobs JOIN jobs USING (id) WHERE jobs.deleted_at IS NULL) AS jobs,
      (SELECT count(*)::integer FROM applications JOIN owned_jobs ON owned_jobs.id = applications.job_id WHERE owned_jobs.may_view) AS applications`,
    [userId]),
    pool.query(
      `SELECT jobs.id, title, COALESCE(NULLIF(companies.name, ''), jobs.company) AS company, category, posted_at AS "postedAt",
         CASE WHEN company_memberships.role = 'owner' OR 'view_applications' = ANY(company_memberships.permissions)
           THEN (SELECT count(*)::integer FROM applications WHERE job_id = jobs.id) END AS applications
       FROM jobs JOIN companies ON companies.id = jobs.company_id
       JOIN company_memberships ON company_memberships.company_id = companies.id
       WHERE company_memberships.user_id = $1 AND company_memberships.status = 'active' AND jobs.deleted_at IS NULL
       ORDER BY posted_at DESC, jobs.id DESC LIMIT 25`,
      [userId]
    )
  ]);
  if (!companies.some(company => company.status === 'active' &&
    (company.role === 'owner' || company.permissions.includes('view_applications')))) {
    totals.applications = null;
  }
  return { companies, totals, jobs };
}

export async function seekerOverview(userId) {
  return row(
    `SELECT
      (SELECT full_name FROM job_seeker_profiles WHERE user_id = $1) AS "fullName",
      (SELECT count(*)::integer FROM job_seeker_skills WHERE user_id = $1) AS skills`,
    [userId]
  );
}
