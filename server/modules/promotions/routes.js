import { randomUUID } from 'node:crypto';
import { Router, raw } from 'express';
import { pool } from '../../database/pool.js';
import { promotionPath } from '../../public-slug.js';
import { sessionUser } from '../auth/routes.js';
import { positiveId } from '../access/policy.js';
import { activeCandidate, promotionVisible, validPromotionCode } from './visibility.js';
import { ownAccessRequests } from './access-requests.js';
import { createOwnedAd, findOwnedAd, privateFields, saveAd, withSeekerAds } from './ads.js';
import { promotionPaymentsAvailable, readPromotionSettings } from './settings.js';
import { candidateCv } from '../storage/candidate-cv.js';
import { readProfilePhoto } from '../storage/profile-photo.js';
import { readPromotionDefaults } from './profile-defaults.js';
import { validGender } from '../recruitment/rules.js';
import { placementRegion, regionKey } from './validation.js';
import { deleteObject, getObject, putObject, sendObject, storageEnabled } from '../storage/r2.js';
import { detectImage, imageTypes, maxResizedBytes, resizedImageType, shrinkImage } from '../storage/image.js';

export const publicPromotions = Router();
export const signedInPromotion = Router();
export const ownPromotion = Router();
const visible = promotionVisible + ' AND ' + activeCandidate;
const maskedName = `COALESCE(
  substring(btrim(promotion.display_name) FROM '^([^[:space:]]+)[[:space:]]+[^[:space:]]') || ' xx',
  left(btrim(promotion.display_name), greatest(0, least(2, char_length(btrim(promotion.display_name)) - 1))) || 'xx'
)`;
const cardFields = (displayName = maskedName) => `promotion.id, promotion.code, ${displayName} AS "displayName", headline,
  CASE WHEN details->'domicile'->>'key' LIKE 'district:%' THEN substring(location FROM ', (.*)$')
    ELSE COALESCE(details->'domicile'->>'publicName', location) END AS location,
  details->'employmentTypes' AS "employmentTypes",
  CASE WHEN photo_version IS NOT NULL THEN '/api/promotions/' || promotion.code || '/photo?v=' || photo_version END AS "photoUrl"`;
const detailDisplayName = `CASE WHEN $2::boolean OR promotion.user_id = $3::integer
  THEN promotion.display_name ELSE ${maskedName} END`;
const publicFields = `${cardFields(detailDisplayName)}, promotion.category, subcategories.name AS subcategory, subcategories.id AS "subcategoryId",
  promotion.summary, promotion.summary_blocks AS "summaryBlocks",
  jsonb_build_object('preferredCities', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('name', place.value->>'name') ORDER BY place.position)
      FROM jsonb_array_elements(CASE WHEN jsonb_typeof(details->'preferredCities') = 'array'
        THEN details->'preferredCities' ELSE '[]'::jsonb END) WITH ORDINALITY AS place(value, position)
    ), '[]'::jsonb), 'relocate', details->'relocate', 'liveIn', details->'liveIn',
    'employmentTypes', details->'employmentTypes', 'experience', details->'experience', 'education', details->'education',
    'salaryMin', details->'salaryMin', 'salaryMax', details->'salaryMax', 'negotiable', details->'negotiable',
    'age', details->'age', 'gender', details->'gender', 'availability', details->'availability') AS details,
  ARRAY(SELECT skill.name FROM skills AS skill WHERE promotion.details->'skillIds' @> jsonb_build_array(skill.id)
    ORDER BY skill.name) AS skills,
  (chat_allowed AND users.chat_suspended_at IS NULL) AS "chatAllowed", whatsapp_visible AS "whatsappAvailable",
  (promotion.contact_email IS NOT NULL) AS "emailAvailable",
  CASE WHEN promotion.whatsapp_visible AND promotion.whatsapp_number <> '' THEN
    left(regexp_replace(promotion.whatsapp_number, '^[+]?62', '0'), 4) || 'xxxx'
  END AS "maskedWhatsApp",
  CASE WHEN promotion.contact_email IS NOT NULL THEN
    left(split_part(promotion.contact_email, '@', 1), 1) || '***@***'
  END AS "maskedEmail",
  CASE WHEN promotion.user_id = $3::integer THEN jsonb_build_object(
    'domicile', promotion.location,
    'email', promotion.contact_email,
    'whatsapp', NULLIF(promotion.whatsapp_number, ''),
    'whatsappVisible', promotion.whatsapp_visible,
    'createdAt', promotion.created_at,
    'publishedAt', promotion.listing_starts_at,
    'sharesCv', promotion.share_cv AND EXISTS (
      SELECT FROM candidate_cv_files cv WHERE cv.id = promotion.shared_cv_id AND cv.is_current
    )
  ) END AS "ownerDetails"`;
