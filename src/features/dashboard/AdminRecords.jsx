import React, { useState } from 'react';
import { requestJson } from '../../shared/http.js';
import { useLocationList } from '../../shared/LocationRegion.jsx';
import CompanyDialog from '../employer/CompanyDialog.jsx';

const base = '/api/auth/admin/records/';
const date = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' });

export default function AdminRecords({ kind, onUpdated }) {
  const companies = kind === 'companies';
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [before, setBefore] = useState('');
  const [revision, setRevision] = useState(0);
  const [companyId, setCompanyId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const list = useLocationList(base + kind + '?' + new URLSearchParams({ q, before, revision }), null);
  const items = list?.items?.[kind];
  const refresh = () => {
    setRevision(value => value + 1);
    onUpdated?.();
  };

  async function remove(item) {
    if (!window.confirm('Hapus profil ' + (item.name || 'perusahaan ini') + '? Lokasi dan keanggotaan profil ikut dihapus.')) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await requestJson(base + 'companies/' + item.id, { method: 'DELETE' });
      setBefore('');
      setMessage('Profil perusahaan dihapus.');
      refresh();
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  return <section className="dashboard-panel">
    <h2>{companies ? 'Daftar Perusahaan' : 'Daftar Lamaran'}</h2>
    <form className="application" onSubmit={event => {
      event.preventDefault();
      setQ(search);
      setBefore('');
      setRevision(value => value + 1);
    }}>
      <label>{companies ? 'Cari perusahaan' : 'Cari pelamar, posisi, atau perusahaan'}
        <input type="search" value={search} maxLength={120} onChange={event => setSearch(event.target.value)} />
      </label>
      <button className="secondary">Cari</button>
    </form>
    {!list && <p role="status">Memuat daftar…</p>}
    {items && (items.length ? <ul className="company-list">{items.map(item => <li key={item.id}>
      {companies ? <>
        <div><strong>{item.name || 'Profil belum bernama'}</strong>
          <p>{[item.industry, item.location, item.members + ' anggota aktif'].filter(Boolean).join(' · ')}</p></div>
        <div className="account-actions">
          <button className="secondary" type="button" onClick={() => setCompanyId(item.id)}>Detail profil</button>
          <button className="secondary master-delete" type="button" disabled={busy} onClick={() => remove(item)}>Hapus perusahaan</button>
        </div>
      </> : <div>
        <strong>{item.name} · {item.title}</strong><p>{item.email} · {item.company}{item.jobDeleted && ' · Lowongan dihapus'}</p>
        <p>{date.format(new Date(item.createdAt))} WIB</p>
        {item.message && <details><summary>Lihat Pesan Lamaran</summary><p className="company-description">{item.message}</p></details>}
      </div>}
    </li>)}</ul> : <p>Tidak ada data yang cocok.</p>)}
    <div className="account-actions">
      {before && <button className="secondary" type="button" onClick={() => setBefore('')}>Halaman pertama</button>}
      {list?.items?.next && <button className="secondary" type="button" onClick={() => setBefore(String(list.items.next))}>Berikutnya</button>}
    </div>
    {(error || list?.error) && <p role="alert">{error || list.error}</p>}
    {message && <p role="status">{message}</p>}
    {companyId && <CompanyDialog admin companyId={companyId} onClose={() => setCompanyId(null)} onSaved={refresh} />}
  </section>;
}
