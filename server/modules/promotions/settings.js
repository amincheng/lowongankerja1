import { pool } from '../../database/pool.js';
import { normalizeIndonesianMobile } from '../../indonesian-mobile.js';

const fields = 'wallet_phone AS "walletPhone", price_rupiah AS "priceRupiah", free_limit AS "freeLimit", paid_years AS "paidYears"';

export async function readPromotionSettings(db = pool) {
  return (await db.query('SELECT ' + fields + ' FROM promotion_settings WHERE singleton')).rows[0];
}

export async function savePromotionSettings(req, res) {
  const { walletPhone = '', priceRupiah, freeLimit, paidYears } = req.body ?? {};
  const phone = walletPhone === '' ? null : normalizeIndonesianMobile(walletPhone);
  const between = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
  if ((walletPhone !== '' && !phone) || !between(priceRupiah, 0, 1000000000) ||
      !between(freeLimit, 0, 100) || !between(paidYears, 1, 100)) {
    return res.status(400).json({ error: 'Periksa nomor HP Indonesia, tarif, kuota gratis, dan masa aktif dalam tahun.' });
  }
  const { rows: [settings] } = await pool.query(
    'UPDATE promotion_settings SET wallet_phone = $1, price_rupiah = $2, free_limit = $3, paid_years = $4 WHERE singleton RETURNING ' + fields,
    [phone, priceRupiah, freeLimit, paidYears]
  );
  res.json({ settings });
}
