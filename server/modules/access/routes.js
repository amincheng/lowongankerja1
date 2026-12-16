import { Router } from 'express';
import { pool } from '../../database/pool.js';
import { hashPassword, requireSuperAdmin } from '../auth/routes.js';
import { positiveId, supportPermissions, validPermissions } from './policy.js';

export const access = Router();

access.use(requireSuperAdmin);

access.get('/support', async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT users.id, email, COALESCE(support_access.permissions, '{}') AS permissions
     FROM users LEFT JOIN support_access ON support_access.user_id = users.id
     WHERE users.role = 'support' AND users.archived_at IS NULL ORDER BY email`
  );
  res.json({ users: rows });
});

access.post('/support', async (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || email.length > 254 || email.includes('\0') ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof password !== 'string' || password.length < 6 || password.length > 256) {
    return res.status(400).json({ error: 'Gunakan email yang valid dan kata sandi minimal 6 karakter.' });
  }

  const { rows: [user] } = await pool.query(
    `WITH created AS (
       INSERT INTO users (email, password_hash, role) VALUES ($1, $2, 'support')
       ON CONFLICT (email) DO NOTHING RETURNING id, email
     ), access_settings AS (
       INSERT INTO support_access (user_id, permissions)
       SELECT id, '{}' FROM created RETURNING user_id, permissions
     )
     SELECT created.id, created.email, access_settings.permissions
     FROM created JOIN access_settings ON access_settings.user_id = created.id`,
    [email.trim().toLowerCase(), await hashPassword(password)]
  );
  if (!user) return res.status(409).json({ error: 'Email ini sudah digunakan.' });
  res.status(201).json({ user });
});

access.put('/support/:userId', async (req, res) => {
  const userId = positiveId(req.params.userId);
  const { permissions } = req.body ?? {};
  if (!userId || !validPermissions(permissions, supportPermissions)) {
    return res.status(400).json({ error: 'Periksa akun dan daftar izin User Support.' });
  }

  const { rows: [updated] } = await pool.query(
    `INSERT INTO support_access (user_id, permissions)
     SELECT id, $2 FROM users WHERE id = $1 AND role = 'support' AND archived_at IS NULL
     ON CONFLICT (user_id) DO UPDATE SET permissions = EXCLUDED.permissions
     RETURNING permissions`,
    [userId, permissions]
  );
  if (!updated) return res.status(404).json({ error: 'Akun User Support tidak ditemukan.' });
  res.json(updated);
});

access.get('/memberships', async (req, res) => {
  const { q = '', status = '', offset = '0' } = req.query;
  if (typeof q !== 'string' || q.length > 120 || q.includes('\0') ||
      !['', 'pending', 'active', 'inactive'].includes(status) ||
      typeof offset !== 'string' || !/^\d{1,7}$/.test(offset)) {
    return res.status(400).json({ error: 'Filter keanggotaan tidak valid.' });
  }
  const { rows } = await pool.query(
    `SELECT memberships.company_id AS "companyId", memberships.user_id AS "userId",
      companies.name AS company, users.email, memberships.role, memberships.status
     FROM company_memberships AS memberships
     JOIN companies ON companies.id = memberships.company_id
     JOIN users ON users.id = memberships.user_id
     WHERE ($2 = '' OR memberships.status = $2)
       AND strpos(lower(concat_ws(' ', companies.name, users.email)), lower($1)) > 0
     ORDER BY CASE memberships.status WHEN 'pending' THEN 0 WHEN 'inactive' THEN 1 ELSE 2 END,
       companies.name, users.email, memberships.company_id, memberships.user_id
     LIMIT 26 OFFSET $3`,
    [q.trim(), status, Number(offset)]
  );
  res.json({ memberships: rows.slice(0, 25), hasNext: rows.length > 25 });
});

access.put('/memberships/:companyId/:userId', async (req, res) => {
  const companyId = positiveId(req.params.companyId);
  const userId = positiveId(req.params.userId);
  const { status } = req.body ?? {};
  if (!companyId || !userId || !['active', 'inactive'].includes(status)) {
    return res.status(400).json({ error: 'Status keanggotaan tidak valid.' });
  }
  const { rows: [updated] } = await pool.query(
    `UPDATE company_memberships SET status = $3 WHERE company_id = $1 AND user_id = $2
     RETURNING status`,
    [companyId, userId, status]
  );
  if (!updated) return res.status(404).json({ error: 'Keanggotaan tidak ditemukan.' });
  res.json(updated);
});

access.get('/users', async (req, res) => {
  const { q = '', role = '', before = '', archived = '0' } = req.query;
  const cursor = before ? positiveId(before) : null;
  if (typeof q !== 'string' || q.length > 120 || q.includes('\0') ||
      !['', 'super_admin', 'job_seeker', 'employer', 'support'].includes(role) ||
      !['0', '1'].includes(archived) || (before && !cursor)) {
    return res.status(400).json({ error: 'Filter akun tidak valid.' });
  }
  const { rows } = await pool.query(
    `SELECT id, email, role, active, activation_pending AS "activationPending",
       registered_at AS "registeredAt", activated_at AS "activatedAt",
       (email_activation_hash IS NOT NULL OR (role='employer' AND activation_pending AND email_verified_at IS NULL)) AS "emailPending",
       id = $4 AS "isSelf",
       chat_suspended_at IS NULL AS "chatEnabled", archived_at IS NOT NULL AS archived FROM users
     WHERE (archived_at IS NOT NULL) = $5 AND strpos(email, lower($1)) > 0 AND ($2 = '' OR role = $2) AND ($3::integer IS NULL OR (COALESCE(registered_at, '-infinity'), id) <
       (COALESCE((SELECT registered_at FROM users WHERE id = $3), '-infinity'), $3))
     ORDER BY registered_at DESC NULLS LAST, id DESC LIMIT 26`,
    [q.trim(), role, cursor, res.locals.adminId, archived === '1']
  );
  res.json({ users: rows.slice(0, 25), next: rows.length > 25 ? rows[24].id : null });
});

access.put('/users/:userId/status', async (req, res) => {
  const userId = positiveId(req.params.userId);
  const { active } = req.body ?? {};
  if (!userId || typeof active !== 'boolean') return res.status(400).json({ error: 'Status akun tidak valid.' });
  if (userId === res.locals.adminId && !active) {
    return res.status(409).json({ error: 'Minta Super Admin lain untuk menonaktifkan akun Anda.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(138214, 3)');
    const { rows: [admin] } = await client.query(
      "SELECT id FROM users WHERE id = $1 AND role = 'super_admin' AND active", [res.locals.adminId]
    );
    if (!admin) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'Akses Super Admin tidak aktif.' });
    }
    const { rows: [user] } = await client.query(
      `UPDATE users SET active = $2, activation_pending = false
       WHERE id = $1 AND archived_at IS NULL AND email_activation_hash IS NULL
         AND (role <> 'employer' OR NOT activation_pending OR email_verified_at IS NOT NULL)
       RETURNING id, active`, [userId, active]
    );
    if (!user) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Akun tidak ditemukan.' });
    }
    if (!active) await client.query('DELETE FROM sessions WHERE user_id = $1', [userId]);
    await client.query('COMMIT');
    res.json({ user });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
});

access.delete('/users/:userId', async (req, res) => {
  const userId = positiveId(req.params.userId);
  const { confirmEmail } = req.body ?? {};
  if (!userId || typeof confirmEmail !== 'string' || !confirmEmail.trim() || confirmEmail.length > 254 || confirmEmail.includes('\0')) {
    return res.status(400).json({ error: 'Isi email akun untuk mengonfirmasi penghapusan permanen.' });
  }
  const { rows: [result] } = await pool.query(
    'SELECT outcome, files_queued FROM purge_user_account($1, $2, $3)',
    [res.locals.adminId, userId, confirmEmail.trim().toLowerCase()]
  );
  if (result.outcome === 'forbidden') return res.status(403).json({ error: 'Akun Super Admin yang digunakan tidak dapat dihapus sendiri.' });
  if (result.outcome === 'not-found') return res.status(404).json({ error: 'Akun tidak ditemukan.' });
  if (result.outcome === 'mismatch') return res.status(409).json({ error: 'Email konfirmasi tidak cocok.' });
  if (result.outcome === 'needs-owner') return res.status(409).json({ error: 'Akun masih menjadi kepala tim terakhir di sebuah perusahaan. Tetapkan kepala tim lain di profil perusahaan terlebih dahulu.' });
  res.json({ id: userId, filesQueued: result.files_queued });
});

access.put('/users/:userId/chat-status', async (req, res) => {
  const userId = positiveId(req.params.userId);
  const { enabled } = req.body ?? {};
  if (!userId || typeof enabled !== 'boolean') return res.status(400).json({ error: 'Status chat tidak valid.' });
  const { rows: [user] } = await pool.query(
    `UPDATE users SET chat_suspended_at = CASE WHEN $2 THEN NULL ELSE COALESCE(chat_suspended_at, now()) END
     WHERE id = $1 AND role IN ('employer', 'job_seeker') AND archived_at IS NULL
     RETURNING id, chat_suspended_at IS NULL AS "chatEnabled"`, [userId, enabled]
  );
  if (!user) return res.status(404).json({ error: 'Akun pengguna chat tidak ditemukan.' });
  res.json({ user });
});
