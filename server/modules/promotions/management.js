import { Router } from 'express';
import { pool } from '../../database/pool.js';
import { requireSuperAdmin, sessionUser } from '../auth/routes.js';
import { positiveId } from '../access/policy.js';
import { downloadCv } from '../storage/candidate-cv.js';
import { activeCandidate, promotionVisible, validPromotionCode } from './visibility.js';
import { authorizedPromotion, granted, recruiterAccessRequests } from './access-requests.js';
import { workHistoryFields } from '../job-seekers/work-history.js';
import { requireWebsitePermission } from '../jobs/publication.js';
import { readPromotionSettings, savePromotionSettings } from './settings.js';

export const promotionContact = Router();
export const promotionAdmin = Router();
const notFound = res => res.status(404).json({ error: 'Kontak atau dokumen iklan tidak tersedia.' });

promotionContact.use(async (req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  const user = await sessionUser(req);
  if (!user) return res.status(401).json({ error: 'Masuk sebagai pemberi kerja.' });
  if (user.role !== 'employer') return res.status(403).json({ error: 'Akses ini tersedia untuk pemberi kerja.' });
  res.locals.employer = user.id;
  next();
});

promotionContact.use(recruiterAccessRequests);

promotionContact.get('/:code/details', async (req, res) => {
  const company = positiveId(req.query.companyId);
  if (!validPromotionCode(req.params.code) || !company) return notFound(res);
  const { rows: [ad] } = await pool.query(
    `SELECT promotion.location, promotion.summary, promotion.details, profile.full_name AS "fullName",
       promotion.contact_email AS "contactEmail",
       (promotion.share_cv AND EXISTS (SELECT FROM candidate_cv_files WHERE id = promotion.shared_cv_id
         AND user_id = promotion.user_id AND is_current)) AS "cvAvailable",
       COALESCE((SELECT json_agg(skills.name ORDER BY skills.name) FROM skills
         WHERE promotion.details->'skillIds' @> jsonb_build_array(skills.id)), '[]') AS skills,
       CASE WHEN profile.share_work_history THEN COALESCE((
         SELECT json_agg(work ORDER BY "startMonth" DESC, id DESC) FROM (
           SELECT ${workHistoryFields} FROM job_seeker_work_history WHERE user_id = promotion.user_id
         ) AS work
       ), '[]') END AS "workHistory"
     ${authorizedPromotion('LEFT JOIN job_seeker_profiles AS profile ON profile.user_id = promotion.user_id')}
     AND ${granted('details')}`, [req.params.code, res.locals.employer, company]
  );
  if (!ad) return notFound(res);
  res.json({ details: ad });
});

promotionContact.post('/:code/whatsapp', async (req, res) => {
  const company = positiveId(String(req.body?.companyId ?? ''));
  const employer = res.locals.employer;
  if (!validPromotionCode(req.params.code) || !company) return notFound(res);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(364812, $1)', [employer]);
    const { rows: [limit] } = await client.query(
      `SELECT count(*) >= 30 AS reached FROM promotion_contact_reveals
       WHERE employer_id = $1 AND revealed_at > now() - interval '1 day'`, [employer]
    );
    if (limit.reached) {
      await client.query('ROLLBACK');
      return res.status(429).json({ error: 'Batas akses nomor WhatsApp hari ini telah tercapai.' });
    }
    const { rows: [ad] } = await client.query(
      `SELECT whatsapp_number AS number ${authorizedPromotion()} AND ${granted('whatsapp')}`, [req.params.code, employer, company]
    );
    if (ad) await client.query('INSERT INTO promotion_contact_reveals (employer_id) VALUES ($1)', [employer]);
    await client.query('COMMIT');
    if (!ad) return notFound(res);
    res.json(ad);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
});

promotionContact.get('/:code/cv', async (req, res) => {
  const company = positiveId(req.query.companyId);
  if (!validPromotionCode(req.params.code) || !company) return notFound(res);
  const { rows: [document] } = await pool.query(
    `WITH allowed AS (SELECT promotion.user_id, promotion.shared_cv_id ${authorizedPromotion()} AND promotion.share_cv AND ${granted('details')})
     SELECT object_key, filename FROM allowed JOIN candidate_cv_files ON candidate_cv_files.id = allowed.shared_cv_id
       AND candidate_cv_files.user_id = allowed.user_id WHERE is_current`,
    [req.params.code, res.locals.employer, company]
  );
  await downloadCv(res, document);
});

