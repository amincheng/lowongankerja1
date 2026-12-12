import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { Router } from 'express';
import { pool } from '../../database/pool.js';
import { validEmployerType } from '../companies/profile.js';

const deriveKey = promisify(scrypt);
const sessionCookie = 'lowongankerja1_session';
const sessionDuration = 8 * 60 * 60 * 1000;
const cookieOptions = {
  httpOnly: true,
  sameSite: 'strict',
  secure: process.env.COOKIE_SECURE === 'true',
  path: '/api/auth'
};
const invalidPasswordHash = '00000000000000000000000000000000:' + '00'.repeat(32);
const attemptWindow = 15 * 60 * 1000;
const attempts = new Map();
const signupAttempts = new Map();

setInterval(() => {
  const now = Date.now();
  for (const entries of [attempts, signupAttempts]) {
    for (const [ip, attempt] of entries) {
      if (attempt.until <= now) entries.delete(ip);
    }
  }
}, attemptWindow).unref();

function trackAttempt(entries, ip) {
  const now = Date.now();
  let attempt = entries.get(ip);
  if (!attempt || attempt.until <= now) {
    attempt = { count: 0, until: now + attemptWindow };
    entries.set(ip, attempt);
  }
  return attempt;
}

function loginAttempt(req, res) {
  const attempt = trackAttempt(attempts, req.ip);
  if (attempt.count >= 15) {
    res.set('Retry-After', String(Math.ceil((attempt.until - Date.now()) / 1000)));
    res.status(429).json({ error: 'Terlalu banyak percobaan masuk. Coba lagi nanti.' });
    return null;
  }
  attempt.count++;
  return attempt;
}

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const key = await deriveKey(password, salt, 32);
  return salt + ':' + key.toString('hex');
}

async function verifyPassword(password, stored) {
  const [salt, key] = stored.split(':');
  const actual = await deriveKey(password, salt, 32);
  return timingSafeEqual(actual, Buffer.from(key, 'hex'));
}

function digest(token) {
  return createHash('sha256').update(token).digest('hex');
}

function readSession(req) {
  const token = req.headers.cookie?.split(';').map(value => value.trim())
    .find(value => value.startsWith(sessionCookie + '='))?.slice(sessionCookie.length + 1);
  return token && /^[\da-f]{64}$/.test(token) ? digest(token) : null;
}

export async function sessionUser(req) {
  const tokenHash = readSession(req);
  if (!tokenHash) return null;

  const { rows: [user] } = await pool.query(
    `SELECT users.id, users.email, users.role FROM sessions JOIN users ON users.id = sessions.user_id
     WHERE sessions.token_hash = $1 AND sessions.expires_at > now() AND users.active`,
    [tokenHash]
  );
  return user ?? null;
}

export async function requireSuperAdmin(req, res, next) {
  const user = await sessionUser(req);
  if (!user) return res.status(401).json({ error: 'Masuk untuk membuka pengaturan admin.' });
  if (user.role !== 'super_admin') return res.status(403).json({ error: 'Pengaturan ini hanya tersedia untuk Super Admin.' });
  res.locals.adminId = user.id;
  next();
}

export const auth = Router();

auth.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

auth.post(['/register-employer', '/register-job-seeker'], async (req, res) => {
  const { email, password, employerProfile } = req.body ?? {};
  if (typeof email !== 'string' || email.length > 254 || email.includes('\0') ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof password !== 'string' || password.length < 12 || password.length > 256) {
    return res.status(400).json({ error: 'Gunakan email yang valid dan kata sandi minimal 12 karakter.' });
  }

  const role = req.path.toLowerCase().startsWith('/register-employer') ? 'employer' : 'job_seeker';
  const profile = role === 'employer' ? employerProfile : undefined;
  if (profile !== undefined && (!validEmployerType(profile?.employerType) ||
      typeof profile.name !== 'string' || !profile.name.trim() || profile.name.length > 120 || profile.name.includes('\0') ||
      typeof profile.industry !== 'string' || profile.industry.length > 120 || profile.industry.includes('\0'))) {
    return res.status(400).json({ error: 'Pilih jenis pemberi kerja dan isi nama profil yang valid.' });
  }
  const attempt = trackAttempt(signupAttempts, req.ip);
  if (attempt.count >= 5) {
    res.set('Retry-After', String(Math.ceil((attempt.until - Date.now()) / 1000)));
    return res.status(429).json({ error: 'Terlalu banyak percobaan daftar. Coba lagi nanti.' });
  }
  attempt.count++;

  const { rows: [user] } = await pool.query(
    `WITH created AS (
       INSERT INTO users (email, password_hash, role, active, activation_pending) VALUES ($1, $2, $3, false, true)
       ON CONFLICT (email) DO NOTHING RETURNING id, email
     ), profile AS (
       INSERT INTO companies (created_by, name, employer_type, industry)
       SELECT id, $4::text, $5, $6 FROM created WHERE $4 IS NOT NULL
       RETURNING id, created_by
     ), membership AS (
       INSERT INTO company_memberships (company_id, user_id, role)
       SELECT id, created_by, 'owner' FROM profile
     )
     SELECT email FROM created`,
    [email.trim().toLowerCase(), await hashPassword(password), role,
      profile?.name.trim() ?? null, profile?.employerType ?? 'company', profile?.industry.trim() ?? '']
  );
  if (!user) return res.status(409).json({ error: 'Email sudah terdaftar. Silakan masuk dengan akun tersebut.' });
  res.status(201).json({ email: user.email });
});

