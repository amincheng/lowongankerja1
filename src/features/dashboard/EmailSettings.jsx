import React, { useEffect, useState } from 'react';
import { requestJson } from '../../shared/http.js';

const endpoint = '/api/auth/admin/email';
const sources = { server: 'Konfigurasi server', dashboard: 'Konfigurasi dashboard', none: 'Belum dikonfigurasi' };

export default function EmailSettings() {
  const [settings, setSettings] = useState(null);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState({});
  const [dirty, setDirty] = useState(false);

  function load(data) {
    setSettings(data);
    setDraft({ name: data.name, from: data.from, host: data.host, username: data.username,
      port: data.port, secure: data.secure, enabled: data.enabled, password: '' });
    setDirty(false);
  }

  useEffect(() => {
    requestJson(endpoint).then(load).catch(error => setFeedback({ error: error.message }));
  }, []);

  function update(fields) {
    setDraft(previous => ({ ...previous, ...fields }));
    setDirty(true);
    setFeedback({});
  }

  async function submit(event) {
    event.preventDefault();
    const test = event.currentTarget.id === 'email-test';
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setFeedback({});
    try {
      const result = await requestJson(endpoint + (test ? '/test' : ''), {
        method: test ? 'POST' : 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(test ? { to: fields.get('to'), activation: fields.get('sender') !== 'general' } : draft)
      });
      if (!test) load(result);
      setFeedback({ message: test ? result.message : 'Pengaturan email tersimpan.' });
    } catch (error) {
      setFeedback({ error: error.message });
    } finally {
      setBusy(false);
    }
  }

  const locked = busy || !settings?.canSave;
  const keepPassword = settings?.hasPassword && ['host', 'username', 'port', 'secure'].every(key => settings[key] === draft[key]);
  return <section className="dashboard-panel">
    <h2>Pengaturan Email</h2>
    {!settings && !feedback.error && <p role="status">Memuat pengaturan…</p>}
    {settings && <>
      <p><strong>{sources[settings.source]}</strong> · {settings.enabled && settings.site ? 'Pengiriman aktif' : 'Pengiriman nonaktif'}</p>
      {!settings.canSave && <p role="alert">Siapkan kunci enkripsi SMTP_SETTINGS_KEY di server untuk menyimpan pengaturan.</p>}
      {!settings.site && <p role="alert">Atur PUBLIC_SITE_URL dengan alamat HTTPS di server agar tautan email dapat dibuat.</p>}
      <p>Email aktivasi selalu dikirim dari <strong>{settings.activationSender}</strong>. Pastikan penyedia SMTP mengizinkan alamat ini.</p>
      <form className="application account-form" onSubmit={submit}>
        <div className="form-columns">
          <label>Nama pengirim<input required maxLength={80} disabled={locked} value={draft.name} onChange={e => update({ name: e.target.value })} /></label>
          <label>Email lowongan dan pengingat<input type="email" required maxLength={254} disabled={locked} value={draft.from} onChange={e => update({ from: e.target.value })} /></label>
          <label>Host SMTP<input required placeholder="smtp.example.com" maxLength={253} disabled={locked} value={draft.host} onChange={e => update({ host: e.target.value.trim() })} /></label>
          <label>Port dan enkripsi<select disabled={locked} value={draft.port} onChange={e => update({ port: Number(e.target.value), secure: e.target.value === '465' })}>
            <option value="587">587 · STARTTLS</option>
            <option value="465">465 · TLS langsung</option>
            <option value="2525">2525 · STARTTLS</option>
          </select></label>
          <label>Username SMTP<input required autoComplete="off" maxLength={254} disabled={locked} value={draft.username} onChange={e => update({ username: e.target.value })} /></label>
          <label>Kata sandi SMTP<input type="password" autoComplete="new-password" required={!keepPassword} maxLength={2048} disabled={locked}
            placeholder={keepPassword ? 'Kosongkan jika tetap sama' : 'Masukkan kata sandi SMTP'} value={draft.password} onChange={e => update({ password: e.target.value })} /></label>
        </div>
        <label>Pengiriman otomatis<select disabled={locked} value={String(draft.enabled)} onChange={e => update({ enabled: e.target.value === 'true' })}>
          <option value="false">Nonaktif</option><option value="true">Aktif</option>
        </select></label>
        {!draft.enabled && <p>Selama pengiriman nonaktif, pendaftaran baru dan pengiriman email lowongan serta pengingat tidak tersedia. Email percobaan tetap bisa dikirim.</p>}
        <div className="account-actions">
          <button className="primary" disabled={locked || !dirty}>Simpan pengaturan</button>
          {dirty && <button type="button" className="secondary" disabled={busy} onClick={() => { load(settings); setFeedback({}); }}>Batalkan perubahan</button>}
        </div>
      </form>
      <h3>Tes pengiriman email</h3>
      <form id="email-test" className="application account-form" onSubmit={submit}>
        {settings.from !== settings.activationSender && <label>Pengirim<select name="sender">
          <option value="activation">Aktivasi · {settings.activationSender}</option>
          <option value="general">Lowongan · {settings.from}</option>
        </select></label>}
        <label>Email tujuan<input name="to" type="email" required maxLength={254} placeholder="nama@example.com" /></label>
        {(dirty || settings.source === 'none') && <p>Simpan pengaturan sebelum mengirim email percobaan.</p>}
        <div className="account-actions"><button className="secondary" disabled={busy || dirty || settings.source === 'none'}>Kirim email percobaan</button></div>
      </form>
    </>}
    {feedback.error && <p className="error" role="alert">{feedback.error}</p>}
    {feedback.message && <p className="success" role="status">{feedback.message}</p>}
  </section>;
}
