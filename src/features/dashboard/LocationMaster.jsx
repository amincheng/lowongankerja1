import React, { useEffect, useState } from 'react';
import { requestJson } from '../../shared/http.js';

const publicApi = '/api/locations';
const adminApi = '/api/auth/admin/locations';
const cityKinds = [
  ['regency', 'Kabupaten'], ['city', 'Kota'],
  ['administrative_regency', 'Kabupaten Administrasi'], ['administrative_city', 'Kota Administrasi']
];

function useMasterList(url, key, revision) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    requestJson(url, { signal: controller.signal })
      .then(data => setResult({ url, items: data[key] }))
      .catch(error => {
        if (!controller.signal.aborted) setResult({ url, error: error.message });
      });
    return () => controller.abort();
  }, [url, key, revision]);
  return result?.url === url ? result : null;
}

function MasterPicker({ label, selection, data, onSelect, onAdd, onEdit, onDelete, enabled, deleting }) {
  const items = data?.items ?? [];
  const selected = items.find(item => String(item.code ?? item.id) === selection);
  return <section className="master-location-picker">
    <label>{label}
      <select aria-label={label} value={selection} disabled={deleting || !enabled || !items.length} onChange={event => onSelect(event.target.value)}>
        <option value="">Pilih {label.toLowerCase()}</option>
        {items.map(item => <option key={item.code ?? item.id} value={item.code ?? item.id}>
          {item.name}{item.typeName ? ' · ' + item.typeName : ''}{item.districtName ? ' · ' + item.districtName : ''}{item.active === false ? ' (nonaktif)' : ''}
        </option>)}
      </select>
    </label>
    {data?.error && <p role="alert">{data.error}</p>}
    <div className="account-actions">
      <button type="button" className="secondary" disabled={deleting || !enabled} onClick={onAdd}>Tambah {label.toLowerCase()}</button>
      <button type="button" className="secondary" disabled={deleting || !selected} onClick={() => onEdit(selected)}>Edit</button>
      <button type="button" className="secondary master-delete" disabled={deleting || !selected} onClick={() => onDelete(selected)}>Hapus</button>
    </div>
  </section>;
}

