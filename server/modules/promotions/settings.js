import { pool } from '../../database/pool.js';
import { normalizeIndonesianMobile } from '../../indonesian-mobile.js';

const fields = `wallet_phone AS "walletPhone", whatsapp_phone AS "whatsappPhone",
  price_rupiah AS "priceRupiah", free_limit AS "freeLimit", paid_years AS "paidYears"`;

export async function readPromotionSettings(db = pool) {
  return (await db.query('SELECT ' + fields + ' FROM promotion_settings WHERE singleton')).rows[0];
}

export const promotionPaymentsAvailable = settings => Boolean(settings.walletPhone && settings.whatsappPhone && settings.priceRupiah > 0);

export async function savePromotionSettings(req, res) {
  const { walletPhone = '', whatsappPhone, priceRupiah, freeLimit, paidYears } = req.body ?? {};
  const wallet = normalizeIndonesianMobile(walletPhone);
  const whatsapp = normalizeIndonesianMobile(whatsappPhone);
  const between = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
  if ((walletPhone !== '' && !wallet) || (whatsappPhone !== undefined && whatsappPhone !== '' && !whatsapp) ||
      !between(priceRupiah, 0, 1000000000) ||
      !between(freeLimit, 0, 100) || !between(paidYears, 1, 100)) {
    return res.status(400).json({ error: 'Periksa nomor HP Indonesia, tarif, kuota gratis, dan masa aktif dalam tahun.' });
  }
  const { rows: [settings] } = await pool.query(
    `UPDATE promotion_settings SET wallet_phone = $1, price_rupiah = $2, free_limit = $3, paid_years = $4,
       whatsapp_phone = CASE WHEN $6 THEN $5::text ELSE whatsapp_phone END
     WHERE singleton AND ($1::text IS NULL OR $1::text IS DISTINCT FROM CASE WHEN $6 THEN $5::text ELSE whatsapp_phone END)
     RETURNING ${fields}`,
    [wallet, priceRupiah, freeLimit, paidYears, whatsapp, whatsappPhone !== undefined]
  );
  if (!settings) return res.status(400).json({ error: 'Gunakan nomor e-wallet dan nomor WhatsApp yang berbeda.' });
  res.json({ settings });
}
