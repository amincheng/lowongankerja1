import { Router } from 'express';
import { requireSuperAdmin } from '../auth/routes.js';
import { normalizeEmail } from '../staff-posting/mail.js';
import { activationSender, canSave, createMailer, readSettings, saveSettings, site } from './settings.js';

export const emailAdmin = Router();
emailAdmin.use(requireSuperAdmin);

function describe(config) {
  return {
    canSave, site: site?.origin, source: config?.saved ? 'dashboard' : config ? 'server' : 'none',
    enabled: config?.enabled ?? false, name: config?.name ?? 'Lowongan1', from: config?.from ?? activationSender,
    host: config?.host ?? '', port: config?.port ?? 587, secure: config?.secure ?? false,
    username: config?.username ?? activationSender, hasPassword: Boolean(config?.password), activationSender
  };
}

emailAdmin.use(async (_req, res, next) => {
  try {
    res.locals.config = await readSettings();
  } catch {
    return res.status(503).json({ error: 'Pengaturan tidak dapat dibaca. Periksa migrasi database dan kunci SMTP_SETTINGS_KEY di server.' });
  }
  next();
});

emailAdmin.get('/', (_req, res) => res.json(describe(res.locals.config)));

emailAdmin.put('/', async (req, res) => {
  if (!canSave) return res.status(503).json({ error: 'Siapkan SMTP_SETTINGS_KEY di server terlebih dahulu.' });
  const previous = res.locals.config;
  const { enabled, secure, port, password, name, username, host, from } = req.body ?? {};
  const validText = (value, max) => typeof value === 'string' && value.trim() && value.length <= max && !/[\x00-\x1f\x7f]/.test(value);
  if (typeof enabled !== 'boolean' || typeof secure !== 'boolean' || !normalizeEmail(from) ||
      !validText(name, 80) || !validText(username, 254) || !validText(host, 253) ||
      !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(host) ||
      ![465, 587, 2525].includes(port) || (port === 465) !== secure) {
    return res.status(400).json({ error: 'Periksa nama, email, host SMTP, port, enkripsi, dan username.' });
  }
  const config = { name: name.trim(), from: normalizeEmail(from), host: host.toLowerCase(), username: username.trim(), port, secure, enabled };
  const unchanged = previous && ['host', 'username', 'secure', 'port'].every(field => config[field] === previous[field]);
  config.password = password === '' && unchanged ? previous.password : password;
  if (!validText(config.password, 2048)) return res.status(400).json({ error: 'Masukkan kata sandi SMTP saat mengatur atau mengubah koneksi.' });
  await saveSettings(config);
  res.json(describe({ ...config, saved: true }));
});

emailAdmin.post('/test', async (req, res) => {
  const config = res.locals.config;
  const to = normalizeEmail(req.body?.to);
  if (!config) return res.status(503).json({ error: 'Simpan konfigurasi SMTP sebelum mengirim email percobaan.' });
  if (!to) return res.status(400).json({ error: 'Isi email tujuan yang valid.' });
  const activation = req.body.activation === true;
  try {
    const mailer = await createMailer(config);
    const result = await mailer.sendMail({
      from: { name: config.name, address: activation ? activationSender : config.from },
      to: { name: '', address: to },
      subject: activation ? 'Tes email aktivasi akun Lowongan1' : 'Tes pengiriman email Lowongan1',
      text: activation ? 'Email percobaan untuk memeriksa pengiriman email aktivasi akun Lowongan1.' :
        'Email percobaan dari dashboard Super Admin Lowongan1.'
    });
    if (!result.accepted?.length) throw new Error();
    res.json({ message: 'Server SMTP menerima email percobaan. Periksa kotak masuk dan folder spam.' });
  } catch (error) {
    res.status(502).json({ error: error.code === 'EAUTH' ? 'Login SMTP gagal. Periksa username dan kata sandi SMTP.' :
      'Pengiriman gagal. Periksa host publik, port, enkripsi, izin pengirim, dan alamat tujuan.' });
  }
});
