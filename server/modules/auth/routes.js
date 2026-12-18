import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { mailConfig } from '../email/settings.js';
import { normalizeEmail, sendActivationEmail } from '../staff-posting/mail.js';
import { consumeCaptcha, issueCaptcha } from './captcha.js';
import { isCorporateEmail, isDisposableEmail } from './disposable-email.js';
import { Router } from 'express';
import { pool } from '../../database/pool.js';
import { validEmployerType } from '../companies/profile.js';
import { normalizeIndonesianMobile } from '../../indonesian-mobile.js';
import { domicileCountryName } from '../../country-codes.js';
import { normalizePromotionWhatsApp } from '../promotions/validation.js';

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
const captchaRequests = new Map();
const registrationActivation = process.env.REGISTRATION_ACTIVATION_MODE ?? 'email';
if (!['email', 'admin'].includes(registrationActivation)) {
  throw new Error('REGISTRATION_ACTIVATION_MODE must be email or admin.');
}

setInterval(() => {
  const now = Date.now();
  for (const entries of [attempts, signupAttempts, captchaRequests]) {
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

export async function verifyPassword(password, stored) {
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

const mailUnavailable = 'Pengiriman email aktivasi belum tersedia. Coba lagi nanti.';

async function deliverActivation(config, email, token, fromPromotion, requiresAdminApproval) {
  try {
    await sendActivationEmail(config, email, token, fromPromotion, requiresAdminApproval);
    return true;
  } catch (error) {
    console.error('Pengiriman aktivasi gagal', error.code ?? 'SMTP');
    return false;
  }
}

function verifyCaptcha(req, res) {
  if (consumeCaptcha(req.ip, req.body)) return true;
  res.status(400).json({ error: 'CAPTCHA salah atau kedaluwarsa. Masukkan angka pada gambar baru.' });
  return false;
}

auth.post(['/register-employer', '/register-job-seeker'], async (req, res) => {
  const { email: submittedEmail, password, employerProfile, seekerProfile, registrationSource } = req.body ?? {};
  const email = typeof submittedEmail === 'string' && submittedEmail.length <= 254 ? normalizeEmail(submittedEmail) : null;
  if (!email ||
      typeof password !== 'string' || password.length < 6 || password.length > 256) {
    return res.status(400).json({ error: 'Gunakan email yang valid dan kata sandi minimal 6 karakter.' });
  }

  if (!verifyCaptcha(req, res)) return;
  if (isDisposableEmail(email)) {
    return res.status(400).json({ error: 'Email sementara tidak dapat digunakan. Gunakan alamat email permanen yang dapat Anda akses.' });
  }
  const role = req.path.toLowerCase().startsWith('/register-employer') ? 'employer' : 'job_seeker';
  const fromPromotion = registrationSource === 'promotion' && role === 'job_seeker';
  if (registrationSource !== undefined && (!fromPromotion || !seekerProfile)) {
    return res.status(400).json({ error: 'Periksa alur dan data pendaftaran.' });
  }
  const requiresAdminApproval = role === 'employer' && !isCorporateEmail(email);
  const needsEmail = role === 'employer' || fromPromotion || registrationActivation === 'email';
  const config = needsEmail ? await mailConfig() : null;
  if (needsEmail && !config) return res.status(503).json({ error: mailUnavailable });
  const token = needsEmail ? randomBytes(32).toString('hex') : null;
  const profile = role === 'employer' ? employerProfile : undefined;
  const seeker = role === 'job_seeker' ? seekerProfile : undefined;
  if (profile !== undefined && (!validEmployerType(profile?.employerType) ||
      typeof profile.name !== 'string' || !profile.name.trim() || profile.name.length > 120 || profile.name.includes('\0') ||
      typeof profile.industry !== 'string' || profile.industry.length > 120 || profile.industry.includes('\0'))) {
    return res.status(400).json({ error: 'Pilih jenis pemberi kerja dan isi nama profil yang valid.' });
  }
  let whatsapp = null;
  if (seeker !== undefined) {
    const country = seeker?.countryCode;
    if (typeof country !== 'string' || !/^[A-Z]{2}$/.test(country) ||
        typeof seeker?.name !== 'string' || !seeker.name.trim() || seeker.name.length > 100 || seeker.name.includes('\0')) {
      return res.status(400).json({ error: 'Isi nama lengkap dan pilih negara.' });
    }
    whatsapp = country === 'ID' ? normalizeIndonesianMobile(seeker.whatsapp) :
      (typeof seeker.whatsapp === 'string' && seeker.whatsapp.trim().startsWith('+') && normalizePromotionWhatsApp(seeker.whatsapp));
    if (!whatsapp) return res.status(400).json({ error: country === 'ID' ?
      'Gunakan nomor WhatsApp Indonesia seperti 081234567890.' : 'Gunakan tanda + diikuti kode negara dan nomor WhatsApp.' });
  }
  const attempt = trackAttempt(signupAttempts, req.ip);
  if (attempt.count >= 5) {
    res.set('Retry-After', String(Math.ceil((attempt.until - Date.now()) / 1000)));
    return res.status(429).json({ error: 'Terlalu banyak percobaan daftar. Coba lagi nanti.' });
  }
  attempt.count++;
  if (seeker && !domicileCountryName(seeker.countryCode) &&
      !(await pool.query('SELECT 1 FROM countries WHERE code = $1', [seeker.countryCode])).rowCount) {
    return res.status(400).json({ error: 'Pilih negara dari daftar yang tersedia.' });
  }

  const { rows: [user] } = await pool.query(
    `WITH created AS (
       INSERT INTO users (email, password_hash, role, active, activation_pending, email_activation_hash, email_activation_sent_at, email_activation_promotion)
       VALUES ($1, $2, $3, false, true, $10, CASE WHEN $10::text IS NOT NULL THEN now() END, $11)
       ON CONFLICT (email) DO NOTHING RETURNING id, email
     ), profile AS (
       INSERT INTO companies (created_by, name, employer_type, industry)
       SELECT id, $4::text, $5, $6 FROM created WHERE $4 IS NOT NULL
       RETURNING id, created_by
     ), membership AS (
       INSERT INTO company_memberships (company_id, user_id, role)
       SELECT id, created_by, 'owner' FROM profile
     ), candidate_profile AS (
       INSERT INTO job_seeker_profiles (user_id, full_name, whatsapp, signup_country_code)
       SELECT id, $7, $8, $9 FROM created WHERE $7::text IS NOT NULL
     )
     SELECT email FROM created`,
    [email, await hashPassword(password), role,
      profile?.name.trim() ?? null, profile?.employerType ?? 'company', profile?.industry.trim() ?? '',
      seeker?.name.trim() ?? null, whatsapp, seeker?.countryCode ?? null, token && digest(token), fromPromotion]
  );
  if (!user) return res.status(409).json({ error: 'Email sudah terdaftar. Silakan masuk dengan akun tersebut.' });
  res.status(201).json({ email: user.email, activation: needsEmail ? 'email' : 'admin',
    sent: needsEmail && await deliverActivation(config, user.email, token, fromPromotion, requiresAdminApproval) });
});

auth.post('/activate-email', async (req, res) => {
  const token = req.body?.token;
  const invalid = 'Tautan aktivasi tidak valid, sudah dipakai, atau kedaluwarsa. Silakan masuk untuk meminta tautan baru.';
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) return res.status(400).json({ error: invalid });
  const tokenHash = digest(token);
  const pendingToken = `email_activation_hash = $1 AND email_activation_sent_at > now() - interval '24 hours'
    AND activation_pending AND NOT active AND archived_at IS NULL`;
  const { rows: [account] } = await pool.query(`SELECT email, role FROM users WHERE ${pendingToken}`, [tokenHash]);
  if (!account) return res.status(400).json({ error: invalid });
  const adminApprovalRequired = account.role === 'employer' && !isCorporateEmail(account.email);
  const { rows: [user] } = await pool.query(
    `UPDATE users SET active = NOT $2::boolean, activation_pending = $2::boolean, email_verified_at = now(),
       email_activation_hash = NULL, email_activation_sent_at = NULL, email_activation_promotion = false
     WHERE ${pendingToken} AND email = $3 AND role = $4
     RETURNING email`, [tokenHash, adminApprovalRequired, account.email, account.role]
  );
  if (!user) return res.status(400).json({ error: invalid });
  res.json({ ...user, adminApprovalRequired });
});

auth.get('/captcha', async (req, res) => {
  const limit = trackAttempt(captchaRequests, req.ip);
  if (limit.count >= 60) {
    res.set('Retry-After', String(Math.ceil((limit.until - Date.now()) / 1000)));
    return res.status(429).json({ error: 'Terlalu banyak permintaan CAPTCHA. Coba lagi nanti.' });
  }
  limit.count++;
  res.json(await issueCaptcha(req.ip));
});

auth.post(['/login', '/resend-activation'], async (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || email.length > 254 || !email.trim() ||
      typeof password !== 'string' || !password || password.length > 256) {
    return res.status(400).json({ error: 'Isi email dan kata sandi yang valid.' });
  }

  if (!verifyCaptcha(req, res)) return;
  const attempt = loginAttempt(req, res);
  if (!attempt) return;

  const { rows: [user] } = await pool.query(
    `SELECT users.id, email, role, active, activation_pending, email_verified_at, email_activation_hash, email_activation_promotion,
       employer_setups.user_id IS NOT NULL AS setup_pending,
       CASE WHEN employer_setups.user_id IS NULL THEN users.password_hash
            WHEN employer_setups.expires_at > now() THEN employer_setups.temporary_hash END AS password_hash
     FROM users LEFT JOIN employer_setups ON employer_setups.user_id = users.id WHERE email = $1`,
    [email.trim().toLowerCase()]
  );
  const valid = await verifyPassword(password, user?.password_hash ?? invalidPasswordHash);
  if (!user || !valid) return res.status(401).json({ error: 'Email atau kata sandi salah.' });
  attempt.count--;
  const resend = req.path.toLowerCase().startsWith('/resend-activation');
  const employer = user.role === 'employer';
  const corporate = employer && isCorporateEmail(user.email);
  if (user.activation_pending && (user.email_activation_hash || (employer && !user.email_verified_at))) {
    if (!resend) return res.status(403).json({ activationRequired: true, error: 'Aktifkan akun melalui tautan di email Anda.' });
    const config = await mailConfig();
    if (!config) return res.status(503).json({ error: mailUnavailable });
    const token = randomBytes(32).toString('hex');
    const { rowCount } = await pool.query(
      `UPDATE users SET email_activation_hash = $2, email_activation_sent_at = now()
       WHERE id = $1 AND activation_pending AND NOT active AND archived_at IS NULL
         AND (role <> 'employer' OR email_verified_at IS NULL)
         AND email_activation_hash IS NOT DISTINCT FROM $3
         AND (email_activation_sent_at IS NULL OR email_activation_sent_at <= now() - interval '1 minute')`,
      [user.id, digest(token), user.email_activation_hash]
    );
    if (!rowCount) return res.status(429).json({ error: 'Tunggu satu menit sebelum meminta tautan baru.' });
    return res.json({ email: user.email,
      sent: await deliverActivation(config, user.email, token, user.email_activation_promotion, employer && !corporate) });
  }
  if (resend) return res.status(409).json({ error: 'Akun ini tidak memerlukan aktivasi email. Silakan masuk.' });
  if (corporate && user.activation_pending && user.email_verified_at) {
    const { rows: [activated] } = await pool.query(
      `UPDATE users SET active = true, activation_pending = false
       WHERE id = $1 AND role = 'employer' AND email = $2 AND activation_pending AND NOT active
         AND email_verified_at IS NOT NULL AND email_activation_hash IS NULL AND archived_at IS NULL
       RETURNING active, activation_pending`, [user.id, user.email]
    );
    if (activated) Object.assign(user, activated);
  }
  if (user.activation_pending) return res.status(403).json({ error: 'Akun masih menunggu aktivasi oleh pengelola situs.' });
  if (!user.active) return res.status(403).json({ error: 'Akun ini dinonaktifkan. Hubungi pengelola situs.' });
  if (user.setup_pending) return res.status(403).json({ setupRequired: true, error: 'Buat kata sandi baru untuk mengaktifkan akun pemberi kerja.' });

  const token = randomBytes(32).toString('hex');
  const { rowCount } = await pool.query(
    `WITH removed AS (
      DELETE FROM sessions WHERE expires_at <= now() OR token_hash = $4
    )
    INSERT INTO sessions (token_hash, user_id, expires_at)
    SELECT $1, id, $3 FROM users WHERE id = $2 AND active AND password_hash = $5 FOR SHARE`,
    [digest(token), user.id, new Date(Date.now() + sessionDuration), readSession(req), user.password_hash]
  );
  if (!rowCount) return res.status(403).json({ error: 'Akses akun berubah saat masuk. Silakan coba lagi.' });
  res.cookie(sessionCookie, token, { ...cookieOptions, maxAge: sessionDuration });
  res.json({ user: { email: user.email, role: user.role } });
});

auth.post('/setup-employer', async (req, res) => {
  const { email, temporaryPassword, password } = req.body ?? {};
  if (typeof email !== 'string' || email.length > 254 || !email.trim() || email.includes('\0') ||
      typeof temporaryPassword !== 'string' || !temporaryPassword || temporaryPassword.length > 256 ||
      typeof password !== 'string' || password.length < 6 || password.length > 256 || password === temporaryPassword) {
    return res.status(400).json({ error: 'Isi email dan buat kata sandi baru yang berbeda, minimal 6 karakter.' });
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

auth.put('/password', async (req, res) => {
  const user = await sessionUser(req);
  if (!user) return res.status(401).json({ error: 'Masuk untuk mengganti kata sandi.' });
  if (user.role !== 'employer') return res.status(403).json({ error: 'Pengaturan ini tersedia untuk akun pemberi kerja.' });

  const { currentPassword, password } = req.body ?? {};
  if (typeof currentPassword !== 'string' || !currentPassword.length || currentPassword.length > 256 ||
      typeof password !== 'string' || password.length < 6 || password.length > 256 || password === currentPassword) {
    return res.status(400).json({ error: 'Isi kata sandi saat ini dan buat kata sandi baru yang berbeda, minimal 6 karakter.' });
  }
  const attempt = loginAttempt(req, res);
  if (!attempt) return;
  const { rows: [account] } = await pool.query(
    "SELECT password_hash FROM users WHERE id = $1 AND role = 'employer' AND active AND archived_at IS NULL", [user.id]
  );
  const valid = await verifyPassword(currentPassword, account?.password_hash ?? invalidPasswordHash);
  if (!account || !valid) return res.status(400).json({ error: 'Kata sandi saat ini salah.' });

  const hash = await hashPassword(password);
  const tokenHash = readSession(req);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rowCount } = await client.query(
      `UPDATE users SET password_hash = $2
       WHERE id = $1 AND password_hash = $3 AND role = 'employer' AND active AND archived_at IS NULL
         AND EXISTS (SELECT FROM sessions WHERE user_id = $1 AND token_hash = $4 AND expires_at > now())`,
      [user.id, hash, account.password_hash, tokenHash]
    );
    if (!rowCount) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Akses akun berubah. Masuk kembali sebelum mengganti kata sandi.' });
    }
    await client.query('DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2', [user.id, tokenHash]);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
  attempt.count--;
  res.json({ message: 'Kata sandi berhasil diganti.' });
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
