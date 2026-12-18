import { Router } from 'express';
import { pool } from '../../database/pool.js';
import { positiveId } from '../access/policy.js';
import { requireSuperAdmin, sessionUser } from '../auth/routes.js';
import { recruiterMembership, validDate, validId } from './rules.js';
import { publicListing } from '../job-packages/credits.js';
import { activeCandidate, promotionVisible, validPromotionCode } from '../promotions/visibility.js';

export const recruitment = Router();
export const chatAdmin = Router();

const seekerName = `COALESCE(CASE WHEN conversation.job_id IS NULL THEN
  (SELECT COALESCE(NULLIF(display_name, ''), 'Pencari kerja') FROM candidate_promotions WHERE user_id = conversation.seeker_id AND display_name <> '' ORDER BY id DESC LIMIT 1)
  END, NULLIF(profile.full_name, ''), 'Pencari kerja')`;

const chatAccess = `($2 OR conversation.seeker_id = $1 OR EXISTS (
  SELECT FROM company_memberships AS membership WHERE membership.company_id = conversation.company_id
    AND membership.user_id = $1 AND ${recruiterMembership}
))`;
const availableRecruiter = company => `EXISTS (
  SELECT FROM company_memberships AS membership JOIN users AS recruiter ON recruiter.id = membership.user_id
  WHERE membership.company_id = ${company} AND ${recruiterMembership}
    AND recruiter.active AND recruiter.chat_suspended_at IS NULL
)`;

recruitment.use(async (req, res, next) => {
  const user = await sessionUser(req);
  if (!user) return res.status(401).json({ error: 'Masuk untuk menggunakan fitur rekrutmen.' });
  if (!['job_seeker', 'employer'].includes(user.role)) return res.status(403).json({ error: 'Fitur ini tersedia untuk pencari kerja dan pemberi kerja.' });
  res.locals.recruitmentUser = user;
  next();
});

function listThreads(admin) {
  return async (req, res) => {
    const { q = '', before = '' } = req.query;
    const cursor = before === '' ? null : positiveId(before);
    if (typeof q !== 'string' || q.length > 120 || q.includes('\0') || (before !== '' && !cursor)) {
      return res.status(400).json({ error: 'Filter chat tidak valid.' });
    }
    const { rows } = await pool.query(
      `SELECT conversation.id, companies.name AS company, jobs.title AS job,
         ${seekerName} AS seeker,
         CASE WHEN $2 THEN users.email END AS email, conversation.created_at AS "createdAt"
       FROM recruitment_conversations AS conversation JOIN companies ON companies.id = conversation.company_id
       JOIN users ON users.id = conversation.seeker_id
       LEFT JOIN jobs ON jobs.id = conversation.job_id
       LEFT JOIN job_seeker_profiles AS profile ON profile.user_id = conversation.seeker_id
       WHERE ${chatAccess}
         AND ($4::integer IS NULL OR conversation.id < $4)
         AND strpos(lower(concat_ws(' ', companies.name, jobs.title, ${seekerName}, CASE WHEN $2 THEN users.email END)), lower($3)) > 0
       ORDER BY conversation.id DESC LIMIT 26`,
      [admin ? res.locals.adminId : res.locals.recruitmentUser.id, admin, q.trim(), cursor]
    );
    res.json({ threads: rows.slice(0, 25), next: rows.length > 25 ? rows[24].id : null });
  };
}

