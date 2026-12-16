import React, { useState } from 'react';
import { requestJson } from '../../shared/http.js';
import { useLocationList } from '../../shared/LocationRegion.jsx';
import { directoryPath, jsonOptions, promotionPaymentDuration, rupiah, wibDate } from './PromotionFields.jsx';

const base = '/api/auth/admin/promotions';

export default function PromotionAdmin() {
  const [page, setPage] = useState([]);
  const [revision, setRevision] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [paymentsOnly, setPaymentsOnly] = useState(false);
  const [review, setReview] = useState(null);
  const [search, setSearch] = useState('');
  const params = new URLSearchParams({ refresh: revision, q: search, payments: paymentsOnly ? '1' : '0',
    ...(page.length && { before: page.at(-1) }) });
  const result = useLocationList(base + '?' + params, null);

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

  async function approve(event, ad) {
    event.preventDefault();
    const reference = new FormData(event.currentTarget).get('reference');
    setPending(true);
    setError('');
    try {
      await requestJson(base + '/' + ad.code + '/payment', jsonOptions('POST', { reference, confirmed: true }));
      setReview(null);
      setRevision(value => value + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  }

  return <section className="dashboard-panel">
    <h2>Moderasi Cari Kerja</h2>
    <form className="application" onSubmit={event => {
      event.preventDefault();
      setSearch(new FormData(event.currentTarget).get('search').trim());
      setPage([]);
      setReview(null);
    }}>
      <label>Cari kode iklan, judul, atau email
        <input type="search" name="search" maxLength={120} />
      </label>
      <button className="secondary">Cari iklan</button>
    </form>
    <label><input type="checkbox" checked={paymentsOnly} onChange={event => {
      setPaymentsOnly(event.target.checked);
      setPage([]);
      setReview(null);
    }} /> Hanya yang menunggu konfirmasi pembayaran</label>
    {(error || result?.error) && <p className="error" role="alert">{error || result.error}</p>}
    {!result && <p role="status">Memuat iklan…</p>}
    {result?.items?.items.length === 0 && <p>Belum ada iklan.</p>}
    {result?.items?.items.length > 0 && <div className="promotion-admin-list">{result.items.items.map(ad =>
      <article key={ad.id}>
        <div><strong>{ad.active ? <a href={directoryPath + '/' + ad.code}>{ad.headline}</a> : ad.headline}</strong>
          <p>{ad.email} · {ad.moderatedAt ? 'Disembunyikan pengelola' : ad.active ? 'Tayang' :
            ad.requestedAt && !ad.paidAt ? 'Menunggu konfirmasi pembayaran' : 'Tidak tayang'}</p>
          <p>Kode iklan <code>{ad.code}</code></p>
          <p>Input {wibDate(ad.createdAt)}</p>
          <p>Mulai tayang {ad.startsAt ? wibDate(ad.startsAt) : '—'}</p>
          <p>Akhir tayang {ad.expiresAt ? wibDate(ad.expiresAt) : '—'}</p>
          {ad.requestedAt && <p>{rupiah(ad.paymentAmount)} · {promotionPaymentDuration(ad)}
            {ad.paidAt && ' · Dikonfirmasi ' + wibDate(ad.paidAt) + ' · ' + ad.paymentReference}</p>}
          {review === ad.code && <form className="application" onSubmit={event => approve(event, ad)}>
            <label>Referensi transaksi<input name="reference" minLength={3} maxLength={120} required disabled={pending} /></label>
            <label><input type="checkbox" required disabled={pending} /> Transfer {rupiah(ad.paymentAmount)} sudah diterima untuk kode iklan ini.</label>
            <div className="account-actions">
              <button className="primary" disabled={pending}>Konfirmasi dan tayangkan</button>
              <button className="secondary" type="button" disabled={pending} onClick={() => setReview(null)}>Batal</button>
            </div>
          </form>}
        </div>
        <div className="account-actions">
          {ad.requestedAt && !ad.paidAt && !ad.moderatedAt && <button className="secondary" type="button" disabled={pending}
            onClick={() => setReview(ad.code)}>Periksa pembayaran</button>}
          <button className="secondary" type="button" disabled={pending}
            onClick={() => moderate(ad)}>{ad.moderatedAt ? 'Cabut sembunyikan' : 'Sembunyikan'}</button>
        </div>
      </article>)}</div>}
    {(page.length > 0 || result?.items?.next) && <div className="account-actions">
      <button className="secondary" type="button" disabled={!page.length} onClick={() => setPage(page.slice(0, -1))}>Sebelumnya</button>
      <button className="secondary" type="button" disabled={!result?.items?.next}
        onClick={() => setPage([...page, result.items.next])}>Berikutnya</button>
    </div>}
  </section>;
}
