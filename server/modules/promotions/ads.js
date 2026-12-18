import { randomUUID } from 'node:crypto';
import { pool } from '../../database/pool.js';
import { adInput, placementRegion, regionKey } from './validation.js';
import { promotionPaymentsAvailable, readPromotionSettings } from './settings.js';

export const promotionStatus = `CASE WHEN moderated_at IS NOT NULL THEN 'hidden' WHEN hired_at IS NOT NULL THEN 'hired'
    WHEN payment_requested_at IS NOT NULL AND paid_at IS NULL THEN 'awaiting_payment'
    WHEN expires_at <= now() AND (published_at IS NOT NULL OR paid_at IS NOT NULL) THEN 'expired'
    WHEN review_version IS NOT NULL THEN CASE
      WHEN review_ready AND published_at IS NOT NULL THEN 'pending_review'
      WHEN NOT review_ready AND review_decision IN ('changes_requested', 'rejected') THEN review_decision
      ELSE 'draft' END
    WHEN published_at IS NULL THEN 'draft' ELSE 'active' END`;

export const privateFields = `id, code, display_name AS "displayName", headline, location, summary, summary_blocks AS "summaryBlocks",
  category, subcategory_id AS "subcategoryId", details, whatsapp_number AS whatsapp,
  whatsapp_visible AS "whatsappVisible", chat_allowed AS "chatAllowed", contact_email AS "contactEmail",
  (share_cv AND EXISTS (SELECT FROM candidate_cv_files AS cv WHERE cv.id = shared_cv_id AND cv.is_current)) AS "shareCv",
  created_at AS "createdAt", listing_starts_at AS "publishedAt",
  CASE WHEN paid_at IS NOT NULL AND listing_starts_at IS NOT NULL THEN expires_at END AS "expiresAt",
  payment_requested_at AS "paymentRequestedAt", payment_amount AS "paymentAmount", payment_phone AS "paymentPhone",
  CASE WHEN payment_requested_at IS NOT NULL THEN COALESCE(payment_whatsapp_phone, (
    SELECT whatsapp_phone FROM promotion_settings WHERE singleton
  )) END AS "paymentWhatsappPhone",
  payment_years AS "paymentYears", payment_days AS "paymentDays", paid_at AS "paidAt",
  ${promotionStatus} AS status,
  (review_version IS NOT NULL) AS "reviewRequired",
  CASE WHEN NOT review_ready THEN review_message END AS "reviewMessage",
  CASE WHEN NOT review_ready THEN reviewed_at END AS "reviewedAt",
  CASE WHEN photo_version IS NOT NULL THEN '/api/auth/promotion/photo?ad=' || code || '&v=' || photo_version END AS "photoUrl"`;

async function findRegion(key) {
  const parts = regionKey(key);
  if (!parts) return null;
  const { rows: [region] } = await pool.query(
    `SELECT concat_ws(', ', districts.name, cities.name, provinces.name) AS name
     FROM cities JOIN provinces ON (provinces.country_code, provinces.code) = (cities.country_code, cities.province_code)
     LEFT JOIN districts ON (districts.country_code, districts.province_code, districts.city_code)
       = (cities.country_code, cities.province_code, cities.code) AND districts.code = $4
     WHERE cities.country_code = $1 AND cities.province_code = $2 AND cities.code = $3
       AND ($4::text IS NULL OR districts.code IS NOT NULL)`, parts
  );
  return region && { key, name: region.name };
}

async function findDomicile({ key, countryCode, countryName, provinceName, cityName }) {
  if (countryCode) {
    return { countryCode, provinceName, cityName,
      name: [cityName, provinceName, countryName].filter(Boolean).join(', '),
      publicName: [cityName, countryName].filter(Boolean).join(', ') };
  }
  if (!key) return null;
  if (key === 'country:ID') return { key, name: 'Indonesia' };
  if (key.startsWith('province:')) {
    const { rows: [province] } = await pool.query(
      'SELECT name FROM provinces WHERE country_code = $1 AND code = $2', ['ID', key.split(':')[2]]
    );
    return province && { key, name: province.name };
  }
  return findRegion(key);
}

