import { randomUUID } from 'node:crypto';
import { Router, raw } from 'express';
import { pool } from '../../database/pool.js';
import { sessionUser } from '../auth/routes.js';
import { deleteObject, getObject, putObject, sendObject, storageEnabled } from '../storage/r2.js';
import { detectImage, imageTypes, maxResizedBytes, resizedImageType, shrinkImage } from '../storage/image.js';

export const publicPromotions = Router();
export const ownPromotion = Router();
export const validPromotionCode = value => typeof value === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

const visible = "promotion.published_at IS NOT NULL AND users.role = 'job_seeker' AND users.active";
const publicFields = `promotion.code, display_name AS "displayName", headline, location, summary,
  published_at AS "publishedAt", CASE WHEN photo_version IS NOT NULL
    THEN '/api/promotions/' || promotion.code || '/photo?v=' || photo_version END AS "photoUrl"`;
const privateFields = `code, display_name AS "displayName", headline, location, summary, published_at AS "publishedAt",
  CASE WHEN photo_version IS NOT NULL THEN '/api/auth/promotion/photo?v=' || photo_version END AS "photoUrl"`;
const photoEnabled = () => storageEnabled('media') || process.env.NODE_ENV !== 'production';
const objectKey = (code, version) => 'candidate-promotions/' + code + '/' + version + '.webp';

export async function readPublicPromotion(code) {
  if (!validPromotionCode(code)) return null;
  const { rows: [promotion] } = await pool.query(
    `SELECT ${publicFields} FROM candidate_promotions AS promotion JOIN users ON users.id = promotion.user_id
     WHERE promotion.code = $1 AND ${visible}`, [code]
  );
  return promotion;
}

publicPromotions.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

