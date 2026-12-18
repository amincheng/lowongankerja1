import { pool } from '../../database/pool.js';

const canPublish = "company_memberships.status = 'active' AND (company_memberships.role = 'owner' OR 'publish_jobs' = ANY(company_memberships.permissions))";

export async function employerCompanies(userId) {
  const { rows } = await pool.query(
    `SELECT companies.id, companies.name, industry, location, website, description,
       CASE WHEN ${canPublish} THEN companies.email END AS email,
       CASE WHEN ${canPublish} THEN companies.whatsapp END AS whatsapp,
       companies.employer_type AS "employerType", companies.opening_template AS "openingTemplate", companies.profile_region AS "profileRegion",
       company_memberships.role, company_memberships.status, company_memberships.permissions,
       (SELECT count(*)::integer FROM company_locations WHERE company_id = companies.id AND active) AS "locationCount"
     FROM company_memberships JOIN companies ON companies.id = company_memberships.company_id
     WHERE company_memberships.user_id = $1 ORDER BY companies.name, companies.id`,
    [userId]
  );
  return rows;
}