const publicSource = `FROM candidate_promotions AS promotion JOIN users ON users.id = promotion.user_id
  LEFT JOIN subcategories ON subcategories.id = promotion.subcategory_id`;
const photoEnabled = () => storageEnabled('media') || process.env.NODE_ENV !== 'production';
const objectKey = (code, version) => 'candidate-promotions/' + code + '/' + version + '.webp';

function withPublicUrl({ id, ...promotion }) {
  return { ...promotion, url: promotionPath(promotion.headline, id) };
}

export async function readPublicPromotion(slug, { revealName = false, ownerId = null } = {}) {
  if (typeof slug !== 'string' || slug.length > 110) return null;
  const number = slug.match(/^(?:[a-z0-9]+-)+ck-([0-9]{6,10})$/);
  const id = number && positiveId(number[1]);
  if (!id) return null;
  const { rows: [promotion] } = await pool.query(
    `SELECT ${publicFields} ${publicSource} WHERE promotion.id = $1 AND ${visible}`, [id, revealName, ownerId]
  );
  if (!promotion) return null;
  const { ownerDetails, ...fields } = promotion;
  const result = withPublicUrl(ownerDetails ? { ...fields, ownerDetails } : fields);
  return result.url === '/cari-kerja/' + slug ? result : null;
}

publicPromotions.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