async function findPlacement(key) {
  const { kind, country, province, groupId } = placementRegion(key);
  if (kind === 'city') return findRegion(key);
  const { rows: [region] } = kind === 'province'
    ? await pool.query('SELECT name FROM provinces WHERE country_code = $1 AND code = $2', [country, province])
    : await pool.query(
      `SELECT name FROM region_groups WHERE id = $1 AND active
       AND EXISTS (SELECT FROM region_group_cities WHERE region_group_id = region_groups.id)`, [groupId]
    );
  return region && { key, name: region.name };
}

export async function saveAd(req, res) {
  const ad = adInput(req.body);
  if (!ad) return res.status(400).json({ error: 'Periksa data iklan dan format kontak. Cantumkan kontak di bagian Kontak dan privasi.' });
  if (ad.error) return res.status(400).json({ error: ad.error });
  const { displayName, headline, summary, summaryBlocks, category, subcategoryId, details, phone, publish } = ad;
  if (publish && !details.domicile.countryCode && !details.domicile.key?.startsWith('district:ID:')) {
    return res.status(400).json({ error: 'Pilih provinsi, kabupaten/kota, dan kecamatan domisili dari daftar.' });
  }
  if (publish && details.domicile.countryCode && !details.domicile.cityName) {
    return res.status(400).json({ error: 'Isi nama kota domisili di negara yang dipilih.' });
  }
  if (publish && (!displayName || !headline || !summary || !category || !subcategoryId ||
      (!details.preferredCities.length && !details.relocate && !details.liveIn) ||
      !details.employmentTypes.length || !details.experience || !details.education)) {
    return res.status(400).json({ error: 'Lengkapi data wajib sebelum mengajukan iklan.' });
  }

  const [domicile, preferred, master] = await Promise.all([
    findDomicile(details.domicile),
    Promise.all(details.preferredCities.map(findPlacement)),
    pool.query(
      `SELECT ($1::text IS NULL OR EXISTS (SELECT FROM categories WHERE name = $1 AND candidate_listing_enabled))
         AND ($2::integer IS NULL OR EXISTS (SELECT FROM subcategories WHERE category = $1 AND id = $2))
         AND (SELECT count(*) FROM employment_types WHERE name = ANY($3)) = cardinality($3::text[])
         AND (SELECT count(*) FROM skills WHERE id = ANY($4)) = cardinality($4::integer[]) AS valid`,
      [category, subcategoryId, details.employmentTypes, details.skillIds]
    )
  ]);
  if ((details.domicile.key && !domicile) || preferred.some(region => !region) || !master.rows[0].valid) {
    return res.status(400).json({ error: 'Pilih kategori, tipe kerja, skill, dan lokasi dari daftar yang tersedia.' });
  }
  const recorded = { ...details, domicile, preferredCities: preferred };
  const result = await withSeekerAds(res.locals.seekerId, async client => {
    const current = await findOwnedAd(client, res.locals.seekerId, res.locals.adCode, true);
    if (!publish && current?.payment_requested_at && !current.paid_at) {
      return { status: 409, error: 'Simpan perubahan iklan menunggu pembayaran dengan melengkapi seluruh data wajib.' };
    }
    if (!current && res.locals.adCode) return { status: 404, error: 'Iklan Cari Kerja tidak ditemukan.' };
    if (current?.published_at && (!displayName || !headline || !summary)) {
      return { status: 400, error: 'Nama, judul, dan ringkasan harus tetap diisi saat mengubah iklan yang pernah tayang.' };
    }
    if (publish && (!current || current.moderated_at)) {
      return { status: 409, error: 'Iklan belum tersedia untuk diajukan.' };
    }
    if (publish && !ad.whatsappVisible && !ad.chatAllowed && !(ad.email ?? (ad.email === undefined && current.contact_email))) {
      return { status: 400, error: 'Aktifkan minimal satu cara untuk dihubungi.' };
    }
    let action = 'save';
    let settings;
    if (publish && current.paid_at) {
      if (current.expired) return { status: 409, error: 'Masa tayang berbayar sudah habis. Buat iklan baru untuk tayang kembali.' };
      action = 'resume';
    } else if (publish && !current.payment_requested_at) {
      if (current.live) {
        action = 'resume';
      } else {
        settings = await readPromotionSettings(client);
        const { rows: [slots] } = await client.query(
          `SELECT count(*)::integer AS used FROM candidate_promotions
           WHERE user_id = $1 AND code <> $2 AND paid_at IS NULL
             AND published_at IS NOT NULL AND hired_at IS NULL AND expires_at > now()`,
          [res.locals.seekerId, current.code]
        );
        if (slots.used < settings.freeLimit) {
          action = current.listing_starts_at && !current.expired && !current.hired_at ? 'resume' : 'free';
        } else if (promotionPaymentsAvailable(settings)) {
          action = 'quote';
        } else {
          return { status: 409, error: 'Jatah iklan gratis sedang digunakan. Kelola iklan sebelumnya dari Iklan Cari Kerja Saya. Pembayaran iklan tambahan belum tersedia.' };
        }
      }
    }
    const target = current?.code ?? await createOwnedAd(client, res.locals.seekerId);
    const { rows: [promotion] } = await client.query(
      `UPDATE candidate_promotions SET display_name = $2, headline = $3,
         location = COALESCE(NULLIF($4, ''), location), summary = $5, category = $6, subcategory_id = $7,
         whatsapp_number = $8, details = $9, whatsapp_visible = $10, chat_allowed = $11, share_cv = $12,
         shared_cv_id = CASE WHEN $12 THEN (SELECT id FROM candidate_cv_files WHERE user_id = $18 AND is_current) END,
         contact_email = CASE WHEN $14 THEN $13 ELSE contact_email END, updated_at = now(),
         listing_starts_at = CASE WHEN $15 = 'free' THEN NULL ELSE listing_starts_at END,
         published_at = CASE WHEN $15 IN ('free', 'resume') THEN COALESCE(published_at, now()) ELSE published_at END,
         expires_at = CASE WHEN $15 = 'free' THEN now() + interval '20 years' ELSE expires_at END,
         hired_at = CASE WHEN $15 IN ('free', 'resume') THEN NULL ELSE hired_at END,
         payment_requested_at = CASE WHEN $15 = 'quote' THEN now() ELSE payment_requested_at END,
         payment_amount = CASE WHEN $15 = 'quote' THEN $16 ELSE payment_amount END,
         payment_phone = CASE WHEN $15 = 'quote' THEN $17 ELSE payment_phone END,
         payment_years = CASE WHEN $15 = 'quote' THEN $19 ELSE payment_years END,
         payment_whatsapp_phone = CASE WHEN $15 = 'quote' THEN $20 ELSE payment_whatsapp_phone END,
         summary_blocks = CASE WHEN $22 OR summary IS DISTINCT FROM $5 THEN $21::jsonb ELSE summary_blocks END,
         review_version = CASE WHEN $23 OR review_version IS NOT NULL OR listing_starts_at IS NOT NULL OR published_at IS NOT NULL
           THEN gen_random_uuid() ELSE review_version END,
         review_ready = $23
       WHERE code = $1 AND user_id = $18 RETURNING ${privateFields}`,
      [target, displayName, headline, domicile?.name ?? '', summary, category, subcategoryId, phone, JSON.stringify(recorded),
        ad.whatsappVisible, ad.chatAllowed, ad.shareCv, ad.email ?? null, ad.email !== undefined, action,
        settings?.priceRupiah ?? null, settings?.walletPhone ?? null, res.locals.seekerId, settings?.paidYears ?? null,
        settings?.whatsappPhone ?? null, summaryBlocks ? JSON.stringify(summaryBlocks) : null,
        req.body?.summaryBlocks !== undefined, publish]
    );
    return { promotion };
  });
  if (result.error) return res.status(result.status).json({ error: result.error });
  res.json(result);
}

export async function withSeekerAds(user, action) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(364813, $1)', [user]);
    const result = await action(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function findOwnedAd(db, user, code, lock = false) {
  const { rows: [ad] } = await db.query(
    `SELECT *, (expires_at <= now()) IS TRUE AS expired,
       (published_at IS NOT NULL AND expires_at > now() AND hired_at IS NULL) IS TRUE AS live
     FROM candidate_promotions WHERE user_id = $1 AND ($2::uuid IS NULL OR code = $2)
     ORDER BY id DESC LIMIT 1 ${lock ? 'FOR UPDATE' : ''}`, [user, code ?? null]
  );
  return ad;
}

export async function createOwnedAd(db, user) {
  const code = randomUUID();
  await db.query('INSERT INTO candidate_promotions (code, user_id) VALUES ($1, $2)', [code, user]);
  return code;
}
