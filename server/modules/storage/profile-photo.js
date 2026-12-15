import { randomUUID } from 'node:crypto';
import { raw, Router } from 'express';
import { pool } from '../../database/pool.js';
import { deleteObject, getObject, putObject, storageEnabled } from './r2.js';
import { detectImage, imageTypes, maxResizedBytes, resizedImageType, shrinkImage } from './image.js';

export const candidateProfilePhoto = Router();
export const profilePhotoEnabled = () => storageEnabled('media') || process.env.NODE_ENV !== 'production';
const key = (userId, version) => 'candidate-profiles/' + userId + '/' + version + '.webp';
const photoUrl = version => version ? '/api/auth/profile/photo/image?v=' + version : null;

async function readRecord(userId) {
  const { rows: [row] } = await pool.query(
    'SELECT photo_version, local_photo FROM job_seeker_profiles WHERE user_id = $1', [userId]
  );
  return row;
}

export async function readProfilePhoto(userId) {
  const row = await readRecord(userId);
  if (!row?.photo_version) return null;
  if (row.local_photo) return row.local_photo;
  if (!storageEnabled('media')) return null;
  let object;
  try {
    object = await getObject('media', key(userId, row.photo_version));
  } catch (error) {
    if (error.$metadata?.httpStatusCode === 404) return null;
    throw error;
  }
  if (object.ContentType !== resizedImageType || !Number.isSafeInteger(object.ContentLength) ||
      object.ContentLength <= 0 || object.ContentLength >= maxResizedBytes) {
    object.Body?.destroy?.();
    return null;
  }
  const chunks = [];
  let length = 0;
  for await (const chunk of object.Body) {
    length += chunk.length;
    if (length >= maxResizedBytes) return null;
    chunks.push(chunk);
  }
  return length === object.ContentLength ? Buffer.concat(chunks, length) : null;
}

async function cleanPhoto(userId, version) {
  if (!version) return;
  try {
    await deleteObject('media', key(userId, version));
  } catch (error) {
    console.error('Foto profil lama belum dapat dibersihkan.', error.name);
  }
}

async function replacePhoto(userId, image) {
  const external = Boolean(image) && storageEnabled('media');
  const version = image ? randomUUID() : null;
  let client;
  let previous;
  try {
    if (external) await putObject('media', key(userId, version), image, resizedImageType);
    client = await pool.connect();
    await client.query('BEGIN');
    const { rows: [photo] } = await client.query(
      'SELECT photo_version, local_photo IS NOT NULL AS local FROM job_seeker_profiles WHERE user_id = $1 FOR UPDATE',
      [userId]
    );
    previous = photo;
    if (previous) {
      await client.query('UPDATE job_seeker_profiles SET photo_version = $2, local_photo = $3 WHERE user_id = $1',
        [userId, version, external ? null : image]);
    }
    await client.query('COMMIT');
  } catch (error) {
    if (client) await client.query('ROLLBACK').catch(() => {});
    if (external) {
      try {
        const { rows: [saved] } = await (client ?? pool).query('SELECT photo_version FROM job_seeker_profiles WHERE user_id = $1', [userId]);
        if (saved?.photo_version !== version) await cleanPhoto(userId, version);
      } catch {
        console.error('Status penyimpanan foto profil belum terkonfirmasi.');
      }
    }
    throw error;
  } finally {
    client?.release();
  }
  if (!previous && external) await cleanPhoto(userId, version);
  if (previous && !previous.local) await cleanPhoto(userId, previous.photo_version);
  return previous ? { photoUrl: photoUrl(version) } : null;
}

candidateProfilePhoto.get('/', async (_req, res) => {
  const { rows: [record] } = await pool.query(
    'SELECT photo_version FROM job_seeker_profiles WHERE user_id = $1', [res.locals.userId]
  );
  res.json({ enabled: profilePhotoEnabled(), photoUrl: photoUrl(record?.photo_version) });
});

candidateProfilePhoto.get('/image', async (_req, res) => {
  try {
    const photo = await readProfilePhoto(res.locals.userId);
    if (!photo) return res.sendStatus(404);
    res.type(resizedImageType).set('Cache-Control', 'private, no-store').send(photo);
  } catch (error) {
    console.error('Foto profil tidak dapat dimuat.', error.name);
    res.sendStatus(502);
  }
});

candidateProfilePhoto.put('/', raw({ type: imageTypes, limit: '4mb' }), async (req, res) => {
  if (!profilePhotoEnabled()) return res.status(503).json({ error: 'Penyimpanan foto belum dikonfigurasi.' });
  const type = detectImage(req.body);
  const image = type && req.is(type) && await shrinkImage(req.body, { width: 480, height: 480 });
  if (!image) return res.status(400).json({ error: 'Pilih foto JPEG, PNG, atau WebP yang bisa diperkecil hingga di bawah 100 KB.' });
  const userId = res.locals.userId;
  if (!await readRecord(userId)) return res.status(409).json({ error: 'Simpan data diri sebelum mengunggah foto.' });
  try {
    const profile = await replacePhoto(userId, image);
    if (!profile) return res.status(409).json({ error: 'Profil belum tersedia.' });
    res.json(profile);
  } catch (error) {
    console.error('Foto profil tidak dapat disimpan.', error.name);
    res.status(502).json({ error: 'Foto belum dapat disimpan. Coba lagi.' });
  }
});

candidateProfilePhoto.delete('/', async (_req, res) => {
  const profile = await replacePhoto(res.locals.userId, null);
  res.json(profile ?? { photoUrl: null });
});
