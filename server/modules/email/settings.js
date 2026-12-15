import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import ipaddr from 'ipaddr.js';
import nodemailer from 'nodemailer';
import { pool } from '../../database/pool.js';

const secret = process.env.SMTP_SETTINGS_KEY ?? '';
const key = /^[a-f0-9]{64}$/i.test(secret) ? Buffer.from(secret, 'hex') : null;
export const canSave = Boolean(key);
const url = URL.parse(process.env.PUBLIC_SITE_URL ?? '');
export const site = url?.protocol === 'https:' && !url.username && !url.password ? url : null;
export const activationSender = 'admin@lowongan1.com';

function environmentConfig() {
  const smtp = URL.parse(process.env.SMTP_URL ?? '');
  if (!smtp?.hostname || !['smtp:', 'smtps:'].includes(smtp.protocol)) return null;
  const secure = smtp.protocol === 'smtps:';
  try {
    return {
      name: 'Lowongan1', from: process.env.SMTP_FROM || activationSender, host: smtp.hostname,
      port: Number(smtp.port) || (secure ? 465 : 587), secure, enabled: true,
      username: decodeURIComponent(smtp.username), password: decodeURIComponent(smtp.password)
    };
  } catch {
    return null;
  }
}

export async function readSettings(db = pool) {
  const { rows: [row] } = await db.query('SELECT encrypted_config FROM email_settings WHERE singleton');
  if (!row) return environmentConfig();
  if (!key) throw new Error('SMTP_SETTINGS_KEY unavailable');
  const data = Buffer.from(row.encrypted_config, 'base64');
  const decipher = createDecipheriv('aes-256-gcm', key, data.subarray(0, 12));
  decipher.setAuthTag(data.subarray(12, 28));
  const json = Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]);
  return { ...JSON.parse(json.toString()), saved: true };
}

export async function saveSettings(config) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(config)), cipher.final()]);
  const data = Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64');
  await pool.query(`INSERT INTO email_settings (encrypted_config) VALUES ($1)
    ON CONFLICT (singleton) DO UPDATE SET encrypted_config = excluded.encrypted_config`, [data]);
}

export async function mailConfig(db = pool) {
  if (!site) return null;
  try {
    const config = await readSettings(db);
    return config?.enabled ? config : null;
  } catch {
    console.error('Pengaturan email tidak dapat dibaca. Periksa migrasi dan SMTP_SETTINGS_KEY.');
    return null;
  }
}

export async function createMailer(config) {
  const { host, port, secure, username, password } = config;
  let address = host;
  if (config.saved) {
    // Pin the checked address for this connection, keeping the hostname for certificate validation.
    address = (await lookup(host)).address;
    if (ipaddr.process(address).range() !== 'unicast') throw new Error('Host SMTP harus publik.');
  }
  return nodemailer.createTransport({
    host: address, port, secure, requireTLS: !secure,
    ...(config.saved && { tls: { servername: host } }),
    auth: username ? { user: username, pass: password } : undefined,
    connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 12000
  });
}
