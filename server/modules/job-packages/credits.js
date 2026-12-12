import { pool } from '../../database/pool.js';

export const publicListing = "jobs.deleted_at IS NULL AND jobs.publication_status = 'active' AND jobs.listing_starts_at <= now() AND (jobs.listing_expires_at IS NULL OR jobs.listing_expires_at > now())";
export const validRequestKey = value => value === null ||
  (typeof value === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value));

export function readChoice(value) {
  if (value === 'default') return { id: null };
  const input = typeof value === 'string' && /^credit:([1-9]\d{0,9})$/.exec(value);
  const id = input ? Number(input[1]) : 0;
  return id && id <= 2147483647 ? { id } : null;
}

export async function canPublishForCompany(db, companyId, userId, lock = false) {
  const { rowCount } = await db.query(
    `SELECT companies.id FROM company_memberships JOIN companies ON companies.id = company_id
     WHERE company_id = $1 AND user_id = $2 AND status = 'active'
       AND (role = 'owner' OR 'publish_jobs' = ANY(permissions))
     ${lock ? 'FOR SHARE OF company_memberships, companies' : ''}`,
    [companyId, userId]
  );
  return rowCount > 0;
}

export async function withCompanyCreditLock(companyId, run) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(138215, $1)', [companyId]);
    const result = await run(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export function withCompanyCredits(companyId, userId, run) {
  return withCompanyCreditLock(companyId, async client => {
    if (!await canPublishForCompany(client, companyId, userId, true)) return { allowed: false };
    return { allowed: true, ...await run(client) };
  });
}

const availableCredit = `credits.revoked_at IS NULL AND (credits.valid_until IS NULL OR credits.valid_until > now())
  AND (credits.quantity IS NULL OR credits.used < credits.quantity)`;
const defaultBalance = `CASE WHEN packages.default_company_quota IS NULL THEN NULL ELSE
  GREATEST(0, packages.default_company_quota - (SELECT count(*) FROM job_package_usage
    WHERE company_id = $1 AND credit_id IS NULL))::integer END`;
const defaultOption = `SELECT 'default' AS key, code, name, kind, listing_days AS "listingDays",
  premium_days AS "premiumDays", ${defaultBalance} AS remaining, NULL::timestamptz AS "validUntil",
  'default' AS source
  FROM job_packages AS packages WHERE code = 'free' AND active`;

export async function listCreditOptions(companyId) {
  const { rows } = await pool.query(
    `SELECT * FROM (
       ${defaultOption}
       UNION ALL
       SELECT 'credit:' || credits.id, credits.package_code, credits.package_name, packages.kind,
         credits.listing_days, credits.premium_days, credits.quantity - credits.used, credits.valid_until, credits.source
       FROM company_job_credits AS credits JOIN job_packages AS packages ON packages.code = credits.package_code
       WHERE credits.company_id = $1 AND ${availableCredit}
     ) AS options WHERE remaining IS DISTINCT FROM 0
     ORDER BY (key = 'default') DESC, "validUntil" NULLS LAST, key`, [companyId]
  );
  return rows;
}

export async function readAvailableCredit(client, companyId, choice) {
  if (choice.id === null) {
    const { rows: [option] } = await client.query(defaultOption + ' FOR SHARE OF packages', [companyId]);
    return option && option.remaining !== 0 ? { ...option, creditId: null } : null;
  }
  const { rows: [credit] } = await client.query(
    `SELECT credits.id AS "creditId", credits.package_code AS code, credits.package_name AS name, packages.kind,
       credits.listing_days AS "listingDays", credits.premium_days AS "premiumDays"
     FROM company_job_credits AS credits JOIN job_packages AS packages ON packages.code = credits.package_code
     WHERE credits.company_id = $1 AND credits.id = $2 AND ${availableCredit} FOR UPDATE OF credits`,
    [companyId, choice.id]
  );
  return credit ?? null;
}

export async function findUsage(client, companyId, requestKey) {
  if (!requestKey) return null;
  const { rows: [prior] } = await client.query(
    `SELECT usage.operation, jobs.id, jobs.slug, jobs.title, jobs.listing_expires_at AS "listingExpiresAt",
       jobs.listing_starts_at AS "listingStartsAt", jobs.listing_starts_at > now() AS scheduled,
       jobs.premium_until AS "premiumUntil"
     FROM job_package_usage AS usage JOIN jobs ON jobs.id = usage.job_id
     WHERE usage.company_id = $1 AND usage.request_key = $2`,
    [companyId, requestKey]
  );
  return prior ?? null;
}

export async function recordUsage(client, companyId, jobId, userId, credit, operation, requestKey) {
  if (credit.creditId !== null) {
    await client.query('UPDATE company_job_credits SET used = used + 1 WHERE id = $1', [credit.creditId]);
  }
  await client.query(
    `INSERT INTO job_package_usage (company_id, job_id, package_code, package_name, credit_id, operation, request_key, used_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [companyId, jobId, credit.code, credit.name, credit.creditId, operation, requestKey, userId]
  );
}

export async function readCreditHistory(companyId, before) {
  const { rows } = await pool.query(
    `SELECT usage.id, usage.package_name AS "packageName", usage.operation, usage.used_at AS "usedAt",
       jobs.title, COALESCE(credits.source, 'default') AS source
     FROM job_package_usage AS usage JOIN jobs ON jobs.id = usage.job_id
     LEFT JOIN company_job_credits AS credits ON credits.id = usage.credit_id
     WHERE usage.company_id = $1 AND ($2::integer IS NULL OR usage.id < $2)
     ORDER BY usage.id DESC LIMIT 26`, [companyId, before]
  );
  return { usage: rows.slice(0, 25), next: rows.length > 25 ? rows[24].id : null };
}
