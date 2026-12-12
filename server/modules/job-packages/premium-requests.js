import { Router } from 'express';
import { pool } from '../../database/pool.js';
import { positiveId } from '../access/policy.js';
import { listCreditOptions, readAvailableCredit, readChoice, recordUsage,
  withCompanyCreditLock, withCompanyCredits } from './credits.js';

export const premiumRequestsAdmin = Router();
const promotableListing = "jobs.deleted_at IS NULL AND jobs.publication_status = 'active' AND (listing_expires_at IS NULL OR listing_expires_at > now())";

export async function requestPremium(req, res) {
  const id = positiveId(req.params.jobId);
  const { rows: [job] } = await pool.query('SELECT company_id FROM jobs WHERE id = $1', [id]);
  if (!job?.company_id) return res.status(404).json({ error: 'Lowongan tidak ditemukan.' });
  const userId = res.locals.employerId;
  const result = await withCompanyCredits(job.company_id, userId, async client => {
    const { rows: [live] } = await client.query(
      `SELECT id FROM jobs WHERE id = $1 AND ${promotableListing}
        AND (premium_until IS NULL OR premium_until <= now()) FOR UPDATE`, [id]
    );
    if (!live) return {};
    const { rows: [created] } = await client.query(
      `INSERT INTO job_premium_requests (job_id, requested_by) VALUES ($1, $2)
       ON CONFLICT (job_id) WHERE status = 'pending' DO NOTHING RETURNING id`, [id, userId]
    );
    if (created) return { request: created, created: true };
    const { rows: [pending] } = await client.query(
      "SELECT id FROM job_premium_requests WHERE job_id = $1 AND status = 'pending'", [id]
    );
    return { request: pending };
  });
  if (!result.allowed) return res.status(404).json({ error: 'Lowongan tidak tersedia untuk akun ini.' });
  if (!result.request) return res.status(409).json({ error: 'Pengajuan tersedia untuk lowongan aktif atau terjadwal yang belum Premium.' });
  res.status(result.created ? 201 : 200).json(result.request);
}

premiumRequestsAdmin.get('/', async (req, res) => {
  const { before = '', status = 'pending' } = req.query;
  const cursor = before === '' ? null : positiveId(before);
  if ((before && !cursor) || !['', 'pending', 'approved', 'rejected'].includes(status)) {
    return res.status(400).json({ error: 'Filter permintaan Premium tidak valid.' });
  }
  const { rows } = await pool.query(
    `SELECT request.id, request.status, request.job_id AS "jobId", request.requested_at AS "requestedAt",
       request.reviewed_at AS "reviewedAt", jobs.title, COALESCE(NULLIF(companies.name, ''), jobs.company) AS company,
       requester.email AS requester, reviewer.email AS reviewer
     FROM job_premium_requests AS request JOIN jobs ON jobs.id = request.job_id
     JOIN users AS requester ON requester.id = request.requested_by
     LEFT JOIN users AS reviewer ON reviewer.id = request.reviewed_by
     LEFT JOIN companies ON companies.id = jobs.company_id
     WHERE ($1 = '' OR request.status = $1) AND ($2::integer IS NULL OR request.id < $2)
     ORDER BY request.id DESC LIMIT 26`, [status, cursor]
  );
  res.json({ requests: rows.slice(0, 25), next: rows.length > 25 ? rows[24].id : null });
});

premiumRequestsAdmin.get('/:id/options', async (req, res) => {
  const id = positiveId(req.params.id);
  const { rows: [target] } = await pool.query(
    "SELECT jobs.company_id FROM job_premium_requests JOIN jobs ON jobs.id = job_id WHERE job_premium_requests.id = $1 AND status = 'pending'",
    [id]
  );
  if (!target) return res.status(404).json({ error: 'Permintaan Premium tidak ditemukan atau sudah diproses.' });
  const options = target.company_id ? await listCreditOptions(target.company_id) : [];
  res.json({ options: options.filter(option => option.kind === 'premium') });
});

export async function activatePremium(client, jobId, days) {
  const { rows: [job] } = await client.query(
    `UPDATE jobs SET premium_until = GREATEST(listing_starts_at, now()) + make_interval(days => $2)
     WHERE id = $1 AND ${promotableListing} AND (premium_until IS NULL OR premium_until <= now())
       AND (listing_expires_at IS NULL OR listing_expires_at >= GREATEST(listing_starts_at, now()) + make_interval(days => $2))
     RETURNING id, slug, title, listing_expires_at AS "listingExpiresAt", premium_until AS "premiumUntil"`,
    [jobId, days]
  );
  return job;
}

export async function resolvePremiumRequest(client, jobId, reviewer, status) {
  await client.query(
    "UPDATE job_premium_requests SET status = $2, reviewed_by = $3, reviewed_at = now() WHERE job_id = $1 AND status = 'pending'",
    [jobId, status, reviewer]
  );
}

premiumRequestsAdmin.put('/:id', async (req, res) => {
  const id = positiveId(req.params.id);
  const { action, packageChoice } = req.body ?? {};
  const choice = readChoice(packageChoice);
  if (!id || !['approve', 'reject'].includes(action) || (action === 'approve' && !choice?.id)) {
    return res.status(400).json({ error: 'Periksa tindakan dan kuota Premium.' });
  }
  const { rows: [found] } = await pool.query(
    'SELECT job_id, company_id FROM job_premium_requests JOIN jobs ON jobs.id = job_id WHERE job_premium_requests.id = $1', [id]
  );
  if (!found?.company_id) return res.status(404).json({ error: 'Permintaan Premium tidak ditemukan.' });
  const actor = res.locals.adminId;
  const result = await withCompanyCreditLock(found.company_id, async client => {
    const { rowCount } = await client.query(
      "SELECT 1 FROM job_premium_requests WHERE id = $1 AND status = 'pending' FOR UPDATE", [id]
    );
    if (!rowCount) return { error: 'Permintaan sudah diproses. Muat ulang daftar.' };
    if (action === 'approve') {
      const credit = await readAvailableCredit(client, found.company_id, choice);
      if (credit?.kind !== 'premium') return { error: 'Kuota Premium perusahaan sudah tidak tersedia.' };
      if (!await activatePremium(client, found.job_id, credit.premiumDays)) {
        return { error: 'Lowongan harus aktif atau terjadwal dengan masa tayang yang cukup untuk paket Premium.' };
      }
      await recordUsage(client, found.company_id, found.job_id, actor, credit, 'premium', null);
    }
    const status = action === 'approve' ? 'approved' : 'rejected';
    await resolvePremiumRequest(client, found.job_id, actor, status);
    return { status };
  });
  if (result.error) return res.status(409).json(result);
  res.json(result);
});
