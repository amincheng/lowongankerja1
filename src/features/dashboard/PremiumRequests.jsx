import React, { useState } from 'react';
import { useLocationList } from '../../shared/LocationRegion.jsx';
import { requestJson } from '../../shared/http.js';
import { creditLabel } from '../job-packages/EmployerCredits.jsx';
import JobEditDialog from './JobEditDialog.jsx';

const url = '/api/auth/admin/job-packages/premium-requests';
const labels = { pending: 'Menunggu', approved: 'Disetujui', rejected: 'Ditolak' };
const date = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' });

function Review({ item, onReviewed, onCancel }) {
  const [choice, setChoice] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const options = useLocationList(url + '/' + item.id + '/options', 'options');

  async function save(action) {
    if (action === 'reject' && !window.confirm('Tolak permintaan Premium untuk ' + item.title + '?')) return;
    setPending(true);
    setError('');
    try {
      const { status } = await requestJson(url + '/' + item.id, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, packageChoice: choice })
      });
      onReviewed(status);
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }

  return <form className="application company-location-editor" onSubmit={event => { event.preventDefault(); save('approve'); }}>
    <h3>{item.title}</h3>
    <label>Kuota Premium perusahaan
      <select value={choice} onChange={event => setChoice(event.target.value)} disabled={pending} required>
        <option value="">Pilih kuota yang akan dipakai</option>
        {(options?.items ?? []).map(option => <option key={option.key} value={option.key}>{creditLabel(option)}</option>)}
      </select>
    </label>
    {options?.items?.length === 0 && <p>Tambahkan kuota Premium perusahaan melalui menu Paket iklan dan kuota sebelum menyetujui.</p>}
    {(error || options?.error) && <p role="alert">{error || options.error}</p>}
    <div className="account-actions">
      <button className="primary" disabled={pending || !choice}>Setujui Premium</button>
      <button className="secondary" type="button" disabled={pending} onClick={() => save('reject')}>Tolak</button>
      <button className="secondary" type="button" disabled={pending} onClick={onCancel}>Tutup peninjauan</button>
    </div>
  </form>;
}

export default function PremiumRequests({ categories }) {
  const [status, setStatus] = useState('pending');
  const [before, setBefore] = useState('');
  const [revision, setRevision] = useState(0);
  const [review, setReview] = useState(null);
  const [editing, setEditing] = useState(null);
  const [feedback, setFeedback] = useState('');
  const list = useLocationList(url + '?' + new URLSearchParams({ status, before, revision }), null);

  return <section className="dashboard-panel">
    <h2>Permintaan Premium</h2>
    <label className="master-filter">Status permintaan
      <select value={status} onChange={event => {
        setStatus(event.target.value);
        setBefore('');
        setReview(null);
      }}>
        <option value="">Semua status</option>
        {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
    </label>
    {review && <Review key={review.id} item={review} onCancel={() => setReview(null)} onReviewed={updated => {
      setReview(null);
      setFeedback(updated === 'approved' ? 'Premium disetujui dan mengikuti jadwal tayang iklan.' : 'Permintaan Premium ditolak.');
      setRevision(value => value + 1);
    }} />}
    {list?.items && (list.items.requests.length ? <ul className="company-list">{list.items.requests.map(item => <li key={item.id}>
      <div>
        <strong>{item.title}</strong>
        <p>{item.company} · {labels[item.status]}</p>
        <p>{item.requester} · {date.format(new Date(item.requestedAt))} WIB</p>
        {item.reviewedAt && <p>Diproses {date.format(new Date(item.reviewedAt))} WIB{item.reviewer ? ' oleh ' + item.reviewer : ''}</p>}
      </div>
      <div className="account-actions">
        <button className="secondary" type="button" onClick={() => setEditing(item.jobId)}>Detail iklan</button>
        {item.status === 'pending' && <button className="secondary" type="button" onClick={() => { setReview(item); setFeedback(''); }}>Tinjau</button>}
      </div>
    </li>)}</ul> : <p>Tidak ada permintaan pada status ini.</p>)}
    {!list && <p role="status">Memuat permintaan Premium…</p>}
    {list?.error && <p role="alert">{list.error}</p>}
    {feedback && <p role="status">{feedback}</p>}
    <div className="account-actions">
      {before && <button className="secondary" type="button" onClick={() => setBefore('')}>Halaman pertama</button>}
      {list?.items?.next && <button className="secondary" type="button" onClick={() => setBefore(String(list.items.next))}>Berikutnya</button>}
    </div>
    {editing && <JobEditDialog id={editing} categories={categories} onClose={() => setEditing(null)} onSaved={() => {
      setRevision(value => value + 1);
      setFeedback('Perubahan lowongan disimpan.');
    }} />}
  </section>;
}
