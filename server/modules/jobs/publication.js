import { Router } from 'express';
import { pool } from '../../database/pool.js';
import { positiveId } from '../access/policy.js';
import { sessionUser } from '../auth/routes.js';

export const employerPublication = Router();
export const websiteManagement = Router();

const statuses = ['active', 'employer_inactive', 'admin_inactive', 'reactivation_requested'];
const transitions = {
  employer: {
    deactivate: { from: ['active'], to: 'employer_inactive' },
    activate: { from: ['employer_inactive'], to: 'active' },
    request: { from: ['admin_inactive'], to: 'reactivation_requested' }
  },
  website: {
    deactivate: { from: ['active', 'employer_inactive', 'reactivation_requested'], to: 'admin_inactive' },
    activate: { from: ['admin_inactive', 'reactivation_requested'], to: 'active' }
  }
};

const companyPermission = `EXISTS (
  SELECT FROM company_memberships WHERE company_id = jobs.company_id AND user_id = $1
    AND status = 'active' AND (role = 'owner' OR 'publish_jobs' = ANY(permissions))
  FOR SHARE
)`;

export function requireWebsitePermission(permission) {
  return async (req, res, next) => {
    const user = await sessionUser(req);
    if (!user) return res.status(401).json({ error: 'Masuk untuk membuka pengelolaan situs.' });
    res.locals.websiteUser = user;
    if (user.role === 'super_admin') return next();
    if (user.role === 'support') {
      const { rows: [allowed] } = await pool.query(
        'SELECT $2 = ANY(permissions) AS allowed FROM support_access WHERE user_id = $1', [user.id, permission]
      );
      if (allowed?.allowed) return next();
    }
    res.status(403).json({ error: 'Anda belum memiliki izin pengelolaan ini.' });
  };
}

function listJobs(website) {
  return async (req, res) => {
    const { q = '', status = '', before = '' } = req.query;
    const cursor = before === '' ? null : positiveId(before);
    if (typeof q !== 'string' || q.length > 120 || q.includes('\0') ||
        (status !== '' && !statuses.includes(status)) || (before !== '' && !cursor)) {
      return res.status(400).json({ error: 'Filter lowongan tidak valid.' });
    }
    const { rows } = await pool.query(
      `SELECT jobs.id, jobs.title, COALESCE(NULLIF(companies.name, ''), jobs.company) AS company,
         jobs.company_id AS "companyId", publication_status AS status, publication_updated_at AS "updatedAt",
         listing_expires_at AS "listingExpiresAt", premium_until AS "premiumUntil",
         COALESCE(listing_expires_at <= now(), false) AS expired,
         COALESCE(premium_until > now(), false) AS premium
       FROM jobs LEFT JOIN companies ON companies.id = jobs.company_id
       WHERE ($1::integer IS NULL OR ${companyPermission})
         AND ($2 = '' OR publication_status = $2)
         AND strpos(lower(concat_ws(' ', jobs.title, companies.name, jobs.company)), lower($3)) > 0
         AND ($4::integer IS NULL OR jobs.id < $4)
       ORDER BY jobs.id DESC LIMIT 26`,
      [website ? null : res.locals.employerId, status, q.trim(), cursor]
    );
    res.json({ jobs: rows.slice(0, 25), next: rows.length > 25 ? rows[24].id : null });
  };
}

function changeStatus(website) {
  return async (req, res) => {
    const id = positiveId(req.params.jobId);
    const { action } = req.body ?? {};
    const actions = transitions[website ? 'website' : 'employer'];
    const transition = typeof action === 'string' && Object.hasOwn(actions, action) ? actions[action] : null;
    if (!id || !transition) return res.status(400).json({ error: 'Tindakan lowongan tidak valid.' });

    const { rows: [result] } = await pool.query(
      `WITH allowed AS (
         SELECT jobs.id FROM jobs WHERE jobs.id = $2 AND ($1::integer IS NULL OR ${companyPermission})
       ), updated AS (
         UPDATE jobs SET publication_status = $3, publication_updated_at = clock_timestamp()
         FROM allowed WHERE jobs.id = allowed.id AND jobs.publication_status = ANY($4::text[])
           AND ($3 <> 'active' OR jobs.listing_expires_at IS NULL OR jobs.listing_expires_at > now())
         RETURNING jobs.publication_status AS status
       )
       SELECT EXISTS (SELECT FROM allowed) AS allowed, (SELECT status FROM updated) AS status`,
      [website ? null : res.locals.employerId, id, transition.to, transition.from]
    );
    if (!result.allowed) return res.status(404).json({ error: 'Lowongan tidak tersedia untuk akun ini.' });
    if (!result.status) return res.status(409).json({ error: 'Tindakan tidak tersedia untuk status lowongan ini. Muat ulang daftar.' });
    res.json({ id, status: result.status });
  };
}

employerPublication.get('/', listJobs(false));
employerPublication.put('/:jobId', changeStatus(false));

websiteManagement.get('/jobs', requireWebsitePermission('manage_job_publication'), listJobs(true));
websiteManagement.put('/jobs/:jobId', requireWebsitePermission('manage_job_publication'), changeStatus(true));

websiteManagement.get('/pending-users', requireWebsitePermission('activate_users'), async (req, res) => {
  const { before = '' } = req.query;
  const cursor = before === '' ? null : positiveId(before);
  if (before !== '' && !cursor) return res.status(400).json({ error: 'Halaman akun tidak valid.' });
  const { rows } = await pool.query(
    `SELECT id, email, role FROM users
     WHERE NOT active AND activation_pending AND role IN ('job_seeker', 'employer')
       AND ($1::integer IS NULL OR id < $1) ORDER BY id DESC LIMIT 26`, [cursor]
  );
  res.json({ users: rows.slice(0, 25), next: rows.length > 25 ? rows[24].id : null });
});

websiteManagement.put('/pending-users/:userId', requireWebsitePermission('activate_users'), async (req, res) => {
  const id = positiveId(req.params.userId);
  if (!id) return res.status(400).json({ error: 'Akun tidak valid.' });
  const { rowCount } = await pool.query(
    `UPDATE users SET active = true, activation_pending = false
     WHERE id = $1 AND NOT active AND activation_pending AND role IN ('job_seeker', 'employer')`, [id]
  );
  if (!rowCount) return res.status(409).json({ error: 'Akun ini sudah tidak menunggu aktivasi.' });
  res.json({ id, active: true });
});
