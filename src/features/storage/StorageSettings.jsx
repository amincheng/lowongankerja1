import React, { useState } from 'react';
import { requestJson } from '../../shared/http.js';

const endpoint = '/api/auth/admin/storage';
const statusLabel = item => !item?.configured ? 'Belum dikonfigurasi' : item.connected ? 'Terhubung' : 'Gagal terhubung';

export default function StorageSettings() {
  const [status, setStatus] = useState(null);
  const [file, setFile] = useState(null);
  const [testBucket, setTestBucket] = useState('media');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  async function run(action) {
    setBusy(true);
    setFeedback(null);
    try {
      if (action === 'check') {
        setStatus(await requestJson(endpoint));
      } else if (action === 'test') {
        const data = await requestJson(endpoint + '/test/' + testBucket, { method: 'POST' });
        setFeedback({ message: data.message });
      } else {
        const body = action === 'upload' ? file : null;
        const data = await requestJson(endpoint + (body ? '/logo' : '/logo/shipped'), body ? {
          method: 'PUT', headers: { 'Content-Type': body.type }, body
        } : { method: 'POST' });
        setFeedback({ message: data.message });
        setStatus(await requestJson(endpoint));
      }
    } catch (error) {
      setFeedback({ error: error.message });
    } finally {
      setBusy(false);
    }
  }

  return <section className="dashboard-panel">
    <h2>Penyimpanan Cloudflare R2</h2>
    <div className="account-actions">
      <button className="secondary" disabled={busy} onClick={() => run('check')}>Tes koneksi bucket</button>
    </div>
    {status && <ul className="company-list">
      <li><strong>Media website</strong><span>{statusLabel(status.media)}</span></li>
      <li><strong>Dokumen pribadi</strong><span>{statusLabel(status.documents)}</span></li>
    </ul>}
    <h3>Tes Simpan File</h3>
    <form className="application account-form" onSubmit={event => { event.preventDefault(); run('test'); }}>
      <label>Bucket yang diuji
        <select value={testBucket} onChange={event => setTestBucket(event.target.value)} disabled={busy}>
          <option value="media">Media website</option>
          <option value="documents">Dokumen pribadi</option>
        </select>
      </label>
      <p>Sistem menyimpan, membaca kembali, lalu menghapus file teks percobaan.</p>
      <div className="account-actions">
        <button className="secondary" disabled={busy}>Tes simpan file ke R2</button>
      </div>
    </form>
    <form className="application account-form" onSubmit={event => { event.preventDefault(); if (file) run('upload'); }}>
      <label>Ganti logo (PNG, JPEG, atau WebP, maksimal 4 MB)
        <input type="file" accept="image/png,image/jpeg,image/webp" onChange={event => setFile(event.target.files[0] ?? null)} disabled={busy} />
      </label>
      <div className="account-actions">
        <button className="primary" disabled={busy || !file}>Simpan logo ke R2</button>
        <button className="secondary" type="button" disabled={busy} onClick={() => run('seed')}>Salin logo bawaan ke R2</button>
      </div>
    </form>
    {feedback?.error && <p role="alert">{feedback.error}</p>}
    {feedback?.message && <p role="status">{feedback.message}</p>}
  </section>;
}
