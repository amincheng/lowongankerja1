import { Router } from 'express';
import { pool } from '../../database/pool.js';
import { positiveId } from '../access/policy.js';
import { requireSuperAdmin } from '../auth/routes.js';
import { validDate } from '../recruitment/rules.js';
import { activatePremium, premiumRequestsAdmin, requestPremium, resolvePremiumRequest } from './premium-requests.js';
import { canPublishForCompany, findUsage, listCreditOptions, readAvailableCredit, readChoice, readCreditHistory,
  recordUsage, validRequestKey, withCompanyCredits } from './credits.js';

export const packageAdmin = Router();
export const employerPackages = Router();

const packageCode = value => typeof value === 'string' && value.length <= 40 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value);
const wholeNumber = (value, low, high) => Number.isInteger(value) && value >= low && value <= high;
const packageColumns = `code, name, kind, active, price_rupiah AS "price", listing_days AS "listingDays",
  premium_days AS "premiumDays", default_company_quota AS "defaultQuota"`;

packageAdmin.use(requireSuperAdmin);
packageAdmin.use('/premium-requests', premiumRequestsAdmin);

packageAdmin.get('/catalog', async (_req, res) => {
  const { rows } = await pool.query('SELECT ' + packageColumns + ' FROM job_packages ORDER BY kind, name');
  res.json({ packages: rows });
});

async function writePackage(req, res) {
  const editing = req.method === 'PUT';
  const { name, kind, active, price, listingDays, premiumDays, defaultQuota } = req.body ?? {};
  const code = editing ? req.params.code : req.body?.code;
  if (!packageCode(code) ||
      typeof name !== 'string' || !name.trim() || name.length > 100 || name.includes('\0') ||
      !['free', 'paid', 'premium'].includes(kind) || (code === 'free') !== (kind === 'free') ||
      typeof active !== 'boolean' || !wholeNumber(price, 0, 2147483647) ||
      (kind === 'free' ? price !== 0 : active && price === 0) ||
      (listingDays === null ? kind !== 'free' : !wholeNumber(listingDays, 1, 365)) ||
      (kind === 'premium' ? !wholeNumber(premiumDays, 1, listingDays) : premiumDays !== null) ||
      (defaultQuota !== null && (kind !== 'free' || !wholeNumber(defaultQuota, 0, 10000)))) {
    return res.status(400).json({ error: 'Periksa kode, harga, kuota, serta durasi paket.' });
  }
  try {
    const { rows: [saved] } = await pool.query(
      (editing ? `UPDATE job_packages SET name = $2, active = $4, price_rupiah = $5, listing_days = $6,
        premium_days = $7, default_company_quota = $8 WHERE code = $1 AND kind = $3` :
        `INSERT INTO job_packages (code, name, kind, active, price_rupiah, listing_days, premium_days, default_company_quota)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`) + ' RETURNING ' + packageColumns,
      [code, name.trim(), kind, active, price, listingDays, premiumDays, defaultQuota]
    );
    if (!saved) return res.status(404).json({ error: 'Paket atau jenis paket tidak cocok.' });
    res.status(editing ? 200 : 201).json(saved);
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ error: 'Kode paket sudah dipakai.' });
    throw error;
  }
}

packageAdmin.post('/catalog', writePackage);
packageAdmin.put('/catalog/:code', writePackage);
packageAdmin.delete('/catalog/:code', async (req, res) => {
  const { code } = req.params;
  if (!packageCode(code)) return res.status(400).json({ error: 'Kode paket tidak valid.' });
  if (code === 'free') return res.status(409).json({ error: 'Paket gratis bawaan hanya bisa dinonaktifkan.' });
  try {
    const { rowCount } = await pool.query('DELETE FROM job_packages WHERE code = $1', [code]);
    if (!rowCount) return res.status(404).json({ error: 'Paket tidak ditemukan.' });
    res.json({ deleted: true });
  } catch (error) {
    if (error.code === '23503') return res.status(409).json({ error: 'Paket tercatat dalam kuota atau riwayat iklan. Nonaktifkan paket untuk berhenti menawarkannya.' });
    throw error;
  }
});