function readThread(admin) {
  return async (req, res) => {
    const thread = positiveId(req.params.threadId);
    const { before = '' } = req.query;
    const cursor = before === '' ? null : positiveId(before);
    if (!thread || (before !== '' && !cursor)) return res.status(400).json({ error: 'Chat tidak valid.' });
    const { rows: [result] } = await pool.query(
      `WITH allowed AS (
         SELECT conversation.*, companies.name AS company, jobs.title AS job,
           ${seekerName} AS seeker
         FROM recruitment_conversations AS conversation JOIN companies ON companies.id = conversation.company_id
         LEFT JOIN jobs ON jobs.id = conversation.job_id
         LEFT JOIN job_seeker_profiles AS profile ON profile.user_id = conversation.seeker_id
         WHERE conversation.id = $3 AND ${chatAccess}
       ), page AS (
         SELECT message.id, message.body, message.created_at AS "createdAt", message.sender_id = $1 AS "isMine",
           CASE WHEN $2 THEN users.email WHEN message.sender_id = allowed.seeker_id THEN allowed.seeker ELSE allowed.company END AS sender
         FROM allowed JOIN recruitment_messages AS message ON message.conversation_id = allowed.id
         JOIN users ON users.id = message.sender_id
         LEFT JOIN recruitment_messages AS cursor ON cursor.id = $4 AND cursor.conversation_id = allowed.id
         WHERE ($4::integer IS NULL OR (message.created_at, message.id) < (cursor.created_at, cursor.id))
         ORDER BY message.created_at DESC, message.id DESC LIMIT 51
       )
       SELECT allowed.id, company, job, seeker,
         EXISTS (SELECT FROM users AS actor WHERE actor.id = $1 AND actor.active AND actor.chat_suspended_at IS NULL)
         AND EXISTS (SELECT FROM users AS candidate WHERE candidate.id = allowed.seeker_id
           AND candidate.active AND candidate.chat_suspended_at IS NULL)
         AND ${availableRecruiter('allowed.company_id')} AS "canSend",
         CASE WHEN $2 THEN COALESCE((
           SELECT json_agg(json_build_object('id', participant.id, 'email', participant.email, 'role', participant.role,
             'chatEnabled', participant.chat_suspended_at IS NULL) ORDER BY participant.email)
           FROM users AS participant
           WHERE participant.id IN (allowed.seeker_id, allowed.created_by)
             OR EXISTS (SELECT 1 FROM recruitment_messages WHERE conversation_id = allowed.id AND sender_id = participant.id)
         ), '[]') END AS participants,
         COALESCE((SELECT json_agg(page ORDER BY "createdAt" DESC, id DESC) FROM page), '[]') AS messages
       FROM allowed`,
      [admin ? res.locals.adminId : res.locals.recruitmentUser.id, admin, thread, cursor]
    );
    if (!result) return res.status(404).json({ error: 'Percakapan tidak ditemukan.' });
    if (admin) console.info(JSON.stringify({ event: 'admin.chat.read', actorId: res.locals.adminId, conversationId: thread }));
    const { messages, ...conversation } = result;
    res.json({ ...conversation, messages: messages.slice(0, 50).reverse(), next: messages.length > 50 ? messages[49].id : null });
  };
}

