import { randomUUID } from 'node:crypto';
import { raw, Router } from 'express';
import { pool } from '../../database/pool.js';
import { positiveId } from '../access/policy.js';
import { recruiterMembership } from '../recruitment/rules.js';
import { deleteObject, getObject, putObject, sendObject, storageEnabled } from './r2.js';

export const candidateCv = Router();
const publicFields = `filename, size_bytes AS "sizeBytes", uploaded_at AS "uploadedAt"`;

function pdfName(encodedName) {
  let value;
  try {
    value = decodeURIComponent(encodedName ?? 'CV.pdf').trim();
  } catch {
    return null;
  }
  if (!value || value.length > 150 || /[\u0000-\u001f\u007f/\\]/u.test(value) || !/\.pdf$/i.test(value)) return null;
  return value;
}

function isPdf(data) {
  return Buffer.isBuffer(data) && data.subarray(0, 5).toString('ascii') === '%PDF-' &&
    data.subarray(-2048).includes(Buffer.from('%%EOF'));
}

candidateCv.get('/', async (_req, res) => {
  const { rows: [document] } = await pool.query(
    `SELECT ${publicFields} FROM candidate_cv_files WHERE user_id = $1 AND is_current`, [res.locals.userId]
  );
  res.json({ enabled: storageEnabled('documents'), document: document ?? null });
});

async function removeUnregisteredUpload(key) {
  try {
    const { rowCount } = await pool.query('SELECT id FROM candidate_cv_files WHERE object_key = $1', [key]);
    if (!rowCount) await deleteObject('documents', key);
  } catch (error) {
    console.error('Pembersihan unggahan CV belum terkonfirmasi.', error.code ?? error.name);
  }
}

async function setCurrentDocument(userId, key, filename, size) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rowCount } = await client.query('SELECT user_id FROM job_seeker_profiles WHERE user_id = $1 FOR UPDATE', [userId]);
    if (!rowCount) {
      await client.query('ROLLBACK');
      return null;
    }
    await client.query('UPDATE candidate_cv_files SET is_current = false WHERE user_id = $1 AND is_current', [userId]);
    const { rows: [document] } = await client.query(
      `INSERT INTO candidate_cv_files (user_id, object_key, filename, size_bytes)
       VALUES ($1, $2, $3, $4) RETURNING ${publicFields}`, [userId, key, filename, size]
    );
    await client.query('COMMIT');
    return document;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

candidateCv.put('/', raw({ type: 'application/pdf', limit: '2mb' }), async (req, res) => {
  if (!storageEnabled('documents')) return res.status(503).json({ error: 'Penyimpanan dokumen R2 belum dikonfigurasi.' });
  const filename = pdfName(req.get('X-File-Name'));
  if (!filename || !isPdf(req.body)) return res.status(400).json({ error: 'Pilih berkas CV dalam format PDF.' });
  const userId = res.locals.userId;
  await res.locals.ensureCvProfile?.(userId);
  const { rowCount } = await pool.query('SELECT user_id FROM job_seeker_profiles WHERE user_id = $1', [userId]);
  if (!rowCount) return res.status(409).json({ error: 'Simpan data diri sebelum mengunggah CV.' });

  const key = 'cv/' + userId + '/' + randomUUID() + '.pdf';
  try {
    await putObject('documents', key, req.body, 'application/pdf');
  } catch (error) {
    console.error('Unggahan CV ke R2 gagal.', error.name);
    await removeUnregisteredUpload(key);
    return res.status(502).json({ error: 'CV belum dapat disimpan ke R2.' });
  }
  let document;
  try {
    document = await setCurrentDocument(userId, key, filename, req.body.length);
  } catch (error) {
    await removeUnregisteredUpload(key);
    throw error;
  }
  if (!document) {
    await removeUnregisteredUpload(key);
    return res.status(409).json({ error: 'Profil belum tersedia.' });
  }
  res.json({ document });
});

candidateCv.use((error, _req, res, next) => {
  if (error.type === 'entity.too.large') return res.status(413).json({ error: 'Ukuran CV PDF maksimal 2 MB.' });
  next(error);
});

candidateCv.delete('/', async (_req, res) => {
  await pool.query(
    `WITH locked_profile AS (SELECT user_id FROM job_seeker_profiles WHERE user_id = $1 FOR UPDATE)
     UPDATE candidate_cv_files AS files SET is_current = false
     FROM locked_profile WHERE files.user_id = locked_profile.user_id AND files.is_current`, [res.locals.userId]
  );
  res.json({ document: null });
});

export async function downloadCv(res, document) {
  if (!document) return res.status(404).json({ error: 'CV tidak ditemukan.' });
  if (!storageEnabled('documents')) return res.status(503).json({ error: 'Penyimpanan dokumen R2 belum dikonfigurasi.' });
  let object;
  try {
    object = await getObject('documents', document.object_key);
  } catch (error) {
    console.error('CV R2 tidak dapat dimuat.', error.name);
    return res.status(502).json({ error: 'CV belum dapat diunduh dari R2.' });
  }
  await sendObject(res, object, { filename: document.filename, contentType: 'application/pdf' });
}

candidateCv.get('/download', async (_req, res) => {
  const { rows: [document] } = await pool.query(
    'SELECT object_key, filename FROM candidate_cv_files WHERE user_id = $1 AND is_current', [res.locals.userId]
  );
  await downloadCv(res, document);
});

export async function downloadApplicationCv(req, res) {
  const applicationId = positiveId(req.params.applicationId);
  if (!applicationId) return res.status(404).json({ error: 'CV tidak ditemukan.' });
  const { rows: [document] } = await pool.query(
    `SELECT document.object_key, document.filename
     FROM applications JOIN jobs ON jobs.id = applications.job_id
     JOIN candidate_cv_files AS document ON (document.id, document.user_id) = (applications.cv_file_id, applications.applicant_id)
     JOIN company_memberships AS membership ON membership.company_id = jobs.company_id
     WHERE applications.id = $1 AND membership.user_id = $2 AND ${recruiterMembership}`,
    [applicationId, res.locals.employerId]
  );
  await downloadCv(res, document);
}
