import React, { useState } from 'react';
import { promotionPath } from '../../../server/public-slug.js';
import { useLocationList } from '../../shared/LocationRegion.jsx';
import { requestJson } from '../../shared/http.js';
import { jsonOptions, ownApi, wibDate } from './PromotionFields.jsx';

export const contactApi = '/api/auth/promotion-contact';
export const scopes = { details: 'Lihat detail', whatsapp: 'Lihat WhatsApp' };
export const accessStatuses = { pending: 'Menunggu persetujuan', approved: 'Disetujui', denied: 'Ditolak', revoked: 'Dicabut' };

export function PromotionAccessInbox({ employer = false }) {
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const endpoint = (employer ? contactApi : ownApi) + '/requests';
  const result = useLocationList(endpoint + '?' + new URLSearchParams({ page, revision }), null);

  async function decide(item, status) {
    setBusy(true);
    setError('');
    try {
      await requestJson(endpoint + '/' + item.id, jsonOptions('PUT', { status }));
      setPage(1);
      setRevision(value => value + 1);
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  return <section className="dashboard-panel" id="permintaan-cari-kerja">
    <h2>{employer ? 'Permintaan Akses yang Dikirim' : 'Permintaan Akses Iklan Cari Kerja'}</h2>
    {!employer && <p>Detail dan WhatsApp disetujui secara terpisah. Izin berlaku untuk akun perekrut dan perusahaan yang tercantum.</p>}
    {!result && <p role="status">Memuat permintaan…</p>}
    {(error || result?.error) && <p className="error" role="alert">{error || result.error}</p>}
    {result?.items?.items.length === 0 && <p>Belum ada permintaan akses.</p>}
    {result?.items?.items.length > 0 && <ul className="company-list">
      {result.items.items.map(item => <li key={item.id}>
        <div>
          <strong>{employer ? item.headline : item.company || 'Pemberi kerja'}</strong>
          <p>{[employer ? item.company : item.email, scopes[item.scope], accessStatuses[item.status], wibDate(item.requestedAt)].join(' · ')}</p>
          {!item.available && <p>Akses sedang tidak tersedia.</p>}
        </div>
        <div className="account-actions">
          {employer && item.available &&
            <a className="secondary" href={promotionPath(item.headline, item.promotionId) + '?perusahaan=' + item.companyId}>Buka iklan</a>}
          {!employer && item.status === 'pending' && <>
            <button type="button" className="primary" disabled={busy || !item.available}
              onClick={() => decide(item, 'approved')}>Setujui {item.scope === 'details' ? 'detail' : 'WhatsApp'}</button>
            <button type="button" className="secondary" disabled={busy} onClick={() => decide(item, 'denied')}>Tolak</button>
          </>}
          {!employer && item.status === 'approved' && <button type="button" className="secondary" disabled={busy}
            onClick={() => decide(item, 'revoked')}>Cabut akses</button>}
        </div>
      </li>)}
    </ul>}
    {(page > 1 || result?.items?.next) && <div className="account-actions">
      <button className="secondary" type="button" disabled={page === 1} onClick={() => setPage(value => value - 1)}>Sebelumnya</button>
      <button className="secondary" type="button" disabled={!result?.items?.next} onClick={() => setPage(value => value + 1)}>Berikutnya</button>
    </div>}
  </section>;
}
