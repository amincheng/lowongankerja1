import { Router } from 'express';
import { constants } from 'node:fs';
import { open, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { pool } from '../../database/pool.js';
import { requireSuperAdmin, verifyPassword } from '../auth/routes.js';

export const databaseBackup = Router();
databaseBackup.use(requireSuperAdmin);

const folder = process.env.PG_BACKUP_DIRECTORY;
const path = folder && resolve(folder, 'latest.sql.gz');
const filename = time => 'loker1-' + time.toISOString().replace(/[:.]/g, '-') + '.sql.gz';
const gzipHeader = Buffer.from([0x1f, 0x8b, 0x08]);
const minimumGzipSize = 18;
const confirmationAttempts = new Map();
const confirmationWindowMs = 15 * 60 * 1000;

databaseBackup.get('/', async (_req, res) => {
  if (!path) return res.json({ backup: null });
  try {
    const file = await stat(path);
    res.json({ backup: file.isFile() && file.size > minimumGzipSize
      ? { name: filename(file.mtime), date: file.mtime, bytes: file.size }
      : null });
  } catch (error) {
    if (error.code === 'ENOENT') return res.json({ backup: null });
    throw error;
  }
});

databaseBackup.post('/download', async (req, res) => {
  const password = req.body?.password;
  if (typeof password !== 'string' || !password || password.length > 256) {
    return res.status(400).json({ error: 'Masukkan kata sandi Super Admin.' });
  }
  const { adminId } = res.locals;
  const now = Date.now();
  const attempts = confirmationAttempts.get(adminId) ?? { count: 0, until: now + confirmationWindowMs };
  if (attempts.until <= now) {
    attempts.count = 0;
    attempts.until = now + confirmationWindowMs;
  }
  if (attempts.count >= 5) {
    res.set('Retry-After', String(Math.ceil((attempts.until - now) / 1000)));
    return res.status(429).json({ error: 'Terlalu banyak percobaan. Coba lagi nanti.' });
  }
  attempts.count++;
  confirmationAttempts.set(adminId, attempts);
  const { rows: [admin] } = await pool.query(
    "SELECT password_hash FROM users WHERE id = $1 AND role = 'super_admin' AND active", [adminId]
  );
  if (!admin || !await verifyPassword(password, admin.password_hash)) {
    return res.status(403).json({ error: 'Kata sandi tidak cocok.' });
  }
  confirmationAttempts.delete(adminId);

  if (!path) return res.status(404).json({ error: 'Cadangan PostgreSQL belum tersedia.' });
  let file;
  try {
    file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW);
    const info = await file.stat();
    const header = Buffer.alloc(gzipHeader.length);
    if (!info.isFile() || info.size <= minimumGzipSize) return res.status(404).json({ error: 'Cadangan PostgreSQL belum tersedia.' });
    await file.read(header, 0, header.length, 0);
    if (!header.equals(gzipHeader)) return res.status(404).json({ error: 'Arsip cadangan PostgreSQL tidak valid.' });
    const name = filename(info.mtime);
    await pool.query('INSERT INTO database_backup_downloads (admin_id, filename) VALUES ($1, $2)', [res.locals.adminId, name]);
    res.attachment(name).type('application/gzip').set({
      'Cache-Control': 'private, no-store', 'Content-Length': String(info.size)
    });
    await pipeline(file.createReadStream({ start: 0, autoClose: false }), res);
  } catch (error) {
    if (!res.headersSent && error.code === 'ENOENT') return res.status(404).json({ error: 'Cadangan PostgreSQL belum tersedia.' });
    if (!res.destroyed) throw error;
  } finally {
    await file?.close();
  }
});
