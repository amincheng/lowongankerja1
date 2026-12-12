import React, { useState } from 'react';
import { requestJson } from '../../shared/http.js';
import { useLocationList } from '../../shared/LocationRegion.jsx';
import { roleLabels } from '../../shared/roles.js';
import { CreditActionDialog } from '../job-packages/EmployerCredits.jsx';

const statuses = {
  active: 'Tayang', employer_inactive: 'Dinonaktifkan perusahaan',
  admin_inactive: 'Dinonaktifkan pengelola', reactivation_requested: 'Permintaan aktivasi'
};
const websitePath = '/api/auth/management';
const employerPath = '/api/auth/employer/job-publication';
const dateFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' });

export function PublicationManagement({ website = false, onUpdated, onCreditUpdated, revisionKey = 0 }) {
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [before, setBefore] = useState('');
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [creditAction, setCreditAction] = useState(null);
  const endpoint = website ? websitePath + '/jobs' : employerPath;
  const params = new URLSearchParams({ q, status, before, revision, revisionKey });
  const list = useLocationList(endpoint + '?' + params, null);
  const data = list?.items;

  async function change(job, action) {
    setBusy(true);
    setFeedback(null);
    try {
      await requestJson(endpoint + '/' + job.id, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action })
      });
      setFeedback({ message: action === 'request' ? 'Permintaan aktivasi dikirim.' : 'Status lowongan diperbarui.' });
      setRevision(value => value + 1);
      onUpdated?.();
    } catch (error) {
      setFeedback({ error: error.message });
    } finally {
      setBusy(false);
    }
  }

  function actions(job) {
    if (website) {
      if (job.status === 'reactivation_requested') return job.expired ?
        [['deactivate', 'Tolak permintaan']] : [['activate', 'Setujui dan tayangkan'], ['deactivate', 'Tolak permintaan']];
      if (job.status === 'admin_inactive') return job.expired ? [] : [['activate', 'Tayangkan']];
      return [['deactivate', 'Nonaktifkan']];
    }
    if (job.status === 'active') return [['deactivate', 'Nonaktifkan']];
    if (job.status === 'employer_inactive') return job.expired ? [] : [['activate', 'Tayangkan kembali']];
    if (job.status === 'admin_inactive') return [['request', 'Minta aktivasi']];
    return [];
  }

  return <section className="dashboard-panel">
    <h2>{website ? 'Moderasi lowongan' : 'Kelola status lowongan'}</h2>
    <form className="application" onSubmit={event => {
      event.preventDefault();
      setQ(search);
      setBefore('');
      setRevision(value => value + 1);
    }}>
      <div className="form-columns">
        <label>Cari lowongan<input type="search" maxLength={120} value={search} onChange={event => setSearch(event.target.value)} /></label>
        <label>Status tayang<select value={status} onChange={event => { setStatus(event.target.value); setBefore(''); }}>
          <option value="">Semua status</option>
          {Object.entries(statuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
      </div>
      <button className="secondary">Cari</button>
    </form>
    {data?.jobs.length ? <ul className="company-list">{data.jobs.map(job => <li key={job.id}>
      <div><strong>{job.title}</strong><p>{job.company} · {statuses[job.status]}{job.expired ? ' · Masa tayang habis' : ''}</p>
        {job.listingExpiresAt && <p>Masa tayang sampai {dateFormat.format(new Date(job.listingExpiresAt))} WIB</p>}
        {job.premium && <p>Premium sampai {dateFormat.format(new Date(job.premiumUntil))} WIB</p>}
      </div>
      <div className="account-actions">
        {actions(job).map(([action, label]) =>
          <button key={action} className="secondary" disabled={busy} onClick={() => change(job, action)}>{label}</button>)}
        {!website && job.expired && <button className="secondary" disabled={busy}
          onClick={() => setCreditAction({ job, operation: 'renew' })}>Perpanjang</button>}
        {!website && job.status === 'active' && !job.expired && !job.premium &&
          <button className="secondary" disabled={busy} onClick={() => setCreditAction({ job, operation: 'premium' })}>Upgrade Premium</button>}
      </div>
    </li>)}</ul> : data && <p>Tidak ada lowongan yang cocok.</p>}
    {!list && <p role="status">Memuat lowongan…</p>}
    <div className="account-actions">
      {before && <button className="secondary" onClick={() => setBefore('')}>Halaman pertama</button>}
      {data?.next && <button className="secondary" onClick={() => setBefore(String(data.next))}>Berikutnya</button>}
    </div>
    {(feedback?.error || list?.error) && <p role="alert">{feedback?.error || list.error}</p>}
    {feedback?.message && <p role="status">{feedback.message}</p>}
    {creditAction && <CreditActionDialog {...creditAction} onClose={() => setCreditAction(null)} onDone={message => {
      setFeedback({ message });
      setRevision(value => value + 1);
      onCreditUpdated?.();
    }} />}
  </section>;
}

export function PendingAccounts({ onUpdated, accountsRevision = 0 }) {
  const [revision, setRevision] = useState(0);
  const [before, setBefore] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const url = websitePath + '/pending-users';
  const params = new URLSearchParams({ before, revision, accountsRevision });
  const list = useLocationList(url + '?' + params, null);
  const data = list?.items;

  async function activate(userId) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await requestJson(url + '/' + userId, { method: 'PUT' });
      setMessage('Akun diaktifkan.');
      setRevision(value => value + 1);
      onUpdated?.();
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  return <section className="dashboard-panel">
    <h2>Akun menunggu aktivasi</h2>
    {data?.users.length ? <ul className="company-list">{data.users.map(user => <li key={user.id}>
      <div><strong>{user.email}</strong><p>{roleLabels[user.role]}</p></div>
      <button className="secondary" disabled={busy} onClick={() => activate(user.id)}>Aktifkan</button>
    </li>)}</ul> : data && <p>Antrean aktivasi kosong.</p>}
    {!list && <p role="status">Memuat akun…</p>}
    <div className="account-actions">
      {before && <button className="secondary" onClick={() => setBefore('')}>Halaman pertama</button>}
      {data?.next && <button className="secondary" onClick={() => setBefore(String(data.next))}>Berikutnya</button>}
    </div>
    {(error || list?.error) && <p role="alert">{error || list.error}</p>}
    {message && <p role="status">{message}</p>}
  </section>;
}
