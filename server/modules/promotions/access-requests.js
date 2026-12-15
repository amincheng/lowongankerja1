import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { pool } from '../../database/pool.js';
import { positiveId } from '../access/policy.js';
import { recruiterMembership } from '../recruitment/rules.js';
import { activeCandidate, promotionVisible, validPromotionCode } from './visibility.js';

export const ownAccessRequests = Router();
export const recruiterAccessRequests = Router();

export const authorizedPromotion = (join = '') => `FROM candidate_promotions AS promotion JOIN users ON users.id = promotion.user_id
  JOIN company_memberships AS membership ON membership.company_id = $3 AND membership.user_id = $2
  ${join}
  WHERE promotion.code = $1 AND ${recruiterMembership} AND ${activeCandidate} AND ${promotionVisible}`;

const currentScope = `(access.scope = 'details' OR (promotion.whatsapp_visible
  AND access.whatsapp_version = promotion.whatsapp_access_version))`;
const canStillAccess = `(${promotionVisible} AND ${activeCandidate} AND ${recruiterMembership} AND ${currentScope}) IS TRUE`;
export const granted = scope => `EXISTS (SELECT FROM promotion_access_requests AS access WHERE
  access.promotion_code = promotion.code AND access.company_id = $3 AND access.employer_id = $2
  AND access.scope = '${scope}' AND access.status = 'approved' AND ${currentScope})`;

const listPage = req => req.query.page === undefined ? 1 : positiveId(req.query.page);
const pageSize = 25;
const pageResponse = (res, rows) => res.json({ items: rows.slice(0, pageSize), next: rows.length > pageSize });

ownAccessRequests.get('/', async (req, res) => {
  const page = listPage(req);
  if (!page) return res.status(400).json({ error: 'Halaman tidak valid.' });
  const { rows } = await pool.query(
    `SELECT access.id, access.scope, access.status, access.requested_at AS "requestedAt", companies.name AS company,
       recruiter.email, ${canStillAccess} AND recruiter.active AND recruiter.role = 'employer' AS available
     FROM promotion_access_requests AS access
     JOIN candidate_promotions AS promotion ON promotion.code = access.promotion_code
     JOIN users ON users.id = promotion.user_id
     JOIN users AS recruiter ON recruiter.id = access.employer_id
     JOIN companies ON companies.id = access.company_id
     LEFT JOIN company_memberships AS membership ON (membership.user_id, membership.company_id) =
       (access.employer_id, access.company_id)
     WHERE promotion.user_id = $1
     ORDER BY CASE WHEN access.status = 'pending' THEN 0 ELSE 1 END, access.requested_at DESC, access.id
     LIMIT $2 OFFSET $3`, [res.locals.seekerId, pageSize + 1, (page - 1) * pageSize]
  );
  pageResponse(res, rows);
});

ownAccessRequests.put('/:requestId', async (req, res) => {
  const { status } = req.body ?? {};
  if (!validPromotionCode(req.params.requestId) || !['approved', 'denied', 'revoked'].includes(status)) {
    return res.status(400).json({ error: 'Pilihan persetujuan tidak valid.' });
  }
  const { rowCount } = await pool.query(
    `UPDATE promotion_access_requests AS access SET status = $3, decided_at = now()
     FROM candidate_promotions AS promotion JOIN users ON users.id = promotion.user_id
     WHERE access.id = $1 AND promotion.user_id = $2 AND promotion.code = access.promotion_code
       AND ((access.status = 'pending' AND ($3 = 'denied' OR ($3 = 'approved'
         AND ${promotionVisible} AND ${activeCandidate} AND ${currentScope}
         AND EXISTS (
           SELECT FROM company_memberships AS membership JOIN users AS recruiter ON recruiter.id = membership.user_id
           WHERE (membership.user_id, membership.company_id) = (access.employer_id, access.company_id)
             AND ${recruiterMembership} AND recruiter.active AND recruiter.role = 'employer'
         ))))
         OR (access.status = 'approved' AND $3 = 'revoked'))`,
    [req.params.requestId, res.locals.seekerId, status]
  );
  if (!rowCount) return res.status(409).json({ error: 'Permintaan ini tidak tersedia atau sudah diproses.' });
  res.json({ status });
});

