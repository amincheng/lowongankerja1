import React, { useEffect, useState } from 'react';
import { requestJson } from '../../shared/http.js';

const formatDate = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta'
});
const statuses = { running: 'Sedang berjalan', succeeded: 'Berhasil', failed: 'Gagal' };
const operations = { deployment: 'Deploy', migration: 'Migrasi', database_update: 'Update database' };

export default function MaintenanceHistory() {
  const [scope, setScope] = useState('deployment');
  const [pages, setPages] = useState([null]);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const before = pages.at(-1);

  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setError('');
    const params = new URLSearchParams({ scope });
    if (before) params.set('before', before);
    requestJson('/api/auth/dashboard/maintenance-history?' + params, { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setData(data); })
      .catch(error => { if (!controller.signal.aborted) setError(error.message); });
    return () => controller.abort();
  }, [scope, before, refresh]);

  return (
    <section className="dashboard-panel">
      <h2>Riwayat deploy dan database</h2>
      <div className="dashboard-actions">
        <label className="select">
          <select aria-label="Jenis riwayat" value={scope} onChange={event => {
            setScope(event.target.value);
            setPages([null]);
          }}>
            <option value="deployment">Deploy</option>
            <option value="database">Migrasi dan update database</option>
          </select>
        </label>
        <button className="secondary" onClick={() => setRefresh(value => value + 1)}>Muat ulang</button>
      </div>
      {error && <p role="alert">{error}</p>}
      {!data && !error && <p role="status">Memuat riwayat…</p>}
      {data?.entries.length === 0 && <p>Belum ada riwayat untuk pilihan ini.</p>}
      {data?.entries.length > 0 && <div className="dashboard-table">
        <table>
          <thead><tr>
            <th scope="col">Operasi</th><th scope="col">Versi</th><th scope="col">Tahap terakhir</th>
            <th scope="col">Status</th><th scope="col">Mulai (WIB)</th><th scope="col">Selesai (WIB)</th>
          </tr></thead>
          <tbody>{data.entries.map(entry => <tr key={entry.id}>
            <th scope="row">{operations[entry.operation]}</th>
            <td>{entry.release ?? '—'}</td><td>{entry.stage}</td><td>{statuses[entry.status]}</td>
            <td><time dateTime={entry.startedAt}>{formatDate.format(new Date(entry.startedAt))}</time></td>
            <td>{entry.finishedAt ? <time dateTime={entry.finishedAt}>{formatDate.format(new Date(entry.finishedAt))}</time> : '—'}</td>
          </tr>)}</tbody>
        </table>
      </div>}
      {(before || data?.next) && <div className="dashboard-actions">
        <button className="secondary" disabled={!before} onClick={() => setPages(previous => previous.slice(0, -1))}>Sebelumnya</button>
        <button className="secondary" disabled={!data?.next} onClick={() => setPages(previous => [...previous, data.next])}>Berikutnya</button>
      </div>}
    </section>
  );
}
