import React, { useState } from 'react';
import { requestJson } from '../../shared/http.js';
import { useLocationList } from '../../shared/LocationRegion.jsx';
import { wibDate } from '../../shared/wibDate.js';
import { roleLabels } from '../../shared/roles.js';
import { CreditActionDialog, employerPackagesPath } from '../job-packages/EmployerCredits.jsx';
import JobEditDialog from './JobEditDialog.jsx';
import StatusUpdate from '../../shared/StatusUpdate.jsx';

const statuses = {
  active: 'Tayang', employer_inactive: 'Dinonaktifkan perusahaan',
  admin_inactive: 'Disembunyikan pengelola', reactivation_requested: 'Menunggu persetujuan aktivasi'
};
const jobStatus = job => job.status !== 'active' ? statuses[job.status] :
  job.expired ? 'Kedaluwarsa' : job.scheduled ? 'Terjadwal' : statuses.active;
const websitePath = '/api/auth/management';
const employerPath = '/api/auth/employer/job-publication';
const dateFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' });

export function PublicationManagement({ website = false, premiumOnly = false, canEdit = false, canModerate = website, canDelete = false,
  categories = [], onUpdated, onCreditUpdated, revisionKey = 0 }) {
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [before, setBefore] = useState('');
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [creditAction, setCreditAction] = useState(null);
  const [editId, setEditId] = useState(null);
  const endpoint = website ? websitePath + '/jobs' : employerPath;
  const params = new URLSearchParams({ q, status, before, revision, revisionKey, premium: premiumOnly ? '1' : '' });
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

  function statusOptions(job) {
    const activeLabel = job.scheduled ? 'Terjadwal' : 'Tayang';
    if (website) {
      if (!canModerate) return [];
      if (job.status === 'admin_inactive') return job.expired ? [] : [['activate', activeLabel]];
      const hidden = ['deactivate', statuses.admin_inactive];
      if (job.status === 'reactivation_requested' && !job.expired) return [['activate', activeLabel], hidden];
      return [hidden];
    }
    if (job.status === 'active') return [['deactivate', statuses.employer_inactive]];
    if (job.status === 'employer_inactive') return job.expired ? [] : [['activate', activeLabel]];
    if (job.status === 'admin_inactive') return [['request', statuses.reactivation_requested]];
    return [];
  }

  async function requestPremium(jobId) {
    setBusy(true);
    setFeedback(null);
    try {
      await requestJson(employerPackagesPath + '/jobs/' + jobId + '/premium-request', { method: 'POST' });
      setFeedback({ message: 'Permintaan Premium telah dikirim.' });
      setRevision(value => value + 1);
    } catch (error) {
      setFeedback({ error: error.message });
    } finally {
      setBusy(false);
    }
  }

  async function remove(job) {
    if (!window.confirm('Hapus lowongan ' + job.title + ' dari situs? Riwayat lamaran tetap tersimpan.')) return;
    setBusy(true);
    setFeedback(null);
    try {
      await requestJson(endpoint + '/' + job.id, { method: 'DELETE' });
      setFeedback({ message: 'Lowongan dihapus dari situs.' });
      setBefore('');
      setRevision(value => value + 1);
      onUpdated?.();
    } catch (error) {
      setFeedback({ error: error.message });
    } finally {
      setBusy(false);
    }
  }

  return <section className="dashboard-panel">
    <h2>{premiumOnly ? 'Iklan Premium' : website ? 'Daftar lowongan' : 'Kelola lowongan kerja'}</h2>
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
      <div><strong>{job.title}</strong><p>{job.company} · {jobStatus(job)}</p>
        {job.postedAt && <p>Tanggal input {dateFormat.format(new Date(job.postedAt))} WIB</p>}
        {job.listingStartsAt && <p>Mulai tayang {dateFormat.format(new Date(job.listingStartsAt))} WIB</p>}
        {website && <p>Akhir tayang {wibDate(job.listingExpiresAt)}</p>}
        {job.premiumUntil && <p>{job.premium ? 'Premium aktif' : job.premiumAllocated ? 'Premium belum tayang' : 'Premium berakhir'} · {dateFormat.format(new Date(job.premiumUntil))} WIB</p>}
        {!website && job.premiumRequestStatus === 'pending' && <p>Permintaan Premium menunggu peninjauan.</p>}
        {!website && job.premiumRequestStatus === 'rejected' && <p>Permintaan Premium ditolak.</p>}
      </div>
      <div className="account-actions">
        {canEdit && job.canEdit !== false && <button className="secondary" type="button" disabled={busy} onClick={() => setEditId(job.id)}>Detail dan edit</button>}
        <StatusUpdate key={job.status} item={job.title} current={jobStatus(job)} options={statusOptions(job)}
          busy={busy} onSave={action => change(job, action)} />
        {canDelete && <button className="secondary master-delete" type="button" disabled={busy} onClick={() => remove(job)}>Hapus lowongan</button>}
        {!website && job.expired && <button className="secondary" disabled={busy}
          onClick={() => setCreditAction({ job, operation: 'renew' })}>Perpanjang</button>}
        {!website && job.status === 'active' && !job.expired && !job.premiumAllocated && <>
          {job.premiumRequestStatus !== 'pending' && <button className="secondary" type="button" disabled={busy}
            onClick={() => requestPremium(job.id)}>Ajukan Premium</button>}
          <button className="secondary" disabled={busy} onClick={() => setCreditAction({ job, operation: 'premium' })}>Pakai kuota Premium</button>
        </>}
      </div>
    </li>)}</ul> : data && <p>Tidak ada lowongan yang cocok.</p>}
    {!list && <p role="status">Memuat lowongan…</p>}
    <div className="account-actions">
      {before && <button className="secondary" onClick={() => setBefore('')}>Halaman pertama</button>}
      {data?.next && <button className="secondary" onClick={() => setBefore(String(data.next))}>Berikutnya</button>}
    </div>
    {(feedback?.error || list?.error) && <p role="alert">{feedback?.error || list.error}</p>}
    {feedback?.message && <p role="status">{feedback.message}</p>}
    {editId && <JobEditDialog id={editId} categories={categories} onClose={() => setEditId(null)} onSaved={() => {
      setFeedback({ message: 'Perubahan lowongan disimpan.' });
      setRevision(value => value + 1);
      onUpdated?.();
    }} />}
    {creditAction && <CreditActionDialog {...creditAction} onClose={() => setCreditAction(null)} onDone={message => {
      setFeedback({ message });
      setRevision(value => value + 1);
      onCreditUpdated?.();
    }} />}
  </section>;
}