auth.post('/login', async (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || email.length > 254 || !email.trim() ||
      typeof password !== 'string' || !password || password.length > 256) {
    return res.status(400).json({ error: 'Isi email dan kata sandi yang valid.' });
  }

  const attempt = loginAttempt(req, res);
  if (!attempt) return;

  const { rows: [user] } = await pool.query(
    `SELECT users.id, email, role, active, activation_pending,
       employer_setups.user_id IS NOT NULL AS setup_pending,
       CASE WHEN employer_setups.user_id IS NULL THEN users.password_hash
            WHEN employer_setups.expires_at > now() THEN employer_setups.temporary_hash END AS password_hash
     FROM users LEFT JOIN employer_setups ON employer_setups.user_id = users.id WHERE email = $1`,
    [email.trim().toLowerCase()]
  );
  const valid = await verifyPassword(password, user?.password_hash ?? invalidPasswordHash);
  if (!user || !valid) return res.status(401).json({ error: 'Email atau kata sandi salah.' });
  attempt.count--;
  if (user.activation_pending) return res.status(403).json({ error: 'Akun masih menunggu aktivasi oleh pengelola situs.' });
  if (!user.active) return res.status(403).json({ error: 'Akun ini dinonaktifkan. Hubungi pengelola situs.' });
  if (user.setup_pending) return res.status(403).json({ setupRequired: true, error: 'Buat kata sandi baru untuk mengaktifkan akun pemberi kerja.' });

  const token = randomBytes(32).toString('hex');
  const { rowCount } = await pool.query(
    `WITH removed AS (
      DELETE FROM sessions WHERE expires_at <= now() OR token_hash = $4
    )
    INSERT INTO sessions (token_hash, user_id, expires_at)
    SELECT $1, id, $3 FROM users WHERE id = $2 AND active FOR SHARE`,
    [digest(token), user.id, new Date(Date.now() + sessionDuration), readSession(req)]
  );
  if (!rowCount) return res.status(403).json({ error: 'Akun ini dinonaktifkan. Hubungi pengelola situs.' });
  res.cookie(sessionCookie, token, { ...cookieOptions, maxAge: sessionDuration });
  res.json({ user: { email: user.email, role: user.role } });
});

auth.post('/setup-employer', async (req, res) => {
  const { email, temporaryPassword, password } = req.body ?? {};
  if (typeof email !== 'string' || email.length > 254 || !email.trim() || email.includes('\0') ||
      typeof temporaryPassword !== 'string' || !temporaryPassword || temporaryPassword.length > 256 ||
      typeof password !== 'string' || password.length < 12 || password.length > 256 || password === temporaryPassword) {
    return res.status(400).json({ error: 'Isi email dan buat kata sandi baru yang berbeda, minimal 12 karakter.' });
  }
  const attempt = loginAttempt(req, res);
  if (!attempt) return;
  const { rows: [user] } = await pool.query(
    `SELECT users.id, temporary_hash FROM users JOIN employer_setups ON user_id = users.id
     WHERE users.email = $1 AND users.role = 'employer' AND users.active AND expires_at > now()`, [email.trim().toLowerCase()]
  );
  const invalid = 'Email atau kata sandi sementara tidak valid atau sudah kedaluwarsa.';
  const valid = await verifyPassword(temporaryPassword, user?.temporary_hash ?? invalidPasswordHash);
  if (!user || !valid) return res.status(401).json({ error: invalid });

  const { rowCount } = await pool.query(
    `WITH account AS (
       SELECT id FROM users WHERE id = $1 AND active AND role = 'employer' FOR UPDATE
     ), consumed AS (
       DELETE FROM employer_setups USING account WHERE user_id = account.id AND temporary_hash = $2 AND expires_at > now()
       RETURNING user_id
     )
     UPDATE users SET password_hash = $3 FROM consumed WHERE users.id = consumed.user_id`,
    [user.id, user.temporary_hash, await hashPassword(password)]
  );
  if (!rowCount) return res.status(401).json({ error: invalid });
  attempt.count--;
  res.json({ email: email.trim().toLowerCase() });
});

auth.get('/session', async (req, res) => {
  const user = await sessionUser(req);
  res.json({ user: user ? { email: user.email, role: user.role } : null });
});

auth.delete('/session', async (req, res) => {
  const tokenHash = readSession(req);
  if (tokenHash) await pool.query('DELETE FROM sessions WHERE token_hash = $1', [tokenHash]);
  res.clearCookie(sessionCookie, cookieOptions);
  res.status(204).end();
});
