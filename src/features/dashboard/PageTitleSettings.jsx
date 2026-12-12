import React, { useEffect, useState } from 'react';
import { requestJson } from '../../shared/http.js';
import { jobPageHref, pageTitleParams } from '../../shared/pageTitles.js';

export default function PageTitleSettings({ categories }) {
  const [category, setCategory] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [record, setRecord] = useState(null);
  const [title, setTitle] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const params = pageTitleParams(category, subcategory).toString();
  const activeCategory = categories.find(item => item.name === category);
  const activeSubcategory = activeCategory?.subcategories.find(item => String(item.id) === subcategory);

  useEffect(() => {
    const controller = new AbortController();
    setRecord(null);
    setTitle('');
    setMessage('');
    setError('');
    requestJson('/api/page-titles?' + params, { signal: controller.signal })
      .then(data => {
        if (!controller.signal.aborted) {
          setRecord(data);
          setTitle(data.customTitle ?? '');
        }
      })
      .catch(error => { if (!controller.signal.aborted) setError(error.message); });
    return () => controller.abort();
  }, [params, retry]);

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');
    try {
      const data = await requestJson('/api/auth/admin/page-titles?' + params, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title })
      });
      setRecord(data);
      setTitle(data.customTitle ?? '');
      setMessage(data.customTitle ? 'Judul halaman tersimpan.' : 'Judul bawaan dipulihkan.');
    } catch (error) {
      setError(error.message);
    } finally {
      setSaving(false);
    }
  }

  return <section className="dashboard-panel">
    <h2>Judul halaman</h2>
    <form className="application" onSubmit={save}>
      <div className="form-columns">
        <label>Beranda atau kategori
          <select value={category} disabled={saving} onChange={event => {
            setRecord(null);
            setCategory(event.target.value);
            setSubcategory('');
          }}>
            <option value="">Beranda</option>
            {categories.map(item => <option key={item.name}>{item.name}</option>)}
          </select>
        </label>
        {activeCategory?.subcategories.length > 0 && <label>Subkategori
          <select value={subcategory} disabled={saving} onChange={event => {
            setRecord(null);
            setSubcategory(event.target.value);
          }}>
            <option value="">Halaman kategori</option>
            {activeCategory.subcategories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>}
      </div>
      <label>Judul halaman
        <input value={title} placeholder={record?.defaultTitle} maxLength={160} disabled={saving || !record}
          onChange={event => { setTitle(event.target.value); setMessage(''); }} />
      </label>
      {record && <p>Kosongkan untuk memakai judul bawaan. Maksimal 160 karakter.</p>}
      {!record && !error && <p role="status">Memuat judul…</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      <div className="account-actions">
        <button className="primary" disabled={saving || !record || title === (record.customTitle ?? '')}>
          {saving ? 'Menyimpan…' : 'Simpan judul'}
        </button>
        {record && <a className="secondary" href={jobPageHref(activeCategory, activeSubcategory)} target="_blank" rel="noreferrer">Buka halaman</a>}
        {!record && error && <button className="secondary" type="button" onClick={() => setRetry(value => value + 1)}>Coba lagi</button>}
      </div>
    </form>
  </section>;
}