function MasterEditor({ editor, types, districts, onSaved, onClose }) {
  const { kind, label, path, item } = editor;
  const [values, setValues] = useState(item ?? {
    code: '', name: '', alpha3: '', kind: '', typeCode: '', active: true, districtCode: editor.initialDistrict
  });
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  function change(key, value) {
    setValues(previous => ({ ...previous, [key]: value }));
  }

  async function save(event) {
    event.preventDefault();
    setPending(true);
    setError('');
    try {
      const response = await requestJson(adminApi + path + (item ? '/' + (item.code ?? item.id) : ''), {
        method: item ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values)
      });
      onSaved(kind, response.region ?? response.tag);
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }

  return <form className="application company-location-editor" onSubmit={save}>
    <h3>{item ? 'Edit ' : 'Tambah '}{label.toLowerCase()}</h3>
    {kind !== 'tag' && <label>Kode {label.toLowerCase()}<input value={values.code}
      maxLength={kind === 'country' ? 2 : 30} onChange={event => change('code', event.target.value.toUpperCase())}
      required readOnly={Boolean(item)} /></label>}
    <label>Nama {label.toLowerCase()}<input value={values.name} maxLength={120} required
      onChange={event => change('name', event.target.value)} /></label>
    {kind === 'country' && <label>Kode negara tiga huruf<input value={values.alpha3} maxLength={3} required
      onChange={event => change('alpha3', event.target.value.toUpperCase())} /></label>}
    {kind === 'city' && <label>Jenis wilayah<select aria-label="Jenis wilayah" value={values.kind} required onChange={event => change('kind', event.target.value)}>
      <option value="">Pilih jenis wilayah</option>
      {cityKinds.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
    </select></label>}
    {kind === 'tag' && <>
      <label>Jenis tag<select aria-label="Jenis tag" value={values.typeCode} required onChange={event => change('typeCode', event.target.value)}>
        <option value="">Pilih jenis tag</option>
        {types.map(type => <option key={type.code} value={type.code}>{type.name}</option>)}
      </select></label>
      <label>Kecamatan tag (opsional)<select aria-label="Kecamatan tag (opsional)" value={values.districtCode ?? ''}
        onChange={event => change('districtCode', event.target.value)}>
        <option value="">Seluruh kabupaten/kota</option>
        {districts.map(district => <option key={district.code} value={district.code}>{district.name}</option>)}
      </select></label>
      <label className="location-toggle"><input type="checkbox" checked={values.active} onChange={event => change('active', event.target.checked)} /> Tag aktif</label>
    </>}
    {error && <p className="error" role="alert">{error}</p>}
    <div className="account-actions">
      <button className="primary" disabled={pending}>{pending ? 'Menyimpan…' : 'Simpan ' + label.toLowerCase()}</button>
      <button className="secondary" type="button" onClick={onClose} disabled={pending}>Batal</button>
    </div>
  </form>;
}

function LocationCatalog() {
  const [country, setCountry] = useState('ID');
  const [province, setProvince] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [tag, setTag] = useState('');
  const [editor, setEditor] = useState(null);
  const [notice, setNotice] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [revision, setRevision] = useState(0);

  const countriesPath = '/countries';
  const provincesPath = country && countriesPath + '/' + country + '/provinces';
  const citiesPath = province && provincesPath + '/' + province + '/cities';
  const selectedCityPath = city && citiesPath + '/' + city;
  const districtsPath = selectedCityPath && selectedCityPath + '/districts';
  const tagsPath = selectedCityPath && selectedCityPath + '/tags';
  const countries = useMasterList(publicApi + countriesPath, 'countries', revision);
  const provinces = useMasterList(provincesPath && publicApi + provincesPath, 'provinces', revision);
  const cities = useMasterList(citiesPath && publicApi + citiesPath, 'cities', revision);
  const districts = useMasterList(districtsPath && publicApi + districtsPath, 'districts', revision);
  const tags = useMasterList(tagsPath && adminApi + tagsPath, 'tags', revision);
  const types = useMasterList(publicApi + '/tag-types', 'types', 0);

  function select(kind, value) {
    if (kind === 'country') {
      setCountry(value);
      setProvince('');
    }
    if (kind === 'province') setProvince(value);
    if (kind === 'country' || kind === 'province') setCity('');
    if (kind === 'city') setCity(value);
    if (['country', 'province', 'city'].includes(kind)) setDistrict('');
    if (kind === 'district') setDistrict(value);
    setTag(kind === 'tag' ? value : '');
    setEditor(null);
    setNotice('');
    setDeleteError('');
  }

  function begin(kind, label, path, item = null) {
    setEditor({ kind, label, path, item, initialDistrict: kind === 'tag' ? district : '' });
    setNotice('');
    setDeleteError('');
  }

  function saved(kind, item) {
    const label = editor.label;
    select(kind, String(item.code ?? item.id));
    setRevision(previous => previous + 1);
    setNotice(label + ' disimpan.');
  }

  async function remove(kind, label, path, item) {
    if (!window.confirm('Hapus ' + item.name + '?')) return;
    setDeleting(true);
    setNotice('');
    setDeleteError('');
    try {
      await requestJson(adminApi + path + '/' + encodeURIComponent(item.code ?? item.id), { method: 'DELETE' });
      select(kind, '');
      setRevision(previous => previous + 1);
      setNotice(label + ' dihapus.');
    } catch (error) {
      setDeleteError(error.message);
    } finally {
      setDeleting(false);
    }
  }

  return <>
    <div className="application master-location-grid">
      {[
        ['country', 'Negara', countriesPath, country, countries],
        ['province', 'Provinsi', provincesPath, province, provinces],
        ['city', 'Kabupaten/Kota', citiesPath, city, cities],
        ['district', 'Kecamatan', districtsPath, district, districts],
        ['tag', 'Tag lokasi', tagsPath, tag, tags]
      ].map(([kind, label, path, selection, data]) => <MasterPicker key={kind}
        label={label} selection={selection} data={data} enabled={Boolean(path)} deleting={deleting}
        onSelect={value => select(kind, value)} onAdd={() => begin(kind, label, path)}
        onEdit={item => begin(kind, label, path, item)} onDelete={item => remove(kind, label, path, item)} />)}
    </div>
    {types?.error && <p role="alert">{types.error}</p>}
    {notice && <p className="success" role="status">{notice}</p>}
    {deleteError && <p className="error" role="alert">{deleteError}</p>}
    {editor && <MasterEditor key={editor.kind + ':' + (editor.item?.code ?? editor.item?.id ?? 'new')}
      editor={editor} types={types?.items ?? []} districts={districts?.items ?? []} onSaved={saved} onClose={() => setEditor(null)} />}
  </>;
}

export default function LocationMaster() {
  return <section className="dashboard-panel">
    <h2>Wilayah dan tag lokasi</h2>
    <LocationCatalog />
  </section>;
}
