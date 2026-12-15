import React, { useState } from 'react';
import { normalizeIndonesianMobile, displayWhatsApp } from '../../../server/indonesian-mobile.js';
import { useLocationList } from '../../shared/LocationRegion.jsx';
import { requestJson } from '../../shared/http.js';
import LoginCaptcha from '../account/LoginCaptcha.jsx';
import { jsonOptions } from './PromotionFields.jsx';

export default function PromotionSignup({ onSignIn }) {
  const [step, setStep] = useState('account');
  const [fields, setFields] = useState({ name: '', email: '', countryCode: 'ID', whatsapp: '' });
  const [captchaReady, setCaptchaReady] = useState(false);
  const [captchaVersion, setCaptchaVersion] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const countries = useLocationList(step === 'identity' ? '/api/locations/countries' : '', 'countries');
  const indonesian = fields.countryCode === 'ID';

  function update(event) {
    const { name, value } = event.target;
    setFields(previous => ({ ...previous, [name]: value }));
    setError('');
  }

  function go(next) {
    setError('');
    setCaptchaReady(false);
    setStep(next);
  }

  function advance(event) {
    event.preventDefault();
    if (!fields.name.trim()) return setError('Isi nama lengkap Anda.');
    if (indonesian ? !normalizeIndonesianMobile(fields.whatsapp) : !/^\+[1-9]\d{7,14}$/.test(fields.whatsapp.trim())) {
      return setError(indonesian ? 'Gunakan nomor seperti 081234567890.' : 'Gunakan tanda +, kode negara, dan angka tanpa spasi.');
    }
    go('password');
  }

  async function register(event) {
    event.preventDefault();
    if (pending || !captchaReady) return;
    const { password, confirmPassword, captchaId, captchaAnswer } = Object.fromEntries(new FormData(event.currentTarget));
    if (password !== confirmPassword) return setError('Konfirmasi kata sandi harus sama.');
    const { email, ...seekerProfile } = fields;
    setPending(true);
    setError('');
    try {
      const account = await requestJson('/api/auth/register-job-seeker', jsonOptions('POST', { email, password, seekerProfile, captchaId, captchaAnswer }));
      setFields(previous => ({ ...previous, email: account.email, sent: account.sent, activation: account.activation }));
      go('pending');
    } catch (error) {
      setError(error.message);
    } finally {
      setCaptchaReady(false);
      setCaptchaVersion(value => value + 1);
      setPending(false);
    }
  }

  return <section className="dashboard-panel promotion-signup" aria-labelledby="promotion-signup-title">
    {step === 'account' && <>
      <h2 id="promotion-signup-title">Sudah punya akun Lowongan1?</h2>
      <div className="account-actions">
        <button className="primary" type="button" onClick={() => onSignIn()}>Sudah, masuk</button>
        <button className="secondary" type="button" onClick={() => go('identity')}>Belum, daftar akun</button>
      </div>
    </>}
    {step === 'identity' && <>
      <h2 id="promotion-signup-title">Isi data akun pencari kerja</h2>
      <form className="application" onSubmit={advance}>
        <label>Nama lengkap<input name="name" autoComplete="name" maxLength={100} required value={fields.name} onChange={update} /></label>
        <label>Email<input name="email" type="email" autoComplete="email" maxLength={254} required value={fields.email} onChange={update} /></label>
        <label>Negara<select name="countryCode" autoComplete="country" value={fields.countryCode} onChange={update}>
          {(countries?.items?.length ? countries.items : [{ code: 'ID', name: 'Indonesia' }]).map(country =>
            <option key={country.code} value={country.code}>{country.name}</option>)}
        </select></label>
        <label>Nomor WhatsApp<input name="whatsapp" type="tel" autoComplete="tel" maxLength={35} required
          placeholder={indonesian ? '081234567890' : '+60123456789'} value={fields.whatsapp} onChange={update}
          onBlur={() => setFields(previous => ({ ...previous, whatsapp: indonesian ? displayWhatsApp(previous.whatsapp) : previous.whatsapp.trim() }))} /></label>
        <small>{indonesian ? 'Gunakan format 08. Nomor dengan awalan +62 akan ditampilkan sebagai 08.' : 'Gunakan format internasional yang diawali tanda +.'}</small>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="account-actions">
          <button className="primary">Lanjut buat kata sandi</button>
          <button className="secondary" type="button" onClick={() => go('account')}>Kembali</button>
        </div>
      </form>
    </>}
    {step === 'password' && <>
      <h2 id="promotion-signup-title">Buat kata sandi</h2>
      <p>{fields.email}</p>
      <form className="application" onSubmit={register}>
        <label>Kata sandi (minimal 6 karakter)<input name="password" type="password" autoComplete="new-password"
          minLength={6} maxLength={256} required disabled={pending} onChange={() => setError('')} /></label>
        <label>Konfirmasi kata sandi<input name="confirmPassword" type="password" autoComplete="new-password"
          minLength={6} maxLength={256} required disabled={pending} onChange={() => setError('')} /></label>
        <LoginCaptcha key={captchaVersion} pending={pending} onReady={setCaptchaReady} />
        {error && <p className="error" role="alert">{error}</p>}
        <div className="account-actions">
          <button className="primary" disabled={pending || !captchaReady}>{pending ? 'Mendaftarkan…' : 'Buat akun'}</button>
          <button className="secondary" type="button" disabled={pending} onClick={() => go('identity')}>Ubah data akun</button>
          {error && <button className="secondary" type="button" disabled={pending} onClick={() => onSignIn(fields.email)}>Masuk dengan email ini</button>}
        </div>
      </form>
    </>}
    {step === 'pending' && <>
      <h2 id="promotion-signup-title">Akun menunggu aktivasi</h2>
      {fields.activation === 'admin' ? <p>Akun {fields.email} sudah terdaftar dan sedang menunggu aktivasi oleh pengelola situs.</p> : <>
        <p>{fields.sent ? 'Buka email dari admin@lowongan1.com di ' + fields.email + ' dan aktifkan akun dalam 24 jam.' :
          'Akun tersimpan, tetapi email aktivasi gagal dikirim.'}</p>
        <p>Untuk meminta tautan baru, pilih Masuk dan isi email serta kata sandi pendaftaran.</p>
      </>}
      <button className="primary" type="button" onClick={() => onSignIn(fields.email)}>Masuk</button>
    </>}
  </section>;
}
