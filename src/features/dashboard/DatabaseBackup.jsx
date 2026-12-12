import React from 'react';
import { Download } from 'lucide-react';
import { useLocationList } from '../../shared/LocationRegion.jsx';

const endpoint = '/api/auth/admin/database-backup';
const date = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' });
const size = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });

export default function DatabaseBackup() {
  const read = useLocationList(endpoint, 'backup');
  const backup = read?.items;
  return <section className="dashboard-panel">
    <h2>Cadangan PostgreSQL</h2>
    <p>Unduh cadangan database yang diverifikasi sebelum pembaruan VPS terakhir.</p>
    {!read && <p role="status">Memeriksa cadangan…</p>}
    {read?.error && <p role="alert">{read.error}</p>}
    {read && !read.error && !backup && <p>Cadangan belum tersedia pada server ini.</p>}
    {backup && <>
      <p><strong>{backup.name}</strong></p>
      <p>{date.format(new Date(backup.date))} WIB · {size.format(backup.bytes / 1024)} KiB</p>
      <a className="primary" href={endpoint + '/download'}><Download size={17} aria-hidden="true" /> Unduh cadangan PostgreSQL</a>
    </>}
  </section>;
}
