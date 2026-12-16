import { pool } from '../../database/pool.js';
import { mailConfig } from '../email/settings.js';
import { sendPromotionReminder } from '../staff-posting/mail.js';
import { activeCandidate, promotionVisible } from './visibility.js';

async function sendReminders(config) {
  const { rows: ads } = await pool.query(
    `WITH due AS (
       SELECT promotion.code, users.email FROM candidate_promotions AS promotion JOIN users ON users.id = promotion.user_id
       WHERE ${activeCandidate} AND ${promotionVisible} AND promotion.paid_at IS NOT NULL AND expires_at <= now() + interval '3 days'
         AND reminder_sent_at IS NULL AND (reminder_claimed_at IS NULL OR reminder_claimed_at < now() - interval '1 hour')
       ORDER BY expires_at LIMIT 20 FOR UPDATE OF promotion SKIP LOCKED
     )
     UPDATE candidate_promotions AS promotion SET reminder_claimed_at = now() FROM due
     WHERE promotion.code = due.code
     RETURNING promotion.code, due.email, expires_at, expires_at::text AS expiry_key`
  );
  for (const ad of ads) {
    try {
      const { rowCount } = await pool.query(
        `SELECT FROM candidate_promotions AS promotion JOIN users ON users.id = promotion.user_id
         WHERE promotion.code = $1 AND expires_at = $2 AND ${promotionVisible} AND ${activeCandidate}`,
        [ad.code, ad.expiry_key]
      );
      if (!rowCount) continue;
      await sendPromotionReminder(config, ad.email, ad.expires_at);
      await pool.query(
        'UPDATE candidate_promotions SET reminder_sent_at = now() WHERE code = $1 AND expires_at = $2',
        [ad.code, ad.expiry_key]
      );
    } catch (error) {
      console.error('Pengingat iklan Cari Kerja belum terkirim.', error.code ?? error.name);
    }
  }
}

export async function runPromotionMaintenance() {
  await pool.query(`DELETE FROM promotion_whatsapp_challenges WHERE expires_at <= now();
    DELETE FROM promotion_otp_requests WHERE requested_at < now() - interval '2 days';
    DELETE FROM promotion_contact_reveals WHERE revealed_at < now() - interval '2 days'`);
  const config = await mailConfig();
  if (config) await sendReminders(config);
}

export function startPromotionMaintenance() {
  const run = () => runPromotionMaintenance().catch(error => console.error('Pemeliharaan Cari Kerja gagal.', error.code ?? error.name));
  setTimeout(run, 30000).unref();
  setInterval(run, 15 * 60000).unref();
}
