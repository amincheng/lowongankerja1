import React, { useState } from 'react';
import LocationRegion, { emptyRegion, useLocationList } from '../../shared/LocationRegion.jsx';
import { requestJson } from '../../shared/http.js';

const endpoint = '/api/auth/admin/locations/tags';
const emptyTag = { name: '', typeCode: '', active: true, regions: [] };
const coverageLabel = region => [region.districtName, region.cityName, region.provinceName].filter(Boolean).join(', ');
const sameCoverage = (a, b) => a.countryCode === b.countryCode && a.provinceCode === b.provinceCode &&
  (a.cityCode || '') === (b.cityCode || '') && (a.districtCode || '') === (b.districtCode || '');

function TagEditor({ initialTag, types, onClose, onChanged, onTotalChanged }) {
  const [tag, setTag] = useState(initialTag);
  const [draft, setDraft] = useState({ name: initialTag.name, typeCode: initialTag.typeCode, active: initialTag.active });
  const [region, setRegion] = useState(emptyRegion);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const path = tag.id ? endpoint + '/' + tag.id : endpoint;

  async function save(url, method, body, message) {
    setPending(true);
    setFeedback(null);
    try {
      const result = await requestJson(url, body ? {
        method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
      } : { method });
      if (result.tag) setTag(result.tag);
      setFeedback({ message });
      onChanged();
      if (method === 'POST' && url === endpoint) onTotalChanged();
      return true;
    } catch (error) {
      setFeedback({ error: error.message });
      return false;
    } finally {
      setPending(false);
    }
  }

  async function addRegion(event) {
    event.preventDefault();
    const added = await save(path + '/regions', 'POST', {
      ...region, cityCode: region.cityCode || null, districtCode: region.districtCode || null
    }, 'Cakupan wilayah ditambahkan.');
    if (added) setRegion(emptyRegion);
  }

  return <div className="company-location-editor">
    <form className="application" onSubmit={event => {
      event.preventDefault();
      save(path, tag.id ? 'PUT' : 'POST', draft, tag.id ? 'Tag disimpan.' : 'Tag dibuat. Cakupan wilayah dapat ditambahkan di bawah.');
    }}>
      <h3>{tag.id ? 'Edit tag lokasi' : 'Tambah tag lokasi'}</h3>
      <div className="form-columns">
        <label>Nama tag lokasi<input value={draft.name} maxLength={120} required disabled={pending}
          onChange={event => setDraft({ ...draft, name: event.target.value })} /></label>
        <label>Jenis tag<select value={draft.typeCode} required disabled={pending || !types?.items?.length}
          onChange={event => setDraft({ ...draft, typeCode: event.target.value })}>
          <option value="">Pilih jenis tag</option>
          {types?.items?.map(type => <option value={type.code} key={type.code}>{type.name}</option>)}
        </select></label>
      </div>
      <label className="recruitment-checkbox"><input type="checkbox" checked={draft.active} disabled={pending}
        onChange={event => setDraft({ ...draft, active: event.target.checked })} /> Tag aktif</label>
      <div className="account-actions">
        <button className="primary" disabled={pending || !types?.items?.length}>Simpan tag</button>
        <button className="secondary" type="button" disabled={pending} onClick={onClose}>Tutup editor</button>
      </div>
    </form>
    {tag.id && <div className="work-history">
      <h3>Cakupan wilayah</h3>
      {tag.regions.length ? <ul className="company-list">{tag.regions.map(scope => <li key={scope.id}>
        <span>{coverageLabel(scope)}</span>
        <button className="secondary" type="button" disabled={pending} aria-label={'Hapus cakupan ' + coverageLabel(scope)}
          onClick={() => save(path + '/regions/' + scope.id, 'DELETE', null, 'Cakupan wilayah dihapus.')}>Hapus cakupan</button>
      </li>)}</ul> : <p>Tambahkan cakupan agar tag dapat muncul di pilihan lokasi dan pencarian.</p>}
      <form className="application" onSubmit={addRegion}>
        <LocationRegion region={region} cityOptional disabled={pending}
          onChange={values => setRegion(previous => ({ ...previous, ...values }))} />
        <button className="secondary" disabled={pending || !region.provinceCode ||
          tag.regions.some(scope => sameCoverage(scope, region))}>Tambah cakupan</button>
      </form>
    </div>}
    {feedback?.error && <p role="alert" className="error">{feedback.error}</p>}
    {feedback?.message && <p role="status">{feedback.message}</p>}
  </div>;
}

export default function LocationTagCatalog({ onTotalChanged }) {
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [before, setBefore] = useState('');
  const [revision, setRevision] = useState(0);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const types = useLocationList('/api/locations/tag-types', 'types');
  const list = useLocationList(endpoint + '?' + new URLSearchParams({ q, before, revision }), null);
  const refresh = () => setRevision(value => value + 1);

  async function remove(tag) {
    if (!window.confirm('Hapus tag lokasi ' + tag.name + '?')) return;
    setDeleting(true);
    setError('');
    try {
      await requestJson(endpoint + '/' + tag.id, { method: 'DELETE' });
      if (editing?.id === tag.id) setEditing(null);
      setBefore('');
      refresh();
      onTotalChanged();
    } catch (error) {
      setError(error.message);
    } finally {
      setDeleting(false);
    }
  }

  return <section className="dashboard-panel">
    <h2>Tag lokasi</h2>
    <p>Simpan nama dan jenis tag terlebih dahulu. Setelah itu, tambahkan satu atau beberapa provinsi, kabupaten/kota, atau kecamatan.</p>
    <form className="application location-tag-toolbar" onSubmit={event => {
      event.preventDefault();
      setQ(search);
      setBefore('');
      refresh();
    }}>
      <label>Cari tag lokasi<input type="search" value={search} maxLength={120} onChange={event => setSearch(event.target.value)} /></label>
      <button className="secondary" type="submit">Cari</button>
      <button className="primary" type="button" disabled={deleting || Boolean(editing)} onClick={() => setEditing(emptyTag)}>Tambah tag lokasi</button>
    </form>
    {editing && <TagEditor key={editing.id ?? 'new'} initialTag={editing} types={types} onChanged={refresh}
      onTotalChanged={onTotalChanged} onClose={() => setEditing(null)} />}
    {list?.items && (list.items.tags.length ? <ul className="company-list">{list.items.tags.map(tag => <li key={tag.id}>
      <div><strong>{tag.name}</strong><p>{tag.typeName} · {tag.active ? 'Aktif' : 'Nonaktif'}</p>
        <p>{tag.regions.length ? tag.regions.map(coverageLabel).join(' · ') : 'Belum memiliki cakupan wilayah'}</p>
      </div>
      <div className="account-actions">
        <button className="secondary" type="button" disabled={deleting || Boolean(editing)} onClick={() => setEditing(tag)}>Edit tag</button>
        <button className="secondary master-delete" type="button" disabled={deleting || Boolean(editing)} onClick={() => remove(tag)}>Hapus tag</button>
      </div>
    </li>)}</ul> : <p>Belum ada tag lokasi yang cocok.</p>)}
    {!list && <p role="status">Memuat tag lokasi…</p>}
    {(error || list?.error || types?.error) && <p role="alert">{error || list?.error || types?.error}</p>}
    <div className="account-actions">
      {before && <button className="secondary" type="button" onClick={() => setBefore('')}>Halaman pertama</button>}
      {list?.items?.next && <button className="secondary" type="button" onClick={() => setBefore(String(list.items.next))}>Berikutnya</button>}
    </div>
  </section>;
}