export function PendingAccounts({ onUpdated, accountsRevision = 0, allAccounts = false }) {
  const [revision, setRevision] = useState(0);
  const [before, setBefore] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const url = websitePath + '/pending-users';
  const params = new URLSearchParams({ before, revision, accountsRevision, all: allAccounts ? '1' : '0' });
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
    <h2>{allAccounts ? 'Daftar akun pencari kerja dan pemberi kerja' : 'Akun menunggu aktivasi'}</h2>
    {data?.users.length ? <ul className="company-list">{data.users.map(user => <li key={user.id}>
      <div><strong>{user.email}</strong><p>{roleLabels[user.role]} · {user.active ? 'Aktif' : user.activationPending ? 'Menunggu aktivasi' : 'Nonaktif'}</p>
        <p>Daftar {wibDate(user.registeredAt)} · Aktivasi {wibDate(user.activatedAt)}</p></div>
      {user.canActivate && <button className="secondary" disabled={busy} onClick={() => activate(user.id)}>Aktifkan</button>}
    </li>)}</ul> : data && <p>{allAccounts ? 'Belum ada akun.' : 'Antrean aktivasi kosong.'}</p>}
    {!list && <p role="status">Memuat akun…</p>}
    <div className="account-actions">
      {before && <button className="secondary" onClick={() => setBefore('')}>Halaman pertama</button>}
      {data?.next && <button className="secondary" onClick={() => setBefore(String(data.next))}>Berikutnya</button>}
    </div>
    {(error || list?.error) && <p role="alert">{error || list.error}</p>}
    {message && <p role="status">{message}</p>}
  </section>;
}