promotionAdmin.get('/settings', requireSuperAdmin, async (_req, res) => res.json({ settings: await readPromotionSettings() }));
promotionAdmin.put('/settings', requireSuperAdmin, savePromotionSettings);
promotionAdmin.use(requireWebsitePermission('manage_promotions'));
promotionAdmin.get('/', async (req, res) => {
  const before = req.query.before === undefined ? null : positiveId(req.query.before);
  const payments = req.query.payments ?? '0';
  const search = req.query.q ?? '';
  if ((req.query.before !== undefined && !before) || !['0', '1'].includes(payments) ||
      typeof search !== 'string' || search.length > 120 || search.includes('\0')) {
    return res.status(400).json({ error: 'Filter iklan tidak valid.' });
  }
  const { rows } = await pool.query(
    `SELECT promotion.id, promotion.code, headline, users.email, moderated_at AS "moderatedAt",
       (${promotionVisible} AND ${activeCandidate}) IS TRUE AS active, expires_at AS "expiresAt",
       created_at AS "createdAt", listing_starts_at AS "startsAt", payment_requested_at AS "requestedAt",
       payment_amount AS "paymentAmount", payment_years AS "paymentYears", payment_days AS "paymentDays", paid_at AS "paidAt",
       payment_reference AS "paymentReference"
     FROM candidate_promotions AS promotion JOIN users ON users.id = promotion.user_id
     WHERE ($1::integer IS NULL OR promotion.id < $1) AND headline <> ''
       AND (NOT $2::boolean OR (payment_requested_at IS NOT NULL AND paid_at IS NULL))
       AND strpos(lower(concat_ws(' ', promotion.code, headline, users.email)), lower($3)) > 0
     ORDER BY promotion.id DESC LIMIT 26`, [before, payments === '1', search.trim()]
  );
  res.json({ items: rows.slice(0, 25), next: rows.length > 25 ? rows[24].id : null });
});

promotionAdmin.put('/:code', async (req, res) => {
  const { hidden } = req.body ?? {};
  if (!validPromotionCode(req.params.code) || typeof hidden !== 'boolean') return res.status(400).json({ error: 'Periksa status iklan.' });
  const { rowCount } = await pool.query(
    `UPDATE candidate_promotions SET moderated_at = CASE WHEN $2 THEN now() END WHERE code = $1`,
    [req.params.code, hidden]
  );
  if (!rowCount) return notFound(res);
  res.json({ hidden });
});

promotionAdmin.post('/:code/payment', async (req, res) => {
  const reference = typeof req.body?.reference === 'string' ? req.body.reference.trim() : '';
  if (!validPromotionCode(req.params.code) || reference.length < 3 || reference.length > 120 || /[\x00-\x1f]/.test(reference) ||
      req.body?.confirmed !== true) {
    return res.status(400).json({ error: 'Konfirmasi transfer dan isi referensi pembayarannya.' });
  }
  try {
    const { rows: [ad] } = await pool.query(
      `UPDATE candidate_promotions AS promotion SET paid_at = now(), paid_by = $2, payment_reference = $3,
         listing_starts_at = now(), published_at = now(), expires_at = now() + CASE WHEN payment_years IS NOT NULL THEN make_interval(years => payment_years)
           ELSE make_interval(days => payment_days) END,
         hired_at = NULL, updated_at = now(), reminder_sent_at = NULL, reminder_claimed_at = NULL
       FROM users WHERE promotion.code = $1 AND users.id = promotion.user_id AND ${activeCandidate}
         AND users.archived_at IS NULL AND payment_requested_at IS NOT NULL AND paid_at IS NULL
         AND moderated_at IS NULL AND verified_whatsapp = whatsapp_number
         AND (chat_allowed OR whatsapp_visible OR contact_email IS NOT NULL)
       RETURNING promotion.code, promotion.paid_at AS "paidAt", promotion.expires_at AS "expiresAt"`,
      [req.params.code, res.locals.websiteUser.id, reference]
    );
    if (!ad) return res.status(409).json({ error: 'Iklan sudah diproses, disembunyikan, atau belum memenuhi syarat tayang.' });
    res.json({ ad });
  } catch (error) {
    if (error.code === '23505' && error.constraint === 'candidate_promotions_payment_reference_idx') {
      return res.status(409).json({ error: 'Referensi transfer sudah digunakan untuk iklan lain.' });
    }
    throw error;
  }
});
