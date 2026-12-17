import { dashboardPath } from '../../../server/site-pages.js';
import React, { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { requestJson } from '../../shared/http.js';
import { useLocationList } from '../../shared/LocationRegion.jsx';

const base = '/api/auth/admin/master';
const directory = {
  categories: { title: 'Kategori lowongan', item: 'kategori', path: base + '/categories', key: 'slug' },
  subcategories: { title: 'Subkategori lowongan', item: 'subkategori', path: base + '/subcategories', key: 'id' },
  'employment-types': { title: 'Tipe kerja', item: 'tipe kerja', path: base + '/employment-types', key: 'name', remote: true, nameLimit: 80 },
  skills: { title: 'Master skill', item: 'skill', path: base + '/skills', key: 'id', hasGroup: true, remote: true },
  'article-categories': { title: 'Kategori artikel', item: 'kategori artikel', path: base + '/article-categories',
    key: 'code', hasOrder: true, remote: true },
  'tag-types': { title: 'Jenis tag lokasi', item: 'jenis tag', path: '/api/auth/admin/locations/tag-types',
    key: 'code', hasOrder: true, hasCode: true, remote: true }
};
const emptyFields = { name: '', group: '', code: '', sortOrder: '100' };
const size = 20;

export default function MasterCatalog({ kind, categories, categorySlug, onNavigate, onCatalogChanged, showAllSubcategories = false }) {
  const config = directory[kind];
  const [revision, setRevision] = useState(0);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const [fields, setFields] = useState(emptyFields);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const parent = showAllSubcategories ? null :
    categorySlug ? categories.find(item => item.slug === categorySlug) : categories[0];
  const categoryMissing = Boolean(categorySlug && categories.length && !parent);
  const remote = useLocationList(config.remote ? config.path + '?revision=' + revision : '', 'items');
  const items = kind === 'categories' ? categories : kind === 'subcategories'
    ? showAllSubcategories
      ? categories.flatMap(category => category.subcategories.map(item => ({ ...item, parentName: category.name })))
      : parent?.subcategories ?? []
    : remote?.items ?? [];
  const term = query.trim().toLowerCase();
  const matching = items.filter(item => [item.name, item.group, item.parentName, item.slug, item.code].some(value => value?.toLowerCase().includes(term)));
  const pages = Math.max(1, Math.ceil(matching.length / size));
  const selectedPage = Math.min(page, pages);
  const creating = editing === 'new';

  function open(item) {
    setEditing(item ?? 'new');
    setFields(item ? { ...emptyFields, ...item, name: item.name ?? '', sortOrder: String(item.sortOrder ?? 100) } : emptyFields);
    setError('');
    setMessage('');
  }

  async function mutate(method, item) {
    const path = method === 'POST' && kind === 'subcategories'
      ? base + '/categories/' + encodeURIComponent(parent.slug) + '/subcategories'
      : config.path + (method === 'POST' ? '' : '/' + encodeURIComponent(item[config.key]));
    setPending(true);
    setError('');
    setMessage('');
    try {
      const values = { name: fields.name };
      if (config.hasGroup) values.group = fields.group;
      if (config.hasOrder) values.sortOrder = Number(fields.sortOrder);
      if (config.hasCode) values.code = fields.code;
      await requestJson(path, method === 'DELETE' ? { method } : {
        method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values)
      });
      setEditing(null);
      if (config.remote) setRevision(previous => previous + 1);
      if (kind === 'categories' || kind === 'subcategories' || kind === 'skills') onCatalogChanged();
      setMessage(method === 'DELETE' ? 'Data master dihapus.' : 'Data master disimpan.');
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }

  return <section className="dashboard-panel">
    <h2>{config.title}</h2>
    {kind === 'subcategories' && <label className="master-filter">Kategori induk
      <select value={parent?.slug ?? (showAllSubcategories && categories.length ? '*' : '')}
        disabled={!categories.length || pending} onChange={event =>
          onNavigate(event.target.value === '*' ? 'subcategories/all' : 'categories/' + event.target.value)}>
        {!categories.length && <option value="">Belum ada kategori lowongan</option>}
        {categoryMissing && <option value="" disabled>Kategori tidak ditemukan</option>}
        {categories.length > 0 && <option value="*">Semua kategori</option>}
        {categories.map(item => <option key={item.slug} value={item.slug}>{item.name}</option>)}
      </select>
    </label>}
    <div className="master-toolbar">
      <label className="master-search"><Search size={16} />
        <input type="search" aria-label={'Cari ' + config.item} placeholder={'Cari ' + config.item} value={query}
          onChange={event => { setQuery(event.target.value); setPage(1); }} />
      </label>
      <button className="primary" type="button" disabled={pending || (kind === 'subcategories' && !parent)} onClick={() => open(null)}>
        <Plus size={16} /> Tambah {config.item}
      </button>
    </div>
    {editing && <form className="application company-location-editor" onSubmit={event => {
      event.preventDefault();
      mutate(creating ? 'POST' : 'PUT', editing);
    }}>
      <h3>{creating ? 'Tambah ' : 'Edit '}{config.item}</h3>
      <div className="form-columns">
        <label>Nama {config.item}<input autoFocus required maxLength={config.nameLimit ?? 120} value={fields.name} disabled={pending}
          onChange={event => setFields({ ...fields, name: event.target.value })} /></label>
        {config.hasGroup && <label>Kelompok skill<input required maxLength={120} value={fields.group} disabled={pending}
          list="master-skill-groups" onChange={event => setFields({ ...fields, group: event.target.value })} />
          <datalist id="master-skill-groups">{[...new Set(items.map(item => item.group))].map(group => <option key={group} value={group} />)}</datalist>
        </label>}
        {config.hasCode && <label>Kode jenis<input required pattern="[a-z]{1,25}" maxLength={25} value={fields.code}
          readOnly={!creating} disabled={pending} onChange={event => setFields({ ...fields, code: event.target.value.toLowerCase() })} /></label>}
        {config.hasOrder && <label>Urutan tampil<input type="number" required min="0" max="100000" value={fields.sortOrder}
          disabled={pending} onChange={event => setFields({ ...fields, sortOrder: event.target.value })} /></label>}
      </div>
      <div className="account-actions">
        <button className="primary" disabled={pending}>{pending ? 'Menyimpan…' : 'Simpan'}</button>
        <button className="secondary" type="button" disabled={pending} onClick={() => { setEditing(null); setError(''); }}>Batal</button>
      </div>
    </form>}
    {message && <p className="success" role="status">{message}</p>}
    {(error || remote?.error) && <p className="error" role="alert">{error || remote.error}</p>}
    {config.remote && !remote ? <p role="status">Memuat data master…</p> : matching.length ? (
      <>
        <ul className="company-list">
          {matching.slice((selectedPage - 1) * size, selectedPage * size).map(item => <li key={item[config.key]}>
            <div>
              {kind === 'categories' ? <>
                <a className="dashboard-link" href={dashboardPath('categories/' + item.slug)} onClick={event => {
                  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                  event.preventDefault();
                  onNavigate('categories/' + item.slug);
                }}>{item.name}</a>
                <p>{item.subcategories.length} subkategori</p>
              </> : <strong>{item.name || item.code}</strong>}
              {item.group && <p>{item.group}</p>}
              {item.parentName && <p>{item.parentName}</p>}
              {item.code && <p>{item.code} · Urutan {item.sortOrder}</p>}
            </div>
            <div className="account-actions">
              <button type="button" className="secondary" disabled={pending} aria-label={'Edit ' + (item.name || item.code)}
                onClick={() => open(item)}>Edit</button>
              <button type="button" className="secondary master-delete" disabled={pending} aria-label={'Hapus ' + (item.name || item.code)} onClick={() => {
                if (window.confirm('Hapus ' + (item.name || item.code) + '?')) mutate('DELETE', item);
              }}>Hapus</button>
            </div>
          </li>)}
        </ul>
        {pages > 1 && <div className="master-toolbar">
          <button className="secondary" type="button" disabled={selectedPage === 1} onClick={() => setPage(selectedPage - 1)}>Sebelumnya</button>
          <span>Halaman {selectedPage} dari {pages}</span>
          <button className="secondary" type="button" disabled={selectedPage === pages} onClick={() => setPage(selectedPage + 1)}>Berikutnya</button>
        </div>}
      </>
    ) : <p>Belum ada data yang cocok.</p>}
  </section>;
}
