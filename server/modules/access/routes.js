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
     WHERE users.role = 'support' ORDER BY email`
  );
  res.json({ users: rows });
});

access.post('/support', async (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || email.length > 254 || email.includes('\0') ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof password !== 'string' || password.length < 12 || password.length > 256) {
    return res.status(400).json({ error: 'Gunakan email yang valid dan kata sandi minimal 12 karakter.' });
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
     SELECT id, $2 FROM users WHERE id = $1 AND role = 'support'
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