recruitment.get('/chat', listThreads(false));
recruitment.get('/chat/inbox', async (req, res) => {
  const actor = res.locals.recruitmentUser;
  const { before = '', q = '' } = req.query;
  const cursor = before === '' ? null : positiveId(before);
  if (actor.role !== 'employer') return res.status(403).json({ error: 'Kotak masuk ini tersedia untuk pemberi kerja.' });
  if ((before !== '' && !cursor) || typeof q !== 'string' || q.length > 120 || q.includes('\0')) {
    return res.status(400).json({ error: 'Filter chat tidak valid.' });
  }
  const { rows } = await pool.query(
    `WITH visible_threads AS (
       SELECT conversation.id, companies.name AS company, jobs.title AS job, ${seekerName} AS seeker,
         last.preview, COALESCE(last.created_at, conversation.created_at) AS "activityAt",
         COALESCE(last.id, 0) AS "lastMessageId", last.is_mine AS "isMine"
       FROM company_memberships AS membership
       JOIN recruitment_conversations AS conversation ON conversation.company_id = membership.company_id
       JOIN companies ON companies.id = conversation.company_id
       LEFT JOIN jobs ON jobs.id = conversation.job_id
       LEFT JOIN job_seeker_profiles AS profile ON profile.user_id = conversation.seeker_id
       LEFT JOIN LATERAL (
         SELECT message.id, message.created_at, message.sender_id = $1 AS is_mine,
           CASE WHEN char_length(message.body) > 160 THEN left(message.body, 159) || '…'
             ELSE message.body END AS preview
         FROM recruitment_messages AS message WHERE message.conversation_id = conversation.id
         ORDER BY message.created_at DESC, message.id DESC LIMIT 1
       ) AS last ON true
       WHERE membership.user_id = $1 AND ${recruiterMembership}
     )
     SELECT thread.*
     FROM visible_threads AS thread
     LEFT JOIN visible_threads AS cursor ON cursor.id = $2
     WHERE (cursor.id IS NULL OR (thread."activityAt", thread."lastMessageId", thread.id) <
       (cursor."activityAt", cursor."lastMessageId", cursor.id))
       AND strpos(lower(concat_ws(' ', thread.seeker, thread.company, thread.job)), lower($3)) > 0
     ORDER BY thread."activityAt" DESC, thread."lastMessageId" DESC, thread.id DESC LIMIT 26`,
    [actor.id, cursor, q.trim()]
  );
  res.json({ threads: rows.slice(0, 25), next: rows.length > 25 ? rows[24].id : null });
});

recruitment.get('/chat/promotion/:code/threads', async (req, res) => {
  const actor = res.locals.recruitmentUser;
  const { before = '' } = req.query;
  const cursor = before === '' ? null : positiveId(before);
  if (actor.role !== 'job_seeker') return res.status(403).json({ error: 'Riwayat ini tersedia untuk pemilik iklan.' });
  if (!validPromotionCode(req.params.code) || (before !== '' && !cursor)) {
    return res.status(400).json({ error: 'Iklan atau halaman percakapan tidak valid.' });
  }
  const { rows } = await pool.query(
    `SELECT thread.*
     FROM candidate_promotions AS promotion
     LEFT JOIN LATERAL (
       SELECT conversation.id, companies.name AS company, last.id AS "lastMessageId",
         last.preview, last."sentAt", last."isMine"
       FROM recruitment_conversations AS conversation
       JOIN companies ON companies.id = conversation.company_id
       JOIN LATERAL (
         SELECT message.id, CASE WHEN char_length(message.body) > 160
           THEN left(message.body, 159) || '…' ELSE message.body END AS preview,
           message.created_at AS "sentAt", message.sender_id = $1 AS "isMine"
         FROM recruitment_messages AS message WHERE message.conversation_id = conversation.id
         ORDER BY message.id DESC LIMIT 1
       ) AS last ON true
       WHERE conversation.seeker_id = promotion.user_id AND conversation.job_id IS NULL
         AND ($3::integer IS NULL OR last.id < $3)
       ORDER BY last.id DESC LIMIT 21
     ) AS thread ON true
     WHERE promotion.code = $2 AND promotion.user_id = $1
     ORDER BY thread."lastMessageId" DESC`,
    [actor.id, req.params.code, cursor]
  );
  if (!rows.length) return res.status(404).json({ error: 'Iklan Cari Kerja tidak ditemukan.' });
  const threads = rows[0].id ? rows.slice(0, 20) : [];
  res.json({ threads, next: rows.length > 20 ? threads[19].lastMessageId : null });
});