publicPromotions.get('/', async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT ${publicFields} FROM candidate_promotions AS promotion JOIN users ON users.id = promotion.user_id
     WHERE ${visible} ORDER BY published_at DESC, promotion.code LIMIT 10`
  );
  res.json({ promotions: rows });
});

publicPromotions.get('/:code/photo', async (req, res) => {
  const code = req.params.code;
  if (!validPromotionCode(code)) return res.sendStatus(404);
  const { rows: [photo] } = await pool.query(
    `SELECT promotion.code, photo_version, local_photo FROM candidate_promotions AS promotion
     JOIN users ON users.id = promotion.user_id WHERE promotion.code = $1 AND ${visible} AND photo_version IS NOT NULL`,
    [code]
  );
  await sendPhoto(res, photo);
});

publicPromotions.get('/:code', async (req, res) => {
  const promotion = await readPublicPromotion(req.params.code);
  if (!promotion) return res.status(404).json({ error: 'Promosi diri tidak tersedia.' });
  res.json({ promotion });
});

ownPromotion.use(async (req, res, next) => {
  const user = await sessionUser(req);
  if (!user) return res.status(401).json({ error: 'Masuk sebagai pencari kerja untuk membuat promosi diri.' });
  if (user.role !== 'job_seeker') return res.status(403).json({ error: 'Promosi diri tersedia untuk pencari kerja.' });
  res.locals.seekerId = user.id;
  next();
});

ownPromotion.get('/', async (_req, res) => {
  const { rows: [promotion] } = await pool.query(
    `SELECT ${privateFields} FROM candidate_promotions WHERE user_id = $1`, [res.locals.seekerId]
  );
  res.json({ promotion: promotion ?? null, photoEnabled: photoEnabled() });
});

ownPromotion.put('/', async (req, res) => {
  const input = req.body ?? {};
  const limits = { displayName: 80, headline: 120, location: 100, summary: 1200 };
  if (typeof input.publish !== 'boolean' || Object.entries(limits).some(([key, limit]) =>
    typeof input[key] !== 'string' || input[key].length > limit || input[key].includes('\0') ||
    (input.publish && !input[key].trim())
  )) {
    return res.status(400).json({ error: 'Lengkapi nama tampil, posisi yang dicari, lokasi, dan ringkasan untuk terbit.' });
  }
  const { rows: [promotion] } = await pool.query(
    `INSERT INTO candidate_promotions (user_id, code, display_name, headline, location, summary, published_at)
     VALUES ($1, $2, $3, $4, $5, $6, CASE WHEN $7 THEN now() END)
     ON CONFLICT (user_id) DO UPDATE SET display_name = EXCLUDED.display_name, headline = EXCLUDED.headline,
       location = EXCLUDED.location, summary = EXCLUDED.summary,
       published_at = CASE WHEN $7 THEN COALESCE(candidate_promotions.published_at, now()) END
     RETURNING ${privateFields}`,
    [res.locals.seekerId, randomUUID(), ...Object.keys(limits).map(key => input[key].trim()), input.publish]
  );
  res.json({ promotion });
});

ownPromotion.post('/hide', async (_req, res) => {
  const { rows: [promotion] } = await pool.query(
    `UPDATE candidate_promotions SET published_at = NULL WHERE user_id = $1 RETURNING ${privateFields}`,
    [res.locals.seekerId]
  );
  if (!promotion) return res.status(404).json({ error: 'Promosi diri tidak tersedia.' });
  res.json({ promotion });
});

async function sendPhoto(res, photo) {
  if (!photo?.photo_version) return res.sendStatus(404);
  if (photo.local_photo) {
    return res.type(resizedImageType).set('Cache-Control', 'private, no-store').send(photo.local_photo);
  }
  if (!storageEnabled('media')) return res.sendStatus(404);
  let object;
  try {
    object = await getObject('media', objectKey(photo.code, photo.photo_version));
  } catch (error) {
    if (error.$metadata?.httpStatusCode === 404) return res.sendStatus(404);
    console.error('Foto promosi tidak dapat dimuat.', error.name);
    return res.sendStatus(502);
  }
  if (object.ContentType !== resizedImageType || !Number.isSafeInteger(object.ContentLength) ||
      object.ContentLength >= maxResizedBytes) {
    object.Body?.destroy?.();
    return res.sendStatus(404);
  }
  await sendObject(res, object);
}

async function cleanPhoto(code, version) {
  if (!version) return;
  try {
    await deleteObject('media', objectKey(code, version));
  } catch (error) {
    console.error('Foto promosi lama belum dapat dibersihkan.', error.name);
  }
}

async function replacePhoto(seekerId, image) {
  const external = Boolean(image) && storageEnabled('media');
  const version = image ? randomUUID() : null;
  let client;
  let code;
  let previous;
  let promotion;
  try {
    if (image) {
      const { rows: [draft] } = await pool.query(
        `INSERT INTO candidate_promotions (user_id, code) VALUES ($1, $2)
         ON CONFLICT (user_id) DO UPDATE SET user_id = EXCLUDED.user_id RETURNING code`, [seekerId, randomUUID()]
      );
      code = draft.code;
    }
    if (external) {
      try {
        await putObject('media', objectKey(code, version), image, resizedImageType);
      } catch (error) {
        console.error('Foto promosi belum tersimpan di R2.', error.name);
        throw Object.assign(new Error('Foto belum dapat disimpan. Coba lagi.'), { code: 'UploadFailed' });
      }
    }
    client = await pool.connect();
    await client.query('BEGIN');
    const { rows: [row] } = await client.query(
      'SELECT code, photo_version, local_photo IS NOT NULL AS local FROM candidate_promotions WHERE user_id = $1 FOR UPDATE', [seekerId]
    );
    previous = row;
    if (previous) {
      const result = await client.query(
        `UPDATE candidate_promotions SET photo_version = $2, local_photo = $3 WHERE user_id = $1 RETURNING ${privateFields}`,
        [seekerId, version, external ? null : image]
      );
      promotion = result.rows[0];
    }
    await client.query('COMMIT');
  } catch (error) {
    try {
      if (client) await client.query('ROLLBACK');
      if (external && code) {
        const { rows: [current] } = await (client ?? pool).query(
          'SELECT photo_version FROM candidate_promotions WHERE user_id = $1', [seekerId]
        );
        if (current?.photo_version !== version) await cleanPhoto(code, version);
      }
    } catch {
      console.error('Status penyimpanan foto promosi belum terkonfirmasi.');
    }
    throw error;
  } finally {
    client?.release();
  }
  if (previous && !previous.local) await cleanPhoto(previous.code, previous.photo_version);
  return promotion;
}

ownPromotion.get('/photo', async (_req, res) => {
  const { rows: [photo] } = await pool.query(
    'SELECT code, photo_version, local_photo FROM candidate_promotions WHERE user_id = $1', [res.locals.seekerId]
  );
  await sendPhoto(res, photo);
});

ownPromotion.put('/photo', raw({ type: imageTypes, limit: '4mb' }), async (req, res) => {
  if (!photoEnabled()) return res.status(503).json({ error: 'Penyimpanan foto belum dikonfigurasi.' });
  const type = detectImage(req.body);
  const image = type && req.is(type) && await shrinkImage(req.body, { width: 480, height: 480 });
  if (!image) return res.status(400).json({ error: 'Pilih foto JPEG, PNG, atau WebP yang bisa diperkecil hingga di bawah 100 KB.' });
  try {
    const promotion = await replacePhoto(res.locals.seekerId, image);
    res.json({ promotion });
  } catch (error) {
    if (error.code === 'UploadFailed') return res.status(502).json({ error: error.message });
    throw error;
  }
});

ownPromotion.delete('/photo', async (_req, res) => {
  const promotion = await replacePhoto(res.locals.seekerId, null);
  if (!promotion) return res.status(404).json({ error: 'Promosi diri tidak tersedia.' });
  res.json({ promotion });
});