packageAdmin.get('/companies', async (req, res) => {
  const { q = '', before = '' } = req.query;
  const cursor = before === '' ? null : positiveId(before);
  if (typeof q !== 'string' || q.includes('\0') || q.length > 120 || (before !== '' && !cursor)) {
    return res.status(400).json({ error: 'Filter perusahaan tidak valid.' });
  }
  const { rows } = await pool.query(
    `SELECT id, name FROM companies WHERE strpos(lower(name), lower($1)) > 0 AND ($2::integer IS NULL OR id < $2)
     ORDER BY id DESC LIMIT 31`, [q.trim(), cursor]
  );
  res.json({ companies: rows.slice(0, 30), next: rows.length > 30 ? rows[29].id : null });
});

packageAdmin.get('/companies/:companyId', async (req, res) => {
  const companyId = positiveId(req.params.companyId);
  const { before = '', grantsBefore = '' } = req.query;
  const cursor = before === '' ? null : positiveId(before);
  const grantCursor = grantsBefore === '' ? null : positiveId(grantsBefore);
  if (!companyId || (before !== '' && !cursor) || (grantsBefore !== '' && !grantCursor)) {
    return res.status(400).json({ error: 'Perusahaan atau halaman tidak valid.' });
  }
  const { rows: [company] } = await pool.query('SELECT name FROM companies WHERE id = $1', [companyId]);
  if (!company) return res.status(404).json({ error: 'Perusahaan tidak ditemukan.' });
  const [{ rows: grants }, options, history] = await Promise.all([
    pool.query(
      `SELECT id, package_name AS "packageName", source, quantity, used, valid_until AS "validUntil",
         revoked_at AS "revokedAt", amount_rupiah AS "amount", payment_reference AS reference
       FROM company_job_credits WHERE company_id = $1 AND ($2::integer IS NULL OR id < $2) ORDER BY id DESC LIMIT 26`,
      [companyId, grantCursor]
    ),
    listCreditOptions(companyId),
    readCreditHistory(companyId, cursor)
  ]);
  res.json({ company, grants: grants.slice(0, 25), grantsNext: grants.length > 25 ? grants[24].id : null, options, ...history });
});

packageAdmin.post('/companies/:companyId/grants', async (req, res) => {
  const companyId = positiveId(req.params.companyId);
  const { code, source, quantity, amount = null, reference = null, validThrough = null } = req.body ?? {};
  if (!companyId || !packageCode(code) || !['complimentary', 'paid'].includes(source) ||
      (quantity === null ? source !== 'complimentary' : !wholeNumber(quantity, 1, 10000)) ||
      (source === 'paid' && (code === 'free' || !wholeNumber(amount, 1, 2147483647) ||
        typeof reference !== 'string' || reference.length > 120 || !reference.trim() || reference.includes('\0'))) ||
      (source === 'complimentary' && (amount !== null || reference !== null)) ||
      (validThrough !== null && !validDate(validThrough))) {
    return res.status(400).json({ error: 'Periksa perusahaan, paket, jumlah kuota, masa berlaku, dan referensi pembayaran.' });
  }
  try {
    const { rows: [grant] } = await pool.query(
      `WITH deadline AS (SELECT (($7::date + 1)::timestamp AT TIME ZONE 'Asia/Jakarta') AS until)
       INSERT INTO company_job_credits (company_id, package_code, package_name, source, quantity,
         payment_reference, amount_rupiah, valid_until, listing_days, premium_days, granted_by)
       SELECT companies.id, packages.code, packages.name, $3, $4, $5, $6, deadline.until,
         packages.listing_days, packages.premium_days, $8
       FROM companies CROSS JOIN job_packages AS packages CROSS JOIN deadline
       WHERE companies.id = $1 AND packages.code = $2 AND (packages.active OR packages.kind = 'free')
         AND (deadline.until IS NULL OR deadline.until > now())
       RETURNING id`,
      [companyId, code, source, quantity, reference?.trim() ?? null, amount, validThrough, res.locals.adminId]
    );
    if (!grant) return res.status(400).json({ error: 'Paket atau perusahaan tidak tersedia, atau kuota sudah kedaluwarsa.' });
    res.status(201).json(grant);
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ error: 'Referensi pembayaran sudah tercatat.' });
    throw error;
  }
});

