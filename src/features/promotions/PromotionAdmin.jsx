import React, { useState } from 'react';
import { requestJson } from '../../shared/http.js';
import { useLocationList } from '../../shared/LocationRegion.jsx';
import { directoryPath, jsonOptions, wibDate } from './PromotionFields.jsx';

const base = '/api/auth/admin/promotions';

export default function PromotionAdmin() {
  const [page, setPage] = useState([]);
  const [revision, setRevision] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const result = useLocationList(base + '?' + new URLSearchParams({ refresh: revision, ...(page.length && { before: page.at(-1) }) }), null);

  async function moderate(ad) {
    setPending(true);
    setError('');
    try {
      await requestJson(base + '/' + ad.code, jsonOptions('PUT', { hidden: !ad.moderatedAt }));
      setRevision(value => value + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  }

  return <section className="dashboard-panel">
    <h2>Moderasi Cari Kerja</h2>
    {(error || result?.error) && <p className="error" role="alert">{error || result.error}</p>}
    {!result && <p role="status">Memuat iklan…</p>}
    {result?.items?.items.length === 0 && <p>Belum ada iklan.</p>}
    {result?.items?.items.length > 0 && <div className="promotion-admin-list">{result.items.items.map(ad =>
      <article key={ad.id}>
        <div><strong>{ad.active ? <a href={directoryPath + '/' + ad.code}>{ad.headline}</a> : ad.headline}</strong>
          <p>{ad.email} · {ad.moderatedAt ? 'Disembunyikan pengelola' : ad.active ? 'Tayang sampai ' + wibDate(ad.expiresAt) : 'Tidak tayang'}</p>
        </div>
        <button className="secondary" type="button" disabled={pending}
          onClick={() => moderate(ad)}>{ad.moderatedAt ? 'Cabut sembunyikan' : 'Sembunyikan'}</button>
      </article>)}</div>}
    {(page.length > 0 || result?.items?.next) && <div className="account-actions">
      <button className="secondary" type="button" disabled={!page.length} onClick={() => setPage(page.slice(0, -1))}>Sebelumnya</button>
      <button className="secondary" type="button" disabled={!result?.items?.next}
        onClick={() => setPage([...page, result.items.next])}>Berikutnya</button>
    </div>}
  </section>;
}