recruitment.get('/chat/promotion/:code', async (req, res) => {
  const actor = res.locals.recruitmentUser;
  const company = positiveId(req.query.companyId);
  if (actor.role !== 'employer') return res.status(403).json({ error: 'Riwayat ini tersedia untuk pemberi kerja.' });
  if (!company || !validPromotionCode(req.params.code)) {
    return res.status(400).json({ error: 'Pilih perusahaan dan iklan Cari Kerja yang valid.' });
  }
  const { rows: [entry] } = await pool.query(
    `SELECT conversation.id AS "threadId"
     FROM candidate_promotions AS promotion
     JOIN users ON users.id = promotion.user_id
     JOIN company_memberships AS membership ON membership.company_id = $2 AND membership.user_id = $1
     LEFT JOIN recruitment_conversations AS conversation ON conversation.company_id = membership.company_id
       AND conversation.seeker_id = promotion.user_id AND conversation.job_id IS NULL
     WHERE promotion.code = $3 AND ${promotionVisible} AND ${activeCandidate} AND ${recruiterMembership}`,
    [actor.id, company, req.params.code]
  );
  if (!entry) return res.status(404).json({ error: 'Percakapan tidak tersedia untuk perusahaan ini.' });
  res.json(entry);
});

recruitment.get('/chat/:threadId', readThread(false));

recruitment.post('/chat', async (req, res) => {
  const actor = res.locals.recruitmentUser;
  const { jobSlug = '', companyId = null, seekerId = null, promotionCode = null } = req.body ?? {};
  const seeker = actor.role === 'job_seeker';
  if (seeker ? typeof jobSlug !== 'string' || !jobSlug || jobSlug.length > 150 || jobSlug.includes('\0') :
      !validId(companyId) || (promotionCode === null ? !validId(seekerId) : seekerId !== null || !validPromotionCode(promotionCode))) {
    return res.status(400).json({ error: 'Pilih lowongan atau kandidat yang valid.' });
  }
  const query = seeker ? `
    SELECT jobs.company_id, $1::integer AS seeker_id, jobs.id AS job_id FROM jobs
    WHERE jobs.slug = $2 AND jobs.chat_enabled AND ${publicListing} AND ${availableRecruiter('jobs.company_id')}
    FOR SHARE OF jobs
  ` : `
    SELECT membership.company_id, users.id AS seeker_id, NULL::integer AS job_id
    FROM company_memberships AS membership
    JOIN users ON users.id = COALESCE($3::integer, (
      SELECT user_id FROM candidate_promotions AS promotion WHERE code = $4::uuid AND ${promotionVisible} AND promotion.chat_allowed
    )) AND users.active AND users.role = 'job_seeker' AND users.chat_suspended_at IS NULL
    WHERE membership.user_id = $1 AND membership.company_id = $2 AND ${recruiterMembership}
      AND ($4::uuid IS NOT NULL OR EXISTS (
        SELECT 1 FROM job_seeker_profiles WHERE user_id = users.id AND discoverable
      ))
  `;
  const { rows: [thread] } = await pool.query(
    `WITH sender AS (
       SELECT id FROM users WHERE id = $1 AND active AND chat_suspended_at IS NULL FOR SHARE
     ), target AS (${query}), created AS (
       INSERT INTO recruitment_conversations (company_id, seeker_id, job_id, created_by)
       SELECT company_id, seeker_id, job_id, sender.id FROM target CROSS JOIN sender ON CONFLICT DO NOTHING RETURNING id
     )
     SELECT target.*, (SELECT id FROM created) AS id FROM target CROSS JOIN sender`,
    seeker ? [actor.id, jobSlug] : [actor.id, companyId, seekerId, promotionCode]
  );
  if (!thread) return res.status(403).json({ error: 'Chat belum tersedia untuk pilihan ini.' });
  if (thread.id) return res.status(201).json({ id: thread.id });

  const { rows: [existing] } = await pool.query(
    'SELECT id FROM recruitment_conversations WHERE company_id = $1 AND seeker_id = $2 AND job_id IS NOT DISTINCT FROM $3',
    [thread.company_id, thread.seeker_id, thread.job_id]
  );
  if (!existing) return res.status(409).json({ error: 'Percakapan belum tersedia. Coba lagi.' });
  res.json(existing);
});

