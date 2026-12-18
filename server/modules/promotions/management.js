import { Router } from 'express';
import { pool } from '../../database/pool.js';
import { requireSuperAdmin, sessionUser } from '../auth/routes.js';
import { positiveId } from '../access/policy.js';
import { downloadCv } from '../storage/candidate-cv.js';
import { activeCandidate, promotionHasContact, promotionReadyToShow, promotionVisible, validPromotionCode } from './visibility.js';
import { authorizedPromotion, grantedDetails, recruiterAccessRequests } from './access-requests.js';
import { workHistoryFields } from '../job-seekers/work-history.js';
import { requireWebsitePermission } from '../jobs/publication.js';
import { readPromotionSettings, savePromotionSettings } from './settings.js';
import { sendPhoto } from './routes.js';
import { promotionStatus } from './ads.js';
import { containsContact } from './validation.js';
import { validId } from '../recruitment/rules.js';
import { readJobContent } from '../jobs/content.js';
import { promotionHeadlineLimit, promotionSummaryLength, promotionWordCount, promotionWordLimit } from '../../promotion-word-limit.js';

export const promotionContact = Router();
export const promotionAdmin = Router();
const notFound = res => res.status(404).json({ error: 'Kontak atau dokumen iklan tidak tersedia.' });
const recruiterContactSource = `FROM candidate_promotions AS promotion JOIN users ON users.id = promotion.user_id
  WHERE promotion.code = $1 AND ${activeCandidate} AND ${promotionVisible}
  AND EXISTS (SELECT FROM users AS recruiter WHERE recruiter.id = $2 AND recruiter.role = 'employer'
    AND recruiter.active AND recruiter.archived_at IS NULL)`;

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
    `SELECT promotion.location, promotion.summary, promotion.summary_blocks AS "summaryBlocks",
       promotion.details, profile.full_name AS "fullName",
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
     AND ${grantedDetails}`, [req.params.code, res.locals.employer, company]
  );
  if (!ad) return notFound(res);
  res.json({ details: ad });
});

