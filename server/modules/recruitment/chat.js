import { Router } from 'express';
import { pool } from '../../database/pool.js';
import { positiveId } from '../access/policy.js';
import { requireSuperAdmin, sessionUser } from '../auth/routes.js';
import { recruiterMembership, validDate, validId } from './rules.js';
import { publicListing } from '../job-packages/credits.js';

export const recruitment = Router();
export const chatAdmin = Router();

const chatAccess = `($2 OR conversation.seeker_id = $1 OR EXISTS (
  SELECT FROM company_memberships AS membership WHERE membership.company_id = conversation.company_id
    AND membership.user_id = $1 AND ${recruiterMembership}
))`;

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
         COALESCE(profile.full_name, 'Pencari kerja') AS seeker,
         CASE WHEN $2 THEN users.email END AS email, conversation.created_at AS "createdAt"
       FROM recruitment_conversations AS conversation JOIN companies ON companies.id = conversation.company_id
       JOIN users ON users.id = conversation.seeker_id
       LEFT JOIN jobs ON jobs.id = conversation.job_id
       LEFT JOIN job_seeker_profiles AS profile ON profile.user_id = conversation.seeker_id
       WHERE ${chatAccess}
         AND ($4::integer IS NULL OR conversation.id < $4)
         AND strpos(lower(concat_ws(' ', companies.name, jobs.title, profile.full_name, CASE WHEN $2 THEN users.email END)), lower($3)) > 0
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
           COALESCE(profile.full_name, 'Pencari kerja') AS seeker
         FROM recruitment_conversations AS conversation JOIN companies ON companies.id = conversation.company_id
         LEFT JOIN jobs ON jobs.id = conversation.job_id
         LEFT JOIN job_seeker_profiles AS profile ON profile.user_id = conversation.seeker_id
         WHERE conversation.id = $3 AND ${chatAccess}
       ), page AS (
         SELECT message.id, message.body, message.created_at AS "createdAt", message.sender_id = $1 AS "isMine",
           CASE WHEN $2 THEN users.email WHEN message.sender_id = allowed.seeker_id THEN allowed.seeker ELSE allowed.company END AS sender
         FROM allowed JOIN recruitment_messages AS message ON message.conversation_id = allowed.id
         JOIN users ON users.id = message.sender_id
         WHERE ($4::integer IS NULL OR message.id < $4)
         ORDER BY message.id DESC LIMIT 51
       )
       SELECT allowed.id, company, job, seeker, COALESCE((SELECT json_agg(page ORDER BY id DESC) FROM page), '[]') AS messages
       FROM allowed`,
      [admin ? res.locals.adminId : res.locals.recruitmentUser.id, admin, thread, cursor]
    );
    if (!result) return res.status(404).json({ error: 'Percakapan tidak ditemukan.' });
    const { messages, ...conversation } = result;
    res.json({ ...conversation, messages: messages.slice(0, 50).reverse(), next: messages.length > 50 ? messages[49].id : null });
  };
}

const activeCompanyRecruiter = `EXISTS (
  SELECT FROM company_memberships AS membership JOIN users ON users.id = membership.user_id AND users.active
  WHERE membership.company_id = jobs.company_id AND ${recruiterMembership}
)`;

recruitment.get('/chat', listThreads(false));
recruitment.get('/chat/:threadId', readThread(false));

recruitment.post('/chat', async (req, res) => {
  const actor = res.locals.recruitmentUser;
  const { jobSlug = '', companyId = null, seekerId = null } = req.body ?? {};
  const seeker = actor.role === 'job_seeker';
  if (seeker ? typeof jobSlug !== 'string' || !jobSlug || jobSlug.length > 150 || jobSlug.includes('\0') :
      !validId(companyId) || !validId(seekerId)) {
    return res.status(400).json({ error: 'Pilih lowongan atau kandidat yang valid.' });
  }
  const query = seeker ? `
    SELECT jobs.company_id, $1::integer AS seeker_id, jobs.id AS job_id FROM jobs
    WHERE jobs.slug = $2 AND jobs.chat_enabled AND ${publicListing} AND ${activeCompanyRecruiter}
    FOR SHARE OF jobs
  ` : `
    SELECT membership.company_id, profile.user_id AS seeker_id, NULL::integer AS job_id
    FROM company_memberships AS membership
    JOIN job_seeker_profiles AS profile ON profile.user_id = $3 AND profile.discoverable
    JOIN users ON users.id = profile.user_id AND users.active AND users.role = 'job_seeker'
    WHERE membership.user_id = $1 AND membership.company_id = $2 AND ${recruiterMembership}
  `;
  const { rows: [thread] } = await pool.query(
    `WITH target AS (${query}), created AS (
       INSERT INTO recruitment_conversations (company_id, seeker_id, job_id, created_by)
       SELECT company_id, seeker_id, job_id, $1 FROM target ON CONFLICT DO NOTHING RETURNING id
     )
     SELECT target.*, (SELECT id FROM created) AS id FROM target`,
    seeker ? [actor.id, jobSlug] : [actor.id, companyId, seekerId]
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
       JOIN users AS seeker ON seeker.id = conversation.seeker_id AND seeker.active
       WHERE conversation.id = $3 AND ${chatAccess}
         AND EXISTS (SELECT FROM users WHERE id = $1 AND active)
         AND EXISTS (SELECT FROM company_memberships AS membership JOIN users ON users.id = membership.user_id AND users.active
           WHERE membership.company_id = conversation.company_id AND ${recruiterMembership})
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
