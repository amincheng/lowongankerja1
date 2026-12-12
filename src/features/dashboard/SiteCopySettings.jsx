import React, { useState } from 'react';
import { requestJson } from '../../shared/http.js';

export default function SiteCopySettings({ settings, onSaved }) {
  const [key, setKey] = useState(settings.pages[0].path);
  const [draft, setDraft] = useState(settings.pages[0]);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const copyright = key === 'copyright';

  function select(value) {
    setKey(value);
    setDraft(value === 'copyright' ? settings.copyright : settings.pages.find(page => page.path === value));
    setFeedback(null);
  }

  function update(field, value) {
    setDraft(previous => ({ ...previous, [field]: value }));
  }

  function editSection(index, fields) {
    update('sections', draft.sections.map((part, position) => position === index ? { ...part, ...fields } : part));
  }

  async function save(event) {
    event.preventDefault();
    setFeedback(null);
    setPending(true);
    try {
      const saved = await requestJson('/api/auth/admin/site-copy/' + (copyright ? key : key.slice(1)), {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(draft)
      });
      setDraft(previous => ({ ...previous, ...saved }));
      onSaved(key, saved);
      setFeedback({ message: 'Teks situs diperbarui.' });
    } catch (error) {
      setFeedback({ error: error.message });
    } finally {
      setPending(false);
    }
  }

  return <section className="dashboard-panel">
    <h2>Isi halaman dan copyright</h2>
    <label className="master-filter">Pilih teks yang ingin diedit
      <select value={key} onChange={event => select(event.target.value)} disabled={pending}>
        {settings.pages.map(page => <option value={page.path} key={page.path}>{page.title}</option>)}
        <option value="copyright">Teks copyright di footer</option>
      </select>
    </label>
    <form className="application account-form" onSubmit={save}>
      <fieldset className="profile-fields" disabled={pending}>
        <legend>{copyright ? 'Teks copyright' : 'Judul dan pengantar'}</legend>
        {copyright ? <label>Baris paling bawah situs<input required maxLength={240} value={draft.text}
          onChange={event => update('text', event.target.value)} /></label> : <>
          <label>Judul halaman<input required maxLength={100} value={draft.title} onChange={event => update('title', event.target.value)} /></label>
          <label>Deskripsi untuk mesin pencari<textarea required rows={2} maxLength={250} value={draft.description}
            onChange={event => update('description', event.target.value)} /></label>
          <label>Paragraf pengantar<textarea required rows={3} maxLength={1000} value={draft.intro}
            onChange={event => update('intro', event.target.value)} /></label>
          <a className="dashboard-link" href={key} target="_blank" rel="noreferrer">Buka halaman publik</a>
        </>}
      </fieldset>
      {!copyright && <>
        <p>Pisahkan paragraf dengan baris kosong. Gunakan <code>- </code> untuk daftar, <code>**tebal**</code> untuk penekanan, dan <code>[teks](https://alamat)</code> untuk tautan.</p>
        {draft.sections.map((part, index) => <fieldset className="profile-fields" disabled={pending} key={part.id}>
          <legend>Bagian {index + 1}</legend>
          <label>Judul bagian<input required maxLength={120} value={part.title}
            onChange={event => editSection(index, { title: event.target.value })} /></label>
          <label>Isi bagian<textarea required rows={7} maxLength={5000} value={part.body}
            onChange={event => editSection(index, { body: event.target.value })} /></label>
          {draft.sections.length > 1 && <button className="secondary" type="button"
            onClick={() => update('sections', draft.sections.filter((_part, position) => position !== index))}>Hapus bagian ini</button>}
        </fieldset>)}
        <button className="secondary" type="button" disabled={pending || draft.sections.length >= 12}
          onClick={() => update('sections', [...draft.sections, { id: 'bagian-' + crypto.randomUUID(), title: '', body: '' }])}>Tambah bagian</button>
      </>}
      {feedback?.error && <p role="alert" className="error">{feedback.error}</p>}
      {feedback?.message && <p role="status">{feedback.message}</p>}
      <button className="primary" disabled={pending}>{pending ? 'Menyimpan…' : 'Simpan teks situs'}</button>
    </form>
  </section>;
}
