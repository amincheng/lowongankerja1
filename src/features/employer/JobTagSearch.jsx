import React, { useState } from 'react';
import { useLocationList } from '../../shared/LocationRegion.jsx';

const endpoint = '/api/auth/admin/locations/tags/options';

export default function JobTagSearch({ location, onChange }) {
  const [query, setQuery] = useState('');
  const [pages, setPages] = useState(['']);
  const [revision, setRevision] = useState(0);
  const keyword = query.trim();
  const result = useLocationList(keyword ? endpoint + '?' + new URLSearchParams({
    q: keyword, before: pages.at(-1), revision
  }) : '', null);
  const selected = location.tagIds.map(id => location.selectedTags?.find(tag => tag.id === id) ??
    result?.items?.tags.find(tag => tag.id === id) ?? { id, name: 'Tag #' + id });

  function toggle(tag, checked) {
    const next = checked ? [...selected, tag] : selected.filter(item => item.id !== tag.id);
    onChange({ tagIds: next.map(item => item.id), selectedTags: next });
  }

  return <fieldset className="job-location-options tag-picker">
    <legend>Tag Lokasi Kerja (Opsional)</legend>
    <label className="job-tag-search">Cari tag lokasi
      <input type="search" value={query} maxLength={120} placeholder="Ketik nama gedung atau kawasan"
        onChange={event => { setQuery(event.target.value); setPages(['']); }}
        onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }} />
    </label>
    <p aria-live="polite">{selected.length} tag terpilih</p>
    {selected.length > 0 && <div className="job-location-tags">
      {selected.map(tag => <button key={tag.id} className="location-tag job-tag-remove" type="button"
        aria-label={'Hapus tag ' + tag.name} onClick={() => toggle(tag, false)}>{tag.name} ×</button>)}
    </div>}
    {keyword && (result?.error ? <p role="alert">{result.error}</p> : !result ? <p role="status">Memuat tag lokasi…</p> :
      result.items.tags.length ? <div className="job-location-tags">
        {result.items.tags.map(tag => <label key={tag.id} className="job-location-tag">
          <input type="checkbox" checked={location.tagIds.includes(tag.id)} onChange={event => toggle(tag, event.target.checked)} />
          <span>{tag.name}<small>{tag.typeName}</small></span>
        </label>)}
      </div> : <p role="status">Tidak ada tag lokasi yang cocok.</p>)}
    {result && <div className="account-actions">
      {pages.length > 1 && <button className="secondary" type="button" onClick={() => setPages(pages.slice(0, -1))}>Sebelumnya</button>}
      {result.items?.next && <button className="secondary" type="button" onClick={() => setPages([...pages, result.items.next])}>Berikutnya</button>}
      <button className="secondary" type="button" onClick={() => { setPages(['']); setRevision(value => value + 1); }}>Muat ulang tag</button>
    </div>}
  </fieldset>;
}
