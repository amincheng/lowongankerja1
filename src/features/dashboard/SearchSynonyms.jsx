import React, { useState } from 'react';
import { requestJson } from '../../shared/http.js';
import { useLocationList } from '../../shared/LocationRegion.jsx';

const endpoint = '/api/auth/admin/job-search-synonyms';
const emptyGroup = { id: null, terms: '', active: true };

export default function SearchSynonyms() {
  const [draft, setDraft] = useState(emptyGroup);
  const [query, setQuery] = useState('');
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const list = useLocationList(endpoint + '?revision=' + revision, 'groups');
  const matches = list?.items?.filter(group => group.terms.some(term => term.includes(query.trim().toLowerCase())));
  const terms = draft.terms.split(/[\r\n,]+/).map(term => term.trim()).filter(Boolean);

  function edit(group) {
    setDraft(group ? { ...group, terms: group.terms.join('\n') } : emptyGroup);
    setFeedback(null);
  }

  async function change(action, message) {
    setBusy(true);
    setFeedback(null);
    try {
      await action();
      setDraft(emptyGroup);
      setRevision(value => value + 1);
      setFeedback({ message });
    } catch (error) {
      setFeedback({ error: error.message });
    } finally {
      setBusy(false);
    }
  }

  function save(event) {
    event.preventDefault();
    change(() => requestJson(draft.id ? endpoint + '/' + draft.id : endpoint, {
      method: draft.id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ terms, active: draft.active })
    }), 'Grup sinonim disimpan.');
  }

  function remove() {
    if (!draft.id || !window.confirm('Hapus grup sinonim ini dari pencarian?')) return;
    change(() => requestJson(endpoint + '/' + draft.id, { method: 'DELETE' }), 'Grup sinonim dihapus.');
  }

  return <section className="dashboard-panel">
    <h2>Sinonim Pencarian Lowongan</h2>
    <form className="application" onSubmit={save}>
      <fieldset className="profile-fields" disabled={busy}>
        <legend>{draft.id ? 'Edit Grup Sinonim' : 'Tambah Grup Sinonim'}</legend>
        <label>Kata atau frasa
          <textarea rows={4} maxLength={2000} value={draft.terms} aria-describedby="job-synonym-hint" required
            placeholder={'layanan pelanggan\ncustomer service'}
            onChange={event => setDraft(previous => ({ ...previous, terms: event.target.value }))} />
        </label>
        <small id="job-synonym-hint">Pisahkan istilah dengan koma atau baris baru. Istilah dalam satu grup saling menggantikan dalam pencarian.</small>
        <label className="recruitment-checkbox">
          <input type="checkbox" checked={draft.active}
            onChange={event => setDraft(previous => ({ ...previous, active: event.target.checked }))} />
          Gunakan dalam pencarian
        </label>
        <div className="account-actions">
          <button className="primary" type="submit" disabled={terms.length < 2}>Simpan grup</button>
          {draft.id && <>
            <button className="secondary" type="button" onClick={() => edit(null)}>Batal edit</button>
            <button className="secondary master-delete" type="button" onClick={remove}>Hapus grup</button>
          </>}
        </div>
      </fieldset>
      {feedback && <p className={feedback.error ? 'error' : undefined} role={feedback.error ? 'alert' : 'status'}>
        {feedback.error || feedback.message}
      </p>}
    </form>
    <div className="application">
      <label>Cari grup sinonim
        <input type="search" value={query} maxLength={80} onChange={event => setQuery(event.target.value)} />
      </label>
    </div>
    {list?.error && <p role="alert">{list.error}</p>}
    {!list && <p role="status">Memuat daftar sinonim…</p>}
    {matches?.length ? <ul className="company-list">{matches.map(group => <li key={group.id}>
      <div><strong>{group.terms.join(', ')}</strong><p>{group.active ? 'Aktif' : 'Nonaktif'}</p></div>
      <button className="secondary" type="button" disabled={busy} onClick={() => edit(group)}>Edit</button>
    </li>)}</ul> : matches && <p>Tidak ada grup yang cocok.</p>}
  </section>;
}
