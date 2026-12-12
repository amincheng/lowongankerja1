import { Router } from 'express';
import { constants } from 'node:fs';
import { open, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { pool } from '../../database/pool.js';
import { requireSuperAdmin } from '../auth/routes.js';

export const databaseBackup = Router();
databaseBackup.use(requireSuperAdmin);

const folder = process.env.PG_BACKUP_DIRECTORY;
const path = folder && resolve(folder, 'latest.dump');
const filename = time => 'loker1-' + time.toISOString().replace(/[:.]/g, '-') + '.dump';

databaseBackup.get('/', async (_req, res) => {
  if (!path) return res.json({ backup: null });
  try {
    const file = await stat(path);
    res.json({ backup: file.isFile() && file.size > 5
      ? { name: filename(file.mtime), date: file.mtime, bytes: file.size }
      : null });
  } catch (error) {
    if (error.code === 'ENOENT') return res.json({ backup: null });
    throw error;
  }
});

databaseBackup.get('/download', async (_req, res) => {
  if (!path) return res.status(404).json({ error: 'Cadangan PostgreSQL belum tersedia.' });
  let file;
  try {
    file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW);
    const info = await file.stat();
    const header = Buffer.alloc(5);
    if (!info.isFile() || info.size <= header.length) return res.status(404).json({ error: 'Cadangan PostgreSQL belum tersedia.' });
    await file.read(header, 0, header.length, 0);
    if (!header.equals(Buffer.from('PGDMP'))) return res.status(404).json({ error: 'Arsip cadangan PostgreSQL tidak valid.' });
    const name = filename(info.mtime);
    await pool.query('INSERT INTO database_backup_downloads (admin_id, filename) VALUES ($1, $2)', [res.locals.adminId, name]);
    res.attachment(name).type('application/octet-stream').set({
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