publicPromotions.get('/', async (req, res) => {
  const { q = '', category = '', subcategory = '', city = '', locationKey = city, employment = '', experience = '',
    education = '', skill = '', skills = skill, minAge = '', maxAge = '', gender = '', page = '1', directory = '' } = req.query;
  const subcategoryId = positiveId(subcategory);
  const skillIds = skills === '' ? [] : typeof skills === 'string' && skills.length <= 219 ? skills.split(',').map(positiveId) : null;
  const integer = (value, min, max) => /^\d+$/.test(value) && Number(value) >= min && Number(value) <= max;
  if ([q, category, subcategory, city, locationKey, employment, experience, education, minAge, maxAge, gender, page, directory]
    .some(value => typeof value !== 'string' || value.length > 150 || value.includes('\0')) ||
    (city && !regionKey(city, false)) || (subcategory && !subcategoryId) ||
    !skillIds || skillIds.length > 20 || skillIds.includes(null) ||
    (minAge && !integer(minAge, 15, 100)) || (maxAge && !integer(maxAge, 15, 100)) ||
    (minAge && maxAge && Number(minAge) > Number(maxAge)) || (gender && !validGender(gender)) ||
    (education && !integer(education, 1, 6)) || !integer(page, 1, 100)) {
    return res.status(400).json({ error: 'Periksa filter pencarian kandidat.' });
  }
  const location = locationKey ? placementRegion(locationKey) : { kind: '' };
  if (!location) return res.status(400).json({ error: 'Pilih lokasi kandidat dari daftar.' });
  const { kind, country, province, city: cityCode, groupId } = location;
  const limit = directory === '1' ? 20 : 10;
  const { rows } = await pool.query(
    `WITH search_regions AS (
       SELECT $11::text AS country_code, $12::text AS province_code, $13::text AS city_code
       WHERE $4 IN ('province', 'city')
       UNION ALL
       SELECT member.country_code, member.province_code, member.city_code
       FROM region_groups AS groups JOIN region_group_cities AS member ON member.region_group_id = groups.id
       WHERE groups.active AND groups.id = $14::integer
     )
     SELECT ${cardFields()} FROM candidate_promotions AS promotion JOIN users ON users.id = promotion.user_id
     WHERE ${visible}
     AND strpos(lower(concat_ws(' ', headline, ${maskedName})), lower($1)) > 0
     AND ($2 = '' OR promotion.category = $2)
     AND ($3::integer IS NULL OR promotion.subcategory_id = $3)
     AND ($4 = '' OR EXISTS (
       SELECT FROM (
         SELECT details->'domicile'->>'key' AS key
         UNION ALL
         SELECT saved.value->>'key' FROM jsonb_array_elements(CASE WHEN jsonb_typeof(details->'preferredCities') = 'array'
           THEN details->'preferredCities' ELSE '[]'::jsonb END) AS saved(value)
       ) AS candidate
       CROSS JOIN LATERAL (
         SELECT split_part(candidate.key, ':', 2) AS country_code, split_part(candidate.key, ':', 3) AS province_code,
           NULLIF(split_part(candidate.key, ':', 4), '') AS city_code
         WHERE split_part(candidate.key, ':', 1) IN ('province', 'city', 'district')
         UNION ALL
         SELECT member.country_code, member.province_code, member.city_code
         FROM region_groups AS groups JOIN region_group_cities AS member ON member.region_group_id = groups.id
         WHERE groups.active AND candidate.key = 'group:' || groups.id
       ) AS region
       JOIN search_regions AS target USING (country_code, province_code)
       WHERE region.city_code IS NULL OR target.city_code IS NULL OR region.city_code = target.city_code
     ))
     AND ($5 = '' OR details->'employmentTypes' ? $5)
     AND ($6 = '' OR details->>'experience' = $6)
     AND ($7 = '' OR details->>'education' = $7)
     AND (cardinality($8::integer[]) = 0 OR details->'skillIds' @> to_jsonb($8::integer[]))
     AND ($15 = '' OR details->>'gender' = $15)
     AND (($16::integer IS NULL AND $17::integer IS NULL) OR CASE WHEN details->>'age' ~ '^[0-9]{1,3}$'
       THEN (details->>'age')::integer BETWEEN COALESCE($16, 15) AND COALESCE($17, 100)
       ELSE false END)
     ORDER BY published_at DESC, promotion.code LIMIT $9 OFFSET $10`,
    [q.trim(), category, subcategoryId, kind, employment, experience, education, skillIds,
      limit + 1, (Number(page) - 1) * limit, country, province, cityCode, groupId, gender, minAge || null, maxAge || null]
  );
  res.json({ promotions: rows.slice(0, limit).map(withPublicUrl), next: rows.length > limit });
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

async function sendPromotionDetail(req, res, user = null) {
  const promotion = await readPublicPromotion(req.params.slug, {
    revealName: user?.role === 'employer',
    ownerId: user?.role === 'job_seeker' ? user.id : null
  });
  if (!promotion) return res.status(404).json({ error: 'Iklan Cari Kerja tidak tersedia.' });
  res.json({ promotion });
}

publicPromotions.get('/:slug', (req, res) => sendPromotionDetail(req, res));
signedInPromotion.get('/:slug', async (req, res) => {
  res.set('Cache-Control', 'private, no-store').vary('Cookie');
  const user = await sessionUser(req);
  if (!user) return res.status(401).json({ error: 'Sesi berakhir. Masuk kembali untuk membuka detail iklan.' });
  return sendPromotionDetail(req, res, user);
});

ownPromotion.use(async (req, res, next) => {
  const user = await sessionUser(req);
  if (!user) return res.status(401).json({ error: 'Masuk sebagai pencari kerja untuk memasang iklan Cari Kerja.' });
  if (user.role !== 'job_seeker') return res.status(403).json({ error: 'Cari Kerja tersedia untuk pencari kerja.' });
  res.set('Cache-Control', 'private, no-store');
  res.locals.seekerId = user.id;
  res.locals.seekerEmail = user.email;
  if (req.query.ad !== undefined && !validPromotionCode(req.query.ad)) {
    return res.status(400).json({ error: 'Kode iklan tidak valid.' });
  }
  res.locals.adCode = req.query.ad;
  next();
});

ownPromotion.get('/', async (req, res) => {
  const userId = res.locals.seekerId;
  const adCode = res.locals.adCode ?? null;
  const fresh = req.query.mode === 'new';
  if (req.query.mode !== undefined && (!fresh || adCode)) {
    return res.status(400).json({ error: 'Pilih formulir baru atau iklan yang ingin diedit.' });
  }
  const [{ rows }, defaults, settings, { rows: [slots] }] = await Promise.all([
    fresh ? { rows: [] } : pool.query(`SELECT ${privateFields} FROM candidate_promotions WHERE user_id = $1
      AND ($2::uuid IS NULL OR code = $2) ORDER BY id DESC LIMIT 1`, [userId, adCode]),
    readPromotionDefaults(userId),
    readPromotionSettings(),
    pool.query(`SELECT count(*)::integer AS used FROM candidate_promotions WHERE user_id = $1 AND paid_at IS NULL
      AND published_at IS NOT NULL AND hired_at IS NULL AND expires_at > now()`, [userId])
  ]);
  if (adCode && !rows.length) return res.status(404).json({ error: 'Iklan Cari Kerja tidak tersedia.' });
  res.json({ promotion: rows[0] ?? null, ...defaults, accountEmail: res.locals.seekerEmail,
    freeLimit: settings.freeLimit, freeUsed: slots.used, paymentAvailable: promotionPaymentsAvailable(settings),
    priceRupiah: settings.priceRupiah, photoEnabled: photoEnabled() });
});

ownPromotion.get('/ads', async (req, res) => {
  const before = req.query.before === undefined ? null : positiveId(req.query.before);
  if (req.query.before !== undefined && !before) return res.status(400).json({ error: 'Halaman iklan tidak valid.' });
  const { rows } = await pool.query(`SELECT ${privateFields} FROM candidate_promotions
    WHERE user_id = $1 AND ($2::integer IS NULL OR id < $2)
      AND (headline <> '' OR display_name <> '' OR summary <> '' OR location <> '' OR category IS NOT NULL
        OR details <> '{}'::jsonb OR photo_version IS NOT NULL OR NULLIF(whatsapp_number, '') IS NOT NULL OR contact_email IS NOT NULL
        OR listing_starts_at IS NOT NULL OR payment_requested_at IS NOT NULL)
    ORDER BY id DESC LIMIT 26`, [res.locals.seekerId, before]);
  res.json({ ads: rows.slice(0, 25), next: rows.length > 25 ? rows[24].id : null });
});

ownPromotion.post('/ads', async (req, res) => {
  if (!validPromotionCode(req.body?.code)) return res.status(400).json({ error: 'Kode draf tidak valid.' });
  const code = req.body.code;
  const ad = await withSeekerAds(res.locals.seekerId, async client => {
    await client.query('INSERT INTO candidate_promotions (code, user_id) VALUES ($1, $2) ON CONFLICT (code) DO NOTHING',
      [code, res.locals.seekerId]);
    return findOwnedAd(client, res.locals.seekerId, code);
  });
  if (!ad) return res.status(409).json({ error: 'Kode draf sudah digunakan.' });
  res.status(201).json({ code });
});

ownPromotion.use('/requests', ownAccessRequests);
ownPromotion.use('/cv', (_req, res, next) => {
  res.locals.userId = res.locals.seekerId;
  res.locals.ensureCvProfile = userId => pool.query(
    `INSERT INTO job_seeker_profiles (user_id, full_name)
     SELECT user_id, display_name FROM candidate_promotions WHERE user_id = $1 AND display_name <> '' ORDER BY id DESC LIMIT 1
     ON CONFLICT (user_id) DO NOTHING`, [userId]
  );
  next();
}, candidateCv);
ownPromotion.put('/', saveAd);

function stopAd(hired) {
  return async (_req, res) => {
    const { rows: [promotion] } = await pool.query(
      `UPDATE candidate_promotions SET published_at = NULL, updated_at = now(),
         hired_at = CASE WHEN $3 THEN now() ELSE hired_at END
       WHERE code = (SELECT code FROM candidate_promotions WHERE user_id = $1 AND ($2::uuid IS NULL OR code = $2)
         ORDER BY id DESC LIMIT 1) AND published_at IS NOT NULL RETURNING ${privateFields}`,
      [res.locals.seekerId, res.locals.adCode ?? null, hired]
    );
    if (!promotion) return res.status(404).json({ error: 'Iklan Cari Kerja tidak sedang tayang.' });
    res.json({ promotion });
  };
}

ownPromotion.post('/hide', stopAd(false));
ownPromotion.post('/hired', stopAd(true));

export async function sendPhoto(res, photo) {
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

async function replacePhoto(seekerId, adCode, image) {
  const external = Boolean(image) && storageEnabled('media');
  const version = image ? randomUUID() : null;
  let client;
  let code;
  let previous;
  let promotion;
  try {
    code = await withSeekerAds(seekerId, async db => {
      const ad = await findOwnedAd(db, seekerId, adCode);
      return ad?.code ?? (image && !adCode ? await createOwnedAd(db, seekerId) : null);
    });
    if (!code) return null;
    if (image && external) {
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
      'SELECT code, photo_version, local_photo IS NOT NULL AS local FROM candidate_promotions WHERE user_id = $1 AND code = $2 FOR UPDATE', [seekerId, code]
    );
    previous = row;
    if (previous) {
      const result = await client.query(
        `UPDATE candidate_promotions SET photo_version = $2, local_photo = $3, updated_at = now(),
           review_ready = CASE WHEN review_version IS NULL AND published_at IS NOT NULL THEN true ELSE review_ready END,
           review_version = CASE WHEN review_version IS NOT NULL OR listing_starts_at IS NOT NULL OR published_at IS NOT NULL
             THEN gen_random_uuid() ELSE review_version END
         WHERE user_id = $1 AND code = $4 AND (photo_version IS NOT NULL OR $2::uuid IS NOT NULL)
         RETURNING ${privateFields}`,
        [seekerId, version, external ? null : image, code]
      );
      promotion = result.rows[0];
    }
    await client.query('COMMIT');
  } catch (error) {
    try {
      if (client) await client.query('ROLLBACK');
      if (external && code) {
        const { rows: [current] } = await (client ?? pool).query(
          'SELECT photo_version FROM candidate_promotions WHERE user_id = $1 AND code = $2', [seekerId, code]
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
    'SELECT code, photo_version, local_photo FROM candidate_promotions WHERE user_id = $1 AND ($2::uuid IS NULL OR code = $2) ORDER BY id DESC LIMIT 1',
    [res.locals.seekerId, res.locals.adCode ?? null]
  );
  await sendPhoto(res, photo);
});

ownPromotion.put('/photo', raw({ type: imageTypes, limit: '4mb' }), async (req, res) => {
  if (!photoEnabled()) return res.status(503).json({ error: 'Penyimpanan foto belum dikonfigurasi.' });
  const type = detectImage(req.body);
  const image = type && req.is(type) && await shrinkImage(req.body, { width: 480, height: 480 });
  if (!image) return res.status(400).json({ error: 'Pilih foto JPEG, PNG, atau WebP yang bisa diperkecil hingga di bawah 100 KB.' });
  try {
    const promotion = await replacePhoto(res.locals.seekerId, res.locals.adCode, image);
    if (!promotion) return res.status(404).json({ error: 'Iklan Cari Kerja tidak tersedia.' });
    res.json({ promotion });
  } catch (error) {
    if (error.code === 'UploadFailed') return res.status(502).json({ error: error.message });
    throw error;
  }
});

ownPromotion.post('/photo/from-profile', async (_req, res) => {
  if (!photoEnabled()) return res.status(503).json({ error: 'Penyimpanan foto belum dikonfigurasi.' });
  const userId = res.locals.seekerId;
  try {
    const image = await readProfilePhoto(userId);
    if (!image) return res.status(404).json({ error: 'Foto profil belum tersedia.' });
    const promotion = await replacePhoto(userId, res.locals.adCode, image);
    if (!promotion) return res.status(404).json({ error: 'Iklan Cari Kerja tidak tersedia.' });
    res.json({ promotion });
  } catch (error) {
    console.error('Foto profil belum bisa digunakan pada iklan.', error.name);
    res.status(502).json({ error: 'Foto belum bisa dipakai pada iklan. Coba lagi.' });
  }
});

ownPromotion.delete('/photo', async (_req, res) => {
  const promotion = await replacePhoto(res.locals.seekerId, res.locals.adCode, null);
  if (!promotion) return res.status(404).json({ error: 'Iklan Cari Kerja tidak tersedia.' });
  res.json({ promotion });
});