recruiterAccessRequests.get('/requests', async (req, res) => {
  const page = listPage(req);
  if (!page) return res.status(400).json({ error: 'Halaman tidak valid.' });
  const { rows } = await pool.query(
    `SELECT access.id, access.promotion_code AS code, access.scope, access.status, access.requested_at AS "requestedAt",
       promotion.headline, promotion.display_name AS "displayName", companies.name AS company,
       access.company_id AS "companyId", ${canStillAccess} AS available
     FROM promotion_access_requests AS access JOIN candidate_promotions AS promotion ON promotion.code = access.promotion_code
     JOIN users ON users.id = promotion.user_id JOIN companies ON companies.id = access.company_id
     JOIN company_memberships AS membership ON (membership.user_id, membership.company_id) =
       (access.employer_id, access.company_id)
     WHERE access.employer_id = $1 AND ${recruiterMembership}
     ORDER BY access.requested_at DESC, access.id LIMIT $2 OFFSET $3`,
    [res.locals.employer, pageSize + 1, (page - 1) * pageSize]
  );
  pageResponse(res, rows);
});

recruiterAccessRequests.get('/:code/access', async (req, res) => {
  const company = positiveId(req.query.companyId);
  if (!validPromotionCode(req.params.code) || !company) return res.status(400).json({ error: 'Pilih iklan dan perusahaan.' });
  const { rows: [ad] } = await pool.query(
    `SELECT COALESCE((
       SELECT jsonb_object_agg(access.scope, access.status) FROM promotion_access_requests AS access
       WHERE access.promotion_code = promotion.code AND access.company_id = $3 AND access.employer_id = $2 AND ${currentScope}
     ), '{}') AS access ${authorizedPromotion()}`, [req.params.code, res.locals.employer, company]
  );
  if (!ad) return res.status(404).json({ error: 'Iklan tidak tersedia untuk tim Anda.' });
  res.json(ad);
});

recruiterAccessRequests.post('/:code/access', async (req, res) => {
  const { companyId, details, whatsapp } = req.body ?? {};
  const company = positiveId(String(companyId ?? ''));
  if (!validPromotionCode(req.params.code) || !company || typeof details !== 'boolean' ||
      typeof whatsapp !== 'boolean' || (!details && !whatsapp)) {
    return res.status(400).json({ error: 'Centang detail atau WhatsApp yang ingin diminta.' });
  }
  const { rows: [result] } = await pool.query(
    `WITH ad AS (
       SELECT promotion.code, whatsapp_access_version ${authorizedPromotion()}
       AND (NOT $5::boolean OR promotion.whatsapp_visible) FOR SHARE OF promotion
     ), changes AS (
       INSERT INTO promotion_access_requests (id, promotion_code, company_id, employer_id, scope, whatsapp_version)
       SELECT choice.id, ad.code, $3, $2, choice.scope,
         CASE WHEN choice.scope = 'whatsapp' THEN ad.whatsapp_access_version END
       FROM ad CROSS JOIN (VALUES ($6::uuid, 'details', $4::boolean), ($7::uuid, 'whatsapp', $5::boolean)) AS choice(id, scope, selected)
       WHERE choice.selected
       ON CONFLICT (promotion_code, company_id, employer_id, scope) DO UPDATE
       SET id = EXCLUDED.id, whatsapp_version = EXCLUDED.whatsapp_version, requested_at = now(), status = 'pending', decided_at = NULL
       WHERE promotion_access_requests.whatsapp_version IS DISTINCT FROM EXCLUDED.whatsapp_version
       RETURNING scope
     )
     SELECT EXISTS (SELECT FROM ad) AS allowed, EXISTS (SELECT FROM changes) AS changed`,
    [req.params.code, res.locals.employer, company, details, whatsapp, randomUUID(), randomUUID()]
  );
  if (!result.allowed) return res.status(404).json({ error: 'Iklan atau opsi akses tidak tersedia untuk tim Anda.' });
  if (!result.changed) return res.status(409).json({ error: 'Pilihan akses ini sudah pernah diminta.' });
  res.status(201).json({ requested: true });
});