recruitment.post('/chat/:threadId/messages', async (req, res) => {
  const user = res.locals.recruitmentUser;
  const thread = positiveId(req.params.threadId);
  const { message } = req.body ?? {};
  if (!thread || typeof message !== 'string' || !message.trim() || message.length > 2000 || message.includes('\0')) {
    return res.status(400).json({ error: 'Isi pesan hingga 2.000 karakter.' });
  }
  const { rows: [result] } = await pool.query(
    `WITH allowed AS (
       SELECT conversation.id FROM recruitment_conversations AS conversation
       JOIN users AS seeker ON seeker.id = conversation.seeker_id AND seeker.active AND seeker.chat_suspended_at IS NULL
       JOIN users AS sender ON sender.id = $1 AND sender.active AND sender.chat_suspended_at IS NULL
       WHERE conversation.id = $3 AND ${chatAccess}
         AND ${availableRecruiter('conversation.company_id')}
       FOR SHARE OF sender, seeker
     ), sent AS (
       INSERT INTO recruitment_messages (conversation_id, sender_id, body)
       SELECT id, $1, $4 FROM allowed RETURNING id
     )
     SELECT id FROM sent`, [user.id, false, thread, message.trim()]
  );
  if (!result) return res.status(404).json({ error: 'Percakapan tidak tersedia atau peserta sudah tidak aktif.' });
  res.status(201).json(result);
});

chatAdmin.use(requireSuperAdmin);
chatAdmin.get('/', listThreads(true));
chatAdmin.get('/recent', async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT conversation.id, companies.name AS company, candidate.email AS seeker,
       creator.email AS initiator, reporter.email AS "lastSender", recent.body AS "lastMessage",
       COALESCE(recent.created_at, conversation.created_at) AS "lastActivityAt"
     FROM recruitment_conversations AS conversation JOIN companies ON companies.id = conversation.company_id
     JOIN users AS candidate ON candidate.id = conversation.seeker_id
     JOIN users AS creator ON creator.id = conversation.created_by
     LEFT JOIN LATERAL (
       SELECT body, created_at, sender_id FROM recruitment_messages WHERE conversation_id = conversation.id ORDER BY id DESC LIMIT 1
     ) AS recent ON true
     LEFT JOIN users AS reporter ON reporter.id = recent.sender_id
     ORDER BY COALESCE(recent.created_at, conversation.created_at) DESC, conversation.id DESC LIMIT 10`
  );
  console.info(JSON.stringify({ event: 'admin.chat.recent', actorId: res.locals.adminId }));
  res.json({ threads: rows });
});
chatAdmin.get('/:threadId', readThread(true));

chatAdmin.delete('/messages', async (req, res) => {
  const { through, userIds = null, confirmAll = false } = req.body ?? {};
  if (!validDate(through) || (userIds === null && confirmAll !== true) ||
      (userIds !== null && (!Array.isArray(userIds) || userIds.length === 0 || userIds.length > 100 ||
        userIds.some(id => !validId(id)) || new Set(userIds).size !== userIds.length))) {
    return res.status(400).json({ error: 'Pilih pengguna atau semua pengguna, serta tanggal batas yang valid.' });
  }
  const { rows: [result] } = await pool.query(
    `WITH removed AS (
       DELETE FROM recruitment_messages AS message USING recruitment_conversations AS conversation
       WHERE conversation.id = message.conversation_id
         AND message.created_at < (($1::date + 1)::timestamp AT TIME ZONE 'Asia/Jakarta')
         AND ($2::integer[] IS NULL OR conversation.seeker_id = ANY($2) OR conversation.created_by = ANY($2)
           OR EXISTS (SELECT FROM recruitment_messages AS participation
             WHERE participation.conversation_id = conversation.id AND participation.sender_id = ANY($2)))
       RETURNING message.id
     )
     INSERT INTO recruitment_chat_deletions (admin_id, user_ids, through_date, deleted_count)
     VALUES ($3, $2, $1, (SELECT count(*) FROM removed))
     RETURNING deleted_count AS deleted`, [through, userIds, res.locals.adminId]
  );
  res.json(result);
});
