import { randomUUID } from 'node:crypto';
import { pool } from '../../database/pool.js';
import { adInput, regionKey } from './validation.js';

export const privateFields = `code, display_name AS "displayName", headline, location, summary,
  category, subcategory_id AS "subcategoryId", details, whatsapp_number AS whatsapp,
  COALESCE(verified_whatsapp = whatsapp_number, false) AS "whatsappVerified",
  whatsapp_visible AS "whatsappVisible", chat_allowed AS "chatAllowed", contact_email AS "contactEmail",
  (share_cv AND EXISTS (SELECT FROM candidate_cv_files AS cv WHERE cv.id = shared_cv_id AND cv.is_current)) AS "shareCv",
  expires_at AS "expiresAt", published_at AS "publishedAt",
  CASE WHEN moderated_at IS NOT NULL THEN 'hidden' WHEN hired_at IS NOT NULL THEN 'hired'
    WHEN published_at IS NULL THEN 'draft' WHEN expires_at <= now() THEN 'expired' ELSE 'active' END AS status,
  CASE WHEN photo_version IS NOT NULL THEN '/api/auth/promotion/photo?v=' || photo_version END AS "photoUrl"`;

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

export async function saveAd(req, res) {
  const ad = adInput(req.body);
  if (!ad) return res.status(400).json({ error: 'Periksa data iklan dan format kontak. Cantumkan kontak di bagian Kontak dan privasi.' });
  if (ad.error) return res.status(400).json({ error: ad.error });
  const { displayName, headline, summary, category, subcategoryId, details, phone, publish } = ad;
  if (publish && !details.domicile.countryCode && !details.domicile.key?.startsWith('district:ID:')) {
    return res.status(400).json({ error: 'Pilih provinsi, kabupaten/kota, dan kecamatan domisili dari daftar.' });
  }
  if (publish && details.domicile.countryCode && !details.domicile.cityName) {
    return res.status(400).json({ error: 'Isi nama kota domisili di negara yang dipilih.' });
  }
  if (publish && (!displayName || !headline || !summary || !category || !subcategoryId ||
      (!details.preferredCities.length && !details.relocate && !details.liveIn) ||
      !details.employmentTypes.length || !details.experience || !details.education || !phone ||
      (!ad.whatsappVisible && !ad.chatAllowed && ad.email === null))) {
    return res.status(400).json({ error: 'Lengkapi data wajib dan aktifkan minimal satu cara untuk dihubungi.' });
  }

  const [domicile, preferred, master] = await Promise.all([
    findDomicile(details.domicile),
    Promise.all(details.preferredCities.map(findRegion)),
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
  const { rows: [promotion] } = await pool.query(
    `WITH current_ad AS (
       SELECT user_id, contact_email FROM candidate_promotions WHERE user_id = $1 AND verified_whatsapp = $9 AND whatsapp_number = $9
         AND moderated_at IS NULL FOR UPDATE
     )
     INSERT INTO candidate_promotions (user_id, code, display_name, headline, location, summary, category,
       subcategory_id, whatsapp_number, details, whatsapp_visible, chat_allowed, share_cv, shared_cv_id, contact_email)
     SELECT $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13,
       CASE WHEN $13 THEN (SELECT id FROM candidate_cv_files WHERE user_id = $1 AND is_current) END, $15
     WHERE NOT $14 OR EXISTS (SELECT FROM current_ad
       WHERE $11 OR $12 OR (CASE WHEN $16 THEN $15 ELSE contact_email END) IS NOT NULL)
     ON CONFLICT (user_id) DO UPDATE SET display_name = EXCLUDED.display_name, headline = EXCLUDED.headline,
       location = COALESCE(NULLIF(EXCLUDED.location, ''), candidate_promotions.location),
       summary = EXCLUDED.summary, category = EXCLUDED.category,
       subcategory_id = EXCLUDED.subcategory_id, details = EXCLUDED.details,
       whatsapp_number = EXCLUDED.whatsapp_number, whatsapp_visible = EXCLUDED.whatsapp_visible,
       whatsapp_access_version = CASE
         WHEN candidate_promotions.whatsapp_number IS DISTINCT FROM EXCLUDED.whatsapp_number
           OR candidate_promotions.whatsapp_visible IS DISTINCT FROM EXCLUDED.whatsapp_visible THEN gen_random_uuid()
         ELSE candidate_promotions.whatsapp_access_version END,
       chat_allowed = EXCLUDED.chat_allowed,
       contact_email = CASE WHEN $16 THEN EXCLUDED.contact_email ELSE candidate_promotions.contact_email END,
       share_cv = EXCLUDED.share_cv, shared_cv_id = EXCLUDED.shared_cv_id, updated_at = now(),
       verified_whatsapp = CASE WHEN candidate_promotions.verified_whatsapp = EXCLUDED.whatsapp_number
         THEN candidate_promotions.verified_whatsapp END,
       published_at = CASE WHEN $14 THEN
         CASE WHEN candidate_promotions.expires_at > now() AND candidate_promotions.hired_at IS NULL
           THEN COALESCE(candidate_promotions.published_at, now()) ELSE now() END END,
       expires_at = CASE WHEN $14 THEN
         CASE WHEN candidate_promotions.expires_at > now() AND candidate_promotions.hired_at IS NULL
           AND candidate_promotions.published_at IS NOT NULL THEN candidate_promotions.expires_at
           ELSE now() + interval '30 days' END ELSE candidate_promotions.expires_at END,
       reminder_sent_at = CASE WHEN $14 AND (candidate_promotions.expires_at > now()
         AND candidate_promotions.published_at IS NOT NULL AND candidate_promotions.hired_at IS NULL)
         THEN candidate_promotions.reminder_sent_at END,
       reminder_claimed_at = CASE WHEN $14 AND candidate_promotions.expires_at > now()
         AND candidate_promotions.published_at IS NOT NULL AND candidate_promotions.hired_at IS NULL
         THEN candidate_promotions.reminder_claimed_at END, hired_at = CASE WHEN NOT $14 THEN candidate_promotions.hired_at END
     RETURNING ${privateFields}`,
    [res.locals.seekerId, randomUUID(), displayName, headline, domicile?.name ?? '', summary, category, subcategoryId,
      phone, JSON.stringify(recorded), ad.whatsappVisible, ad.chatAllowed, ad.shareCv, publish, ad.email ?? null, ad.email !== undefined]
  );

  if (!promotion) return res.status(409).json({
    error: 'Iklan dapat diterbitkan setelah nomor WhatsApp terverifikasi, minimal satu kontak aktif, dan iklan tidak disembunyikan pengelola.'
  });
  res.json({ promotion });
}
