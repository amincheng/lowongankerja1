import React, { useState } from 'react';
import { requestJson } from '../../shared/http.js';
import { useLocationList } from '../../shared/LocationRegion.jsx';

const endpoint = '/api/auth/admin/master/skill-suggestions';

export default function SkillSuggestions({ onUpdated }) {
  const [revision, setRevision] = useState(0);
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const list = useLocationList(endpoint + '?revision=' + revision, null);
  const items = list?.items?.items;

  async function review(event) {
    event.preventDefault();
    const action = event.nativeEvent.submitter?.value ?? 'approve';
    if (action === 'reject' && !window.confirm('Tolak usulan skill ini?')) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setFeedback(null);
    try {
      const { message } = await requestJson(endpoint + '/' + selected.id, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...fields, action })
      });
      setSelected(null);
      setFeedback({ message });
      setRevision(previous => previous + 1);
      onUpdated?.();
    } catch (error) {
      setFeedback({ error: error.message });
    } finally {
      setBusy(false);
    }
  }

  return <section className="dashboard-panel">
    <h2>Usulan Skill</h2>
    {selected && <form className="application" onSubmit={review} key={selected.id}>
      <fieldset className="profile-fields" disabled={busy}>
        <legend>Tinjau Usulan</legend>
        <label>Nama skill<input name="name" defaultValue={selected.name} maxLength={120} required /></label>
        <label>Kelompok skill<input name="group" list="skill-suggestion-groups"
          placeholder="Pilih atau isi kelompok skill" maxLength={120} required /></label>
        <datalist id="skill-suggestion-groups">{list?.items?.groups.map(group => <option value={group} key={group} />)}</datalist>
        <div className="account-actions">
          <button className="primary" value="approve">Setujui</button>
          <button className="secondary" value="reject" formNoValidate>Tolak</button>
        </div>
      </fieldset>
    </form>}
    {feedback && <p role={feedback.error ? 'alert' : 'status'}>{feedback.error || feedback.message}</p>}
    {!list && <p role="status">Memuat usulan…</p>}
    {list?.error && <p role="alert">{list.error}</p>}
    {items && (items.length ? <ul className="company-list">{items.map(item => <li key={item.id}>
      <strong>{item.name}</strong>
      <button className="secondary" type="button" disabled={busy} onClick={() => { setSelected(item); setFeedback(null); }}>Tinjau</button>
    </li>)}</ul> : <p>Belum ada usulan yang menunggu tinjauan.</p>)}
  </section>;
}
