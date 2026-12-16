import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { syncBuiltinESMExports } from 'node:module';
import test from 'node:test';
import nodemailer from 'nodemailer';
import { pool } from '../server/database/pool.js';
import { issueCaptcha } from '../server/modules/auth/captcha.js';

test('pendaftaran umum menghormati mode aktivasi dan pendaftaran Cari Kerja tetap memakai email', async t => {
  const env = { ...process.env };
  delete process.env.REGISTRATION_ACTIVATION_MODE;
  delete process.env.SMTP_URL;
  process.env.PUBLIC_SITE_URL = 'https://example.test';
  const randomInt = crypto.randomInt;
  t.mock.method(crypto, 'randomInt', (...args) => args[0] === 100000 ? 42 : randomInt(...args));
  syncBuiltinESMExports();
  t.after(() => {
    for (const name of ['REGISTRATION_ACTIVATION_MODE', 'SMTP_URL', 'PUBLIC_SITE_URL']) {
      if (env[name] === undefined) delete process.env[name];
      else process.env[name] = env[name];
    }
    t.mock.restoreAll();
    syncBuiltinESMExports();
  });

  const email = 'sample+job@gmail.com';
  const ip = '192.0.2.10';
  const created = [];
  t.mock.method(pool, 'query', async (sql, values) => {
    if (sql.includes('FROM email_settings')) return { rows: [] };
    if (sql.includes('FROM countries')) return { rowCount: 1 };
    assert.match(sql, /VALUES \(\$1, \$2, \$3, false, true, \$10,/);
    created.push(values);
    return { rows: [{ email }] };
  });

  async function register(auth, fields = {}, path = '/register-job-seeker') {
    const { captchaId } = await issueCaptcha(ip);
    const body = { captchaId, captchaAnswer: '00042', email, password: 'sample-password', ...fields };
    return new Promise((resolve, reject) => {
      auth.handle({ method: 'POST', url: path, path, ip, body }, {
        set() {},
        status(code) { this.code = code; return this; },
        json(data) { resolve({ code: this.code, data }); }
      }, error => reject(error ?? new Error('Rute pendaftaran tidak ditemukan.')));
    });
  }

  const { auth: emailAuth } = await import('../server/modules/auth/routes.js');
  assert.equal((await register(emailAuth)).code, 503);
  assert.equal(created.length, 0);

  process.env.REGISTRATION_ACTIVATION_MODE = 'admin';
  const { auth: adminAuth } = await import('../server/modules/auth/routes.js?admin-registration-test');
  assert.deepEqual(await register(adminAuth), { code: 201, data: { email, activation: 'admin', sent: false } });
  assert.equal(created.length, 1);
  assert.deepEqual(created[0].slice(-2), [null, false]);

  const promotion = { registrationSource: 'promotion',
    seekerProfile: { name: 'Contoh Pencari Kerja', countryCode: 'ID', whatsapp: '081234567890' } };
  for (const [address, fields, path] of [
    [' SAMPLE@YOPMAIL.COM ', {}, '/register-job-seeker'],
    ['sample@inbox.mailinator.com', {}, '/register-employer'],
    ['sample@mail.tm', promotion, '/register-job-seeker']
  ]) {
    const rejected = await register(adminAuth, { ...fields, email: address }, path);
    assert.equal(rejected.code, 400);
    assert.match(rejected.data.error, /Email sementara/);
  }
  assert.equal((await register(adminAuth, promotion)).code, 503);
  assert.equal((await register(adminAuth, {}, '/register-employer')).code, 503);
  assert.equal(created.length, 1);

  let message;
  process.env.SMTP_URL = 'smtps://smtp.example.test:465';
  t.mock.method(nodemailer, 'createTransport', () => ({
    sendMail: async data => {
      message = data;
      return { accepted: [email] };
    }
  }));
  assert.deepEqual(await register(adminAuth, promotion), { code: 201, data: { email, activation: 'email', sent: true } });
  assert.match(created[1].at(-2), /^[0-9a-f]{64}$/);
  assert.equal(created[1].at(-1), true);
  assert.match(message.text, /https:\/\/example\.test\/pasang-iklan-cari-kerja#aktivasi=[0-9a-f]{64}/);

  assert.equal((await register(adminAuth, {}, '/register-employer')).code, 201);
  assert.equal(created[2][2], 'employer');
  assert.match(created[2].at(-2), /^[0-9a-f]{64}$/);
  assert.match(message.text, /menunggu persetujuan pengelola/);
});