packageAdmin.put('/companies/:companyId/grants/:creditId/revoke', async (req, res) => {
  const companyId = positiveId(req.params.companyId);
  const creditId = positiveId(req.params.creditId);
  if (!companyId || !creditId) return res.status(400).json({ error: 'Kuota tidak valid.' });
  const { rowCount } = await pool.query(
    `UPDATE company_job_credits SET revoked_at = clock_timestamp()
     WHERE id = $1 AND company_id = $2 AND source = 'complimentary' AND revoked_at IS NULL`, [creditId, companyId]
  );
  if (!rowCount) return res.status(409).json({ error: 'Kuota gratis ini tidak tersedia untuk dicabut.' });
  res.json({ id: creditId, revoked: true });
});

employerPackages.get('/catalog', async (_req, res) => {
  const { rows } = await pool.query('SELECT ' + packageColumns + ' FROM job_packages WHERE active ORDER BY price_rupiah, name');
  res.json({ packages: rows });
});

employerPackages.get('/companies/:companyId', async (req, res) => {
  const companyId = positiveId(req.params.companyId);
  const { before = '' } = req.query;
  const cursor = before === '' ? null : positiveId(before);
  if (!companyId || (before !== '' && !cursor)) return res.status(400).json({ error: 'Perusahaan tidak valid.' });
  if (!await canPublishForCompany(pool, companyId, res.locals.employerId)) {
    return res.status(404).json({ error: 'Paket perusahaan tidak tersedia untuk akun ini.' });
  }
  const [options, history] = await Promise.all([listCreditOptions(companyId), readCreditHistory(companyId, cursor)]);
  res.json({ options, ...history });
});

employerPackages.post('/jobs/:jobId/premium-request', requestPremium);
employerPackages.post('/jobs/:jobId', async (req, res) => {
  const jobId = positiveId(req.params.jobId);
  const { operation, packageChoice, requestKey = null } = req.body ?? {};
  const choice = readChoice(packageChoice);
  if (!jobId || !['renew', 'premium'].includes(operation) || !choice || !validRequestKey(requestKey)) {
    return res.status(400).json({ error: 'Pilihan paket lowongan tidak valid.' });
  }
  const { rows: [target] } = await pool.query('SELECT company_id FROM jobs WHERE id = $1', [jobId]);
  if (!target?.company_id) return res.status(404).json({ error: 'Lowongan tidak ditemukan.' });
  const { company_id: companyId } = target;
  const userId = res.locals.employerId;
  const result = await withCompanyCredits(companyId, userId, async client => {
    const prior = await findUsage(client, companyId, requestKey);
    if (prior) return prior.id === jobId && prior.operation === operation ? { job: prior } : { conflict: true };
    const credit = await readAvailableCredit(client, companyId, choice);
    if (!credit || (operation === 'premium' && credit.kind !== 'premium')) return { unavailable: true };

    const job = operation === 'premium' ? await activatePremium(client, jobId, credit.premiumDays) : (await client.query(
      `UPDATE jobs SET listing_starts_at = now(), listing_expires_at = now() + COALESCE(make_interval(days => $2), interval '5 years'), premium_until = now() + make_interval(days => $3)
       WHERE id = $1 AND deleted_at IS NULL AND listing_expires_at <= now()
       RETURNING id, slug, title, listing_expires_at AS "listingExpiresAt", premium_until AS "premiumUntil"`,
      [jobId, credit.listingDays, credit.premiumDays]
    )).rows[0];
    if (!job) return { stateError: true };
    await recordUsage(client, companyId, job.id, userId, credit, operation, requestKey);
    if (credit.premiumDays) await resolvePremiumRequest(client, job.id, userId, 'approved');
    return { job };
  });
  if (!result.allowed) return res.status(404).json({ error: 'Lowongan tidak tersedia untuk akun ini.' });
  if (result.unavailable || result.conflict) return res.status(409).json({ error: 'Kuota paket tidak tersedia. Periksa paket perusahaan.' });
  if (result.stateError) return res.status(409).json({ error: operation === 'renew' ?
    'Perpanjangan tersedia setelah masa tayang habis.' :
    'Premium tersedia untuk iklan aktif atau terjadwal dengan masa tayang yang cukup dan tanpa Premium yang masih aktif.' });
  res.json({ job: result.job });
});
