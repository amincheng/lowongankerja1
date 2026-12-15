import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { syncBuiltinESMExports } from 'node:module';
import test from 'node:test';
import { consumeCaptcha, issueCaptcha } from '../server/modules/auth/captcha.js';

test('CAPTCHA login sekali pakai, terikat IP, dan berlaku lima menit', async t => {
  const random = crypto.randomInt;
  t.mock.method(crypto, 'randomInt', (...args) => args[0] === 100000 ? 123 : random(...args));
  syncBuiltinESMExports();
  t.after(() => {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  });
  const ip = '192.0.2.1';
  const challenge = await issueCaptcha(ip);
  assert.deepEqual(Object.keys(challenge).sort(), ['captchaId', 'image']);
  assert.match(challenge.image, /^data:image\/png;base64,iVBOR/);
  const answer = { captchaId: challenge.captchaId, captchaAnswer: '00123' };
  assert.equal(consumeCaptcha(ip, {}), false);
  assert.equal(consumeCaptcha('192.0.2.2', answer), false);
  assert.equal(consumeCaptcha(ip, answer), true);
  assert.equal(consumeCaptcha(ip, answer), false);

  const second = await issueCaptcha(ip);
  assert.equal(consumeCaptcha(ip, { captchaId: second.captchaId, captchaAnswer: '99999' }), false);
  assert.equal(consumeCaptcha(ip, { ...answer, captchaId: second.captchaId }), false);

  const expired = await issueCaptcha(ip);
  const now = Date.now();
  t.mock.method(Date, 'now', () => now + 300000);
  assert.equal(consumeCaptcha(ip, { ...answer, captchaId: expired.captchaId }), false);
});

test('pendaftaran pencari kerja dan pemberi kerja menolak CAPTCHA kosong atau salah', async () => {
  const { auth } = await import('../server/modules/auth/routes.js');
  const ip = '192.0.2.2';
  for (const url of ['/register-job-seeker', '/register-employer']) {
    const { captchaId } = await issueCaptcha(ip);
    for (const fields of [{}, { captchaId, captchaAnswer: 'abcde' }]) {
      const body = { email: 'test@example.test', password: 'sample-password', ...fields };
      const response = await new Promise((resolve, reject) => {
        auth.handle({ method: 'POST', url, ip, body }, {
          set() {},
          status(code) { this.code = code; return this; },
          json(data) { resolve({ code: this.code, data }); }
        }, error => reject(error ?? new Error('Rute pendaftaran tidak ditemukan.')));
      });
      assert.equal(response.code, 400);
      assert.match(response.data.error, /CAPTCHA/);
    }
  }
});
