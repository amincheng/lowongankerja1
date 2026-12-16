import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { pool } from '../../database/pool.js';
import { normalizePromotionWhatsApp } from './validation.js';
import { findOwnedAd, privateFields } from './ads.js';

export const whatsappVerification = Router();
const service = process.env.TWILIO_VERIFY_SERVICE_SID ?? '';
const key = process.env.TWILIO_API_KEY_SID ?? '';
const secret = process.env.TWILIO_API_KEY_SECRET ?? '';
export const whatsappEnabled = /^VA[0-9a-f]{32}$/i.test(service) && /^SK[0-9a-f]{32}$/i.test(key) && Boolean(secret);

async function verifyRequest(resource, data) {
  const response = await fetch('https://verify.twilio.com/v2/Services/' + service + '/' + resource, {
    method: 'POST', body: new URLSearchParams(data), signal: AbortSignal.timeout(8000),
    headers: { Authorization: 'Basic ' + Buffer.from(key + ':' + secret).toString('base64') }
  });
  if (resource === 'VerificationCheck' && [400, 404].includes(response.status)) return null;
  if (!response.ok) throw Error('Verify request failed: HTTP ' + response.status);
  return response.json();
}

whatsappVerification.use((_req, res, next) => {
  if (!whatsappEnabled) return res.status(503).json({ error: 'Verifikasi WhatsApp belum dikonfigurasi. Anda bisa menyimpan draf.' });
  next();
});

async function reserveRequest(user, number, attempt, adCode) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(364810, $1)', [user]);
    await client.query('SELECT pg_advisory_xact_lock(364811, hashtext($1))', [number]);
    const { rowCount } = await client.query(
      `SELECT FROM candidate_promotions WHERE user_id = $1 AND whatsapp_number = $2
       AND verified_whatsapp IS DISTINCT FROM $2 AND code = $3`, [user, number, adCode]
    );
    if (!rowCount) {
      await client.query('ROLLBACK');
      return 409;
    }
    const { rows: [limit] } = await client.query(
      `SELECT
         (SELECT count(*) FROM promotion_otp_requests WHERE user_id = $1 AND requested_at > now() - interval '1 day') >= 5
         OR (SELECT count(*) FROM promotion_otp_requests WHERE number = $2 AND requested_at > now() - interval '1 day') >= 5
         OR EXISTS (SELECT FROM promotion_otp_requests WHERE (user_id = $1 OR number = $2)
           AND requested_at > now() - interval '60 seconds') AS reached`, [user, number]
    );
    if (limit.reached) {
      await client.query('ROLLBACK');
      return 429;
    }
    await client.query('INSERT INTO promotion_otp_requests (user_id, number) VALUES ($1, $2)', [user, number]);
    await client.query(
      `INSERT INTO promotion_whatsapp_challenges (user_id, number, attempt_id, promotion_code, expires_at)
       VALUES ($1, $2, $3, $4, now() + interval '10 minutes')
       ON CONFLICT (user_id) DO UPDATE SET number = EXCLUDED.number, attempt_id = EXCLUDED.attempt_id,
         expires_at = EXCLUDED.expires_at, promotion_code = EXCLUDED.promotion_code, provider_id = NULL, checks = 0`, [user, number, attempt, adCode]
    );
    await client.query('COMMIT');
    return 202;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

whatsappVerification.post('/send', async (req, res) => {
  const number = normalizePromotionWhatsApp(req.body?.whatsapp);
  if (!number) return res.status(400).json({ error: 'Masukkan nomor WhatsApp aktif.' });
  const user = res.locals.seekerId;
  const attempt = randomUUID();
  const ad = await findOwnedAd(pool, user, res.locals.adCode);
  if (!ad) return res.status(404).json({ error: 'Simpan draf iklan terlebih dahulu.' });
  const status = await reserveRequest(user, number, attempt, ad.code);
  if (status === 409) return res.status(status).json({ error: 'Simpan nomor ini di draf terlebih dahulu, atau gunakan nomor yang sudah terverifikasi.' });
  if (status === 429) return res.status(status).json({ error: 'Tunggu sebelum meminta kode baru. Maksimal lima pengiriman per hari.' });
  try {
    const result = await verifyRequest('Verifications', { To: number, Channel: 'whatsapp' });
    if (result.channel !== 'whatsapp' || result.to !== number || result.status !== 'pending' ||
        !/^VE[0-9a-f]{32}$/i.test(result.sid ?? '')) throw Error('Unexpected verification response');
    await pool.query('UPDATE promotion_whatsapp_challenges SET provider_id = $2 WHERE user_id = $1 AND attempt_id = $3',
      [user, result.sid, attempt]);
    res.status(202).json({ sent: true });
  } catch (error) {
    console.error('Pengiriman OTP WhatsApp gagal.', error.name);
    res.status(502).json({ error: 'Kode WhatsApp belum dapat dikirim. Coba lagi sesaat.' });
  }
});

whatsappVerification.post('/check', async (req, res) => {
  const code = req.body?.code;
  if (typeof code !== 'string' || !/^\d{4,10}$/.test(code)) return res.status(400).json({ error: 'Masukkan kode verifikasi.' });
  const user = res.locals.seekerId;
  const ad = await findOwnedAd(pool, user, res.locals.adCode);
  if (!ad) return res.status(404).json({ error: 'Iklan Cari Kerja tidak tersedia.' });
  const { rows: [challenge] } = await pool.query(
    `UPDATE promotion_whatsapp_challenges AS challenge SET checks = checks + 1 FROM candidate_promotions AS ad
     WHERE challenge.user_id = $1 AND ad.user_id = $1 AND ad.code = $2
       AND challenge.promotion_code = ad.code AND challenge.number = ad.whatsapp_number
       AND challenge.expires_at > now() AND challenge.provider_id IS NOT NULL AND challenge.checks < 5
     RETURNING challenge.provider_id, challenge.number, challenge.attempt_id`, [user, ad.code]
  );
  if (!challenge) return res.status(409).json({ error: 'Kode kedaluwarsa atau batas percobaan tercapai. Minta kode baru.' });
  let result;
  try {
    result = await verifyRequest('VerificationCheck', { Code: code, VerificationSid: challenge.provider_id });
  } catch (error) {
    console.error('Pemeriksaan OTP WhatsApp gagal.', error.name);
    return res.status(502).json({ error: 'Kode belum dapat diperiksa. Coba lagi.' });
  }
  if (result?.status !== 'approved' || result.to !== challenge.number ||
      result.sid !== challenge.provider_id || result.channel !== 'whatsapp') {
    return res.status(400).json({ error: 'Kode salah atau sudah kedaluwarsa.' });
  }
  const { rows: [promotion] } = await pool.query(
    `WITH approved AS (
       DELETE FROM promotion_whatsapp_challenges WHERE user_id = $1 AND attempt_id = $2 AND expires_at > now()
       RETURNING number, promotion_code
     )
     UPDATE candidate_promotions AS ad SET verified_whatsapp = approved.number
     FROM approved WHERE ad.user_id = $1 AND ad.code = approved.promotion_code AND ad.whatsapp_number = approved.number RETURNING ${privateFields}`,
    [user, challenge.attempt_id]
  );
  if (!promotion) return res.status(409).json({ error: 'Nomor berubah atau kode kedaluwarsa. Minta kode baru.' });
  res.json({ promotion });
});
