import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { useLocationList } from '../../shared/LocationRegion.jsx';

const endpoint = '/api/auth/admin/database-backup';
const date = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' });
const size = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });

export default function DatabaseBackup() {
  const read = useLocationList(endpoint, 'backup');
  const backup = read?.items;
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');

  async function download(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const password = new FormData(form).get('password');
    form.reset();
    setDownloading(true);
    setDownloadError('');
    try {
      const response = await fetch(endpoint + '/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });
      if (!response.ok) {
        const error = await response.json().catch(() => null);
        throw new Error(error?.error ?? 'Cadangan belum dapat diunduh.');
      }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = backup.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setDownloadError(error.message);
    } finally {
      setDownloading(false);
    }
  }

  return <section className="dashboard-panel">
    <h2>Cadangan PostgreSQL</h2>
    <p>Unduh cadangan database yang diverifikasi sebelum pembaruan VPS terakhir.</p>
    <details>
      <summary>Cara Memulihkan Database</summary>
      <p>Salin file cadangan ke VPS. Dari direktori proyek, jalankan perintah pertama untuk memeriksa cadangan. Jalankan perintah kedua untuk memulihkan database saat maintenance.</p>
      <pre><code>{'bash scripts/restore-production.sh --check /lokasi/cadangan.sql.gz\nbash scripts/restore-production.sh /lokasi/cadangan.sql.gz'}</code></pre>
    </details>
    {!read && <p role="status">Memeriksa cadangan…</p>}
    {read?.error && <p role="alert">{read.error}</p>}
    {read && !read.error && !backup && <p>Cadangan belum tersedia pada server ini.</p>}
    {backup && <>
      <p><strong>{backup.name}</strong></p>
      <p>{date.format(new Date(backup.date))} WIB · {size.format(backup.bytes / 1024)} KiB</p>
      <form onSubmit={download}>
        <label>Kata sandi Super Admin
          <input name="password" type="password" autoComplete="current-password" required maxLength={256} />
        </label>
        {downloadError && <p role="alert">{downloadError}</p>}
        <button className="primary" disabled={downloading}>
          <Download size={17} aria-hidden="true" /> {downloading ? 'Mengunduh…' : 'Unduh Cadangan PostgreSQL'}
        </button>
      </form>
    </>}
  </section>;
}