promotionContact.post('/:code/whatsapp', async (req, res) => {
  const employer = res.locals.employer;
  if (!validPromotionCode(req.params.code)) return notFound(res);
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
      `SELECT whatsapp_number AS number ${recruiterContactSource}
       AND promotion.whatsapp_visible AND NULLIF(promotion.whatsapp_number, '') IS NOT NULL`, [req.params.code, employer]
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

promotionContact.get('/:code/email', async (req, res) => {
  if (!validPromotionCode(req.params.code)) return notFound(res);
  const { rows: [ad] } = await pool.query(
    `SELECT promotion.contact_email AS email ${recruiterContactSource} AND promotion.contact_email IS NOT NULL`,
    [req.params.code, res.locals.employer]
  );
  if (!ad) return notFound(res);
  res.json(ad);
});

promotionContact.get('/:code/cv', async (req, res) => {
  const company = positiveId(req.query.companyId);
  if (!validPromotionCode(req.params.code) || !company) return notFound(res);
  const { rows: [document] } = await pool.query(
    `WITH allowed AS (SELECT promotion.user_id, promotion.shared_cv_id ${authorizedPromotion()} AND promotion.share_cv AND ${grantedDetails})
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
  const reviews = req.query.reviews ?? '0';
  const search = req.query.q ?? '';
  if ((req.query.before !== undefined && !before) || !['0', '1'].includes(payments) || !['0', '1'].includes(reviews) ||
      typeof search !== 'string' || search.length > 120 || search.includes('\0')) {
    return res.status(400).json({ error: 'Filter iklan tidak valid.' });
  }
  const { rows } = await pool.query(
    `SELECT promotion.id, promotion.code, headline, users.email, moderated_at AS "moderatedAt",
       (promotion.review_version IS NOT NULL) AS "reviewRequired", promotion.review_ready AS "reviewReady",
       promotion.review_decision AS "reviewDecision",
       CASE WHEN (${promotionStatus}) = 'active' AND NOT ((${promotionVisible} AND ${activeCandidate}) IS TRUE)
         THEN 'inactive' ELSE (${promotionStatus}) END AS status,
       (${promotionVisible} AND ${activeCandidate}) IS TRUE AS active,
       CASE WHEN listing_starts_at IS NOT NULL THEN expires_at END AS "expiresAt",
       created_at AS "createdAt", listing_starts_at AS "startsAt", payment_requested_at AS "requestedAt",
       payment_amount AS "paymentAmount", payment_years AS "paymentYears", payment_days AS "paymentDays", paid_at AS "paidAt",
       payment_reference AS "paymentReference"
     FROM candidate_promotions AS promotion JOIN users ON users.id = promotion.user_id
     WHERE ($1::integer IS NULL OR promotion.id < $1) AND headline <> ''
       AND (NOT $2::boolean OR (payment_requested_at IS NOT NULL AND paid_at IS NULL))
       AND (NOT $4::boolean OR (promotion.review_version IS NOT NULL AND promotion.review_ready
         AND promotion.published_at IS NOT NULL AND (payment_requested_at IS NULL OR paid_at IS NOT NULL)))
       AND strpos(lower(concat_ws(' ', promotion.code, headline, users.email)), lower($3)) > 0
     ORDER BY promotion.id DESC LIMIT 26`, [before, payments === '1', search.trim(), reviews === '1']
  );
  res.json({ items: rows.slice(0, 25), next: rows.length > 25 ? rows[24].id : null });
});

promotionAdmin.get('/:code/review', async (req, res) => {
  if (!validPromotionCode(req.params.code)) return notFound(res);
  const { rows: [ad] } = await pool.query(
    `SELECT promotion.review_version AS version, promotion.review_ready AS ready,
       CASE WHEN NOT promotion.review_ready THEN promotion.review_message END AS "reviewMessage",
       (${promotionReadyToShow} AND ${activeCandidate} AND promotion.review_ready) IS TRUE AS approvable,
       display_name AS "displayName", headline, location, summary, summary_blocks AS "summaryBlocks", details,
       promotion.category, promotion.subcategory_id AS "subcategoryId", subcategories.name AS subcategory, chat_allowed AS "chatAllowed",
       whatsapp_visible AS "whatsappVisible", contact_email AS "contactEmail", share_cv AS "shareCv",
       ARRAY(SELECT name FROM skills WHERE promotion.details->'skillIds' @> jsonb_build_array(skills.id)
         ORDER BY name) AS skills,
       photo_version AS "photoVersion"
     FROM candidate_promotions AS promotion JOIN users ON users.id = promotion.user_id
     LEFT JOIN subcategories ON subcategories.id = promotion.subcategory_id
     WHERE promotion.code = $1 AND review_version IS NOT NULL`, [req.params.code]
  );
  if (!ad) return notFound(res);
  res.set('Cache-Control', 'private, no-store').json({ ad });
});

promotionAdmin.get('/:code/review/photo/:version', async (req, res) => {
  const { code, version } = req.params;
  if (!validPromotionCode(code) || !validPromotionCode(version)) return notFound(res);
  const { rows: [photo] } = await pool.query(
    `SELECT code, photo_version, local_photo FROM candidate_promotions
     WHERE code = $1 AND review_version = $2 AND photo_version IS NOT NULL`, [code, version]
  );
  await sendPhoto(res, photo);
});

promotionAdmin.post('/:code/review', async (req, res) => {
  const { version, changes, action = 'approve', message = '' } = req.body ?? {};
  const decision = action === 'reject' ? 'rejected' : action === 'request_changes' ? 'changes_requested' : null;
  if (!validPromotionCode(req.params.code) || !validPromotionCode(version) || (!decision && !['save', 'approve'].includes(action)) ||
      (action === 'save' && changes === undefined)) {
    return res.status(400).json({ error: 'Versi tinjauan iklan tidak valid.' });
  }
  const note = typeof message === 'string' ? message.trim() : '';
  if (typeof message !== 'string' || note.length > 1000 || note.includes('\0') || (decision && !note)) {
    return res.status(400).json({ error: 'Isi alasan untuk pengajuan yang ditolak atau perlu perbaikan, maksimal 1.000 karakter.' });
  }
  if (decision) {
    const { rowCount } = await pool.query(
      `UPDATE candidate_promotions AS promotion
       SET review_decision = $3, review_message = $4, reviewed_at = now(), reviewed_by = $5,
           review_version = gen_random_uuid(), review_ready = false, published_at = NULL, updated_at = now()
       FROM users WHERE promotion.code = $1 AND promotion.review_version = $2 AND promotion.review_ready
         AND users.id = promotion.user_id AND ${activeCandidate} AND ${promotionReadyToShow}`,
      [req.params.code, version, decision, note, res.locals.websiteUser.id]
    );
    if (!rowCount) return res.status(409).json({ error: 'Pengajuan sudah berubah atau tidak tersedia. Muat ulang data iklan.' });
    return res.json({ message: decision === 'rejected' ? 'Iklan ditolak. Alasan tersedia untuk pemasang iklan.' :
      'Iklan dikembalikan untuk diperbaiki. Catatan tersedia untuk pemasang iklan.' });
  }
  const accept = action === 'approve';
  const { displayName, headline, category, subcategoryId, summaryBlocks, summary } = changes ?? {};
  const validText = (value, limit) => typeof value === 'string' && value.length <= limit && value.trim() && !value.includes('\0');
  const content = changes === undefined ? null : readJobContent(summaryBlocks, summary, promotionSummaryLength, true, { allowLinks: false });
  if (changes !== undefined && (!validText(displayName, 100) || !validText(headline, promotionHeadlineLimit) ||
      !validText(category, 150) || !validId(subcategoryId) || !content ||
      [displayName, headline, content.text].some(containsContact) || promotionWordCount(content.text) > promotionWordLimit)) {
    return res.status(400).json({ error: 'Periksa nama tampil, judul, kategori, dan ringkasan. Gunakan maksimal 80 karakter untuk judul dan 500 kata untuk ringkasan. Simpan kontak di bagian kontak iklan.' });
  }
  const { rows: [result] } = await pool.query(
    `WITH taxonomy AS (
       SELECT NOT $4::boolean OR EXISTS (
         SELECT FROM categories JOIN subcategories ON subcategories.category = categories.name
         WHERE categories.name = $7 AND categories.candidate_listing_enabled AND subcategories.id = $8
       ) AS allowed
     ), changed AS (
     UPDATE candidate_promotions AS promotion SET
       display_name = CASE WHEN $4 THEN $5 ELSE promotion.display_name END,
       headline = CASE WHEN $4 THEN $6 ELSE promotion.headline END,
       category = CASE WHEN $4 THEN $7 ELSE promotion.category END,
       subcategory_id = CASE WHEN $4 THEN $8 ELSE promotion.subcategory_id END,
       summary = CASE WHEN $4 THEN $9 ELSE promotion.summary END,
       summary_blocks = CASE WHEN $4 THEN $10::jsonb ELSE promotion.summary_blocks END,
       review_version = CASE WHEN $3 THEN NULL ELSE gen_random_uuid() END,
       review_ready = CASE WHEN $3 THEN false ELSE promotion.review_ready END,
       review_decision = CASE WHEN $3 THEN 'approved' ELSE promotion.review_decision END,
       review_message = CASE WHEN $3 THEN $11 ELSE promotion.review_message END,
       reviewed_at = CASE WHEN $3 THEN now() ELSE promotion.reviewed_at END,
       reviewed_by = CASE WHEN $3 THEN $12 ELSE promotion.reviewed_by END,
       updated_at = now(),
     listing_starts_at = CASE WHEN $3 THEN COALESCE(promotion.listing_starts_at, now()) ELSE promotion.listing_starts_at END,
     published_at = CASE WHEN $3 AND promotion.listing_starts_at IS NULL THEN now() ELSE promotion.published_at END,
     expires_at = CASE
       WHEN NOT $3 OR promotion.listing_starts_at IS NOT NULL THEN promotion.expires_at
       WHEN promotion.paid_at IS NULL THEN now() + interval '20 years'
       WHEN promotion.payment_years IS NOT NULL THEN now() + make_interval(years => promotion.payment_years)
       ELSE now() + make_interval(days => promotion.payment_days)
     END
     FROM users, taxonomy WHERE promotion.code = $1 AND promotion.review_version = $2 AND taxonomy.allowed
       AND users.id = promotion.user_id
       AND (NOT $3 OR (promotion.review_ready AND ${activeCandidate} AND ${promotionReadyToShow}))
     RETURNING promotion.code)
     SELECT taxonomy.allowed, EXISTS (SELECT FROM changed) AS saved FROM taxonomy`,
    [req.params.code, version, accept, changes !== undefined, displayName?.trim(), headline?.trim(), category?.trim(),
      subcategoryId, content?.text, content?.blocks ? JSON.stringify(content.blocks) : null, note || null, res.locals.websiteUser.id]
  );
  if (!result.allowed) return res.status(400).json({ error: 'Pilih subkategori yang sesuai dengan kategori Cari Kerja.' });
  if (!result.saved) return res.status(409).json({ error: 'Iklan berubah atau belum memenuhi syarat tayang. Muat ulang data iklan.' });
  res.json({ message: accept ? 'Iklan disetujui dan sudah tayang.' : 'Koreksi disimpan. Iklan masih menunggu persetujuan.' });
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
         listing_starts_at = NULL, published_at = now(), expires_at = now() + CASE WHEN payment_years IS NOT NULL THEN make_interval(years => payment_years)
           ELSE make_interval(days => payment_days) END,
         review_version = gen_random_uuid(), review_ready = true,
         hired_at = NULL, updated_at = now(), reminder_sent_at = NULL, reminder_claimed_at = NULL
       FROM users WHERE promotion.code = $1 AND users.id = promotion.user_id AND ${activeCandidate}
         AND users.archived_at IS NULL AND payment_requested_at IS NOT NULL AND paid_at IS NULL
         AND moderated_at IS NULL AND ${promotionHasContact}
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
