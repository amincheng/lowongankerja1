import React, { useState } from 'react';
import { requestJson } from '../../shared/http.js';
import { useLocationList } from '../../shared/LocationRegion.jsx';

const path = '/api/auth/profile/work-history';
const blankEntry = { company: '', title: '', startMonth: '', endMonth: '', description: '', current: false };
const monthFormat = new Intl.DateTimeFormat('id-ID', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const prettyMonth = value => monthFormat.format(new Date(value + '-01T00:00:00Z'));

export function WorkPeriod({ entry }) {
  return <span>{prettyMonth(entry.startMonth)} – {entry.endMonth ? prettyMonth(entry.endMonth) : 'Sekarang'}</span>;
}

export default function WorkHistory() {
  const [draft, setDraft] = useState(null);
  const [revision, setRevision] = useState(0);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const list = useLocationList(path + '?revision=' + revision, null);
  const data = list?.items;
  const error = feedback?.error || list?.error;

  function edit(entry) {
    setFeedback(null);
    setDraft(entry ? { ...entry, endMonth: entry.endMonth ?? '', current: entry.endMonth === null } : blankEntry);
  }

  async function change(url, method, body, message) {
    setPending(true);
    setFeedback(null);
    try {
      await requestJson(url, {
        method,
        ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      });
      setDraft(null);
      setRevision(value => value + 1);
      setFeedback({ message });
    } catch (error) {
      setFeedback({ error: error.message });
    } finally {
      setPending(false);
    }
  }

  function save(event) {
    event.preventDefault();
    const { company, title, startMonth, endMonth, description, current, id } = draft;
    change(id ? path + '/' + id : path, id ? 'PUT' : 'POST',
      { company, title, startMonth, endMonth: current ? null : endMonth, description }, 'Riwayat kerja tersimpan.');
  }

  function field(event) {
    const { name, type, checked, value } = event.target;
    setDraft(previous => ({ ...previous, [name]: type === 'checkbox' ? checked : value }));
  }

  return <section className="work-history">
    <h3>Riwayat kerja</h3>
    {data?.months != null && <p>Pengalaman dari riwayat kerja: {data.months} bulan. Periode yang bertumpang tindih dihitung sekali.</p>}
    {data?.entries.length ? <ul className="company-list">{data.entries.map(entry => <li key={entry.id}>
      <div><strong>{entry.title} · {entry.company}</strong><p><WorkPeriod entry={entry} /></p>
        {entry.description && <p className="recruitment-message">{entry.description}</p>}
      </div>
      <div className="account-actions">
        <button className="secondary" type="button" disabled={pending} onClick={() => edit(entry)}>Ubah</button>
        <button className="secondary" type="button" disabled={pending} onClick={() => {
          if (window.confirm('Hapus riwayat kerja ' + entry.title + '?')) change(path + '/' + entry.id, 'DELETE', null, 'Riwayat kerja dihapus.');
        }}>Hapus</button>
      </div>
    </li>)}</ul> : data && <p>Belum ada riwayat kerja.</p>}
    {!data && !error && <p role="status">Memuat riwayat kerja…</p>}
    {!draft && <button className="secondary" type="button" disabled={pending || !data || data.entries.length >= 40} onClick={() => edit(null)}>Tambah riwayat kerja</button>}
    {draft && <form className="application account-form" onSubmit={save}>
      <div className="form-columns">
        <label>Perusahaan<input name="company" maxLength={120} value={draft.company} onChange={field} required /></label>
        <label>Jabatan<input name="title" maxLength={120} value={draft.title} onChange={field} required /></label>
        <label>Bulan mulai<input name="startMonth" type="month" min="1900-01" value={draft.startMonth} onChange={field} required /></label>
        <label>Bulan selesai<input name="endMonth" type="month" min={draft.startMonth || '1900-01'}
          value={draft.endMonth} onChange={field} disabled={draft.current} required={!draft.current} /></label>
      </div>
      <label className="recruitment-checkbox"><input name="current" type="checkbox"
        checked={draft.current} onChange={field} /> Masih bekerja di posisi ini</label>
      <label>Tanggung jawab dan pencapaian<textarea name="description" maxLength={1500} rows={3}
        value={draft.description} onChange={field} /></label>
      <div className="account-actions">
        <button className="primary" disabled={pending}>{pending ? 'Menyimpan…' : 'Simpan riwayat'}</button>
        <button className="secondary" type="button" disabled={pending} onClick={() => setDraft(null)}>Batal</button>
      </div>
    </form>}
    {error && <p role="alert">{error}</p>}
    {feedback?.message && <p role="status">{feedback.message}</p>}
  </section>;
}
