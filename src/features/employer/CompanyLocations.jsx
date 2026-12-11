import React, { useEffect, useState } from 'react';
import { MapPin, Plus } from 'lucide-react';
import { requestJson } from '../../shared/http.js';

const regions = '/api/locations/countries';
const emptyLocation = { label: '', countryCode: 'ID', provinceCode: '', cityCode: '', typeCode: '', masterTagId: null, address: '', active: true };

function LocationEditor({ endpoint, initial, onSave, onCancel }) {
  const [location, setLocation] = useState(() => ({ ...emptyLocation, ...initial, typeCode: initial.typeCode ?? '' }));
  const [countries, setCountries] = useState([]);
  const [provinces, setProvinces] = useState([]);
  const [cities, setCities] = useState([]);
  const [types, setTypes] = useState([]);
  const [tags, setTags] = useState([]);
  const [regionError, setRegionError] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const { countryCode, provinceCode } = location;

  useEffect(() => {
    const controller = new AbortController();
    requestJson(regions, { signal: controller.signal }).then(data => setCountries(data.countries)).catch(error => {
      if (!controller.signal.aborted) setRegionError(error.message);
    });
    requestJson('/api/locations/tag-types', { signal: controller.signal }).then(data => setTypes(data.types)).catch(error => {
      if (!controller.signal.aborted) setRegionError(error.message);
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!countryCode) return;
    const controller = new AbortController();
    requestJson(regions + '/' + encodeURIComponent(countryCode) + '/provinces', { signal: controller.signal })
      .then(data => setProvinces(data.provinces))
      .catch(error => { if (!controller.signal.aborted) setRegionError(error.message); });
    return () => controller.abort();
  }, [countryCode]);

  useEffect(() => {
    if (!countryCode || !provinceCode) return;
    const controller = new AbortController();
    requestJson(regions + '/' + encodeURIComponent(countryCode) + '/provinces/' + encodeURIComponent(provinceCode) + '/cities', {
      signal: controller.signal
    }).then(data => setCities(data.cities))
      .catch(error => { if (!controller.signal.aborted) setRegionError(error.message); });
    return () => controller.abort();
  }, [countryCode, provinceCode]);

  useEffect(() => {
    if (!countryCode || !provinceCode || !location.cityCode) return;
    const controller = new AbortController();
    requestJson(regions + '/' + countryCode + '/provinces/' + provinceCode + '/cities/' + location.cityCode + '/tags', {
      signal: controller.signal
    }).then(data => setTags(data.tags))
      .catch(error => { if (!controller.signal.aborted) setRegionError(error.message); });
    return () => controller.abort();
  }, [countryCode, provinceCode, location.cityCode]);

  function change(values) {
    setLocation(previous => ({ ...previous, ...values }));
  }

  async function save(event) {
    event.preventDefault();
    setError('');
    setPending(true);
    try {
      const data = await requestJson(initial.id ? endpoint + '/' + initial.id : endpoint, {
        method: initial.id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(location)
      });
      onSave(data.location);
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }

  return <form className="application company-location-editor" onSubmit={save}>
    <label>Negara<select aria-label="Negara" value={countryCode} required disabled={pending || !countries.length} onChange={event => {
      setProvinces([]);
      setCities([]);
      setTags([]);
      setRegionError('');
      change({ countryCode: event.target.value, provinceCode: '', cityCode: '', masterTagId: null });
    }}>
      <option value="">Pilih negara</option>
      {countries.map(country => <option key={country.code} value={country.code}>{country.name}</option>)}
    </select></label>
    <div className="form-columns">
      <label>Provinsi<select aria-label="Provinsi" value={provinceCode} required disabled={pending || !provinces.length}
        onChange={event => {
          setCities([]);
          setTags([]);
          setRegionError('');
          change({ provinceCode: event.target.value, cityCode: '', masterTagId: null });
        }}>
        <option value="">Pilih provinsi</option>
        {provinces.map(province => <option key={province.code} value={province.code}>{province.name}</option>)}
      </select></label>
      <label>Kabupaten/Kota<select aria-label="Kabupaten/Kota" value={location.cityCode} required disabled={pending || !cities.length}
        onChange={event => {
          setTags([]);
          change({ cityCode: event.target.value, masterTagId: null });
        }}>
        <option value="">Pilih kabupaten/kota</option>
        {cities.map(city => <option key={city.code} value={city.code}>{city.name}</option>)}
      </select></label>
    </div>
    {location.cityCode && (tags.length > 0 || location.masterTagId) && <label>Pilih dari master lokasi
      <select aria-label="Pilih dari master lokasi" value={location.masterTagId ?? ''} disabled={pending} onChange={event => {
        const tag = tags.find(item => item.id === Number(event.target.value));
        change(tag ? { masterTagId: tag.id, label: tag.name, typeCode: tag.typeCode } : { masterTagId: null });
      }}>
        <option value="">Buat tag khusus perusahaan</option>
        {location.masterTagId && !tags.some(tag => tag.id === location.masterTagId) &&
          <option value={location.masterTagId}>{location.label} (tag tersimpan)</option>}
        {tags.map(tag => <option key={tag.id} value={tag.id}>{tag.name} · {tag.typeName}</option>)}
      </select>
    </label>}
    <label>Nama tag lokasi<input value={location.label} placeholder="Contoh: Gedung XXXX atau Kalibata" maxLength={120}
      onChange={event => change({ label: event.target.value, masterTagId: null })} required disabled={pending} /></label>
    <label>Jenis tag<select aria-label="Jenis tag" value={location.typeCode} required disabled={pending || !types.length}
      onChange={event => change({ typeCode: event.target.value, masterTagId: null })}>
      <option value="">Pilih jenis tag</option>
      {types.map(type => <option key={type.code} value={type.code}>{type.name}</option>)}
    </select></label>
    <label>Alamat untuk ditampilkan pada iklan (opsional)<textarea value={location.address} rows={2} maxLength={300}
      onChange={event => change({ address: event.target.value })} disabled={pending} /></label>
    {initial.id && <label className="location-toggle"><input type="checkbox" checked={location.active}
      disabled={pending} onChange={event => change({ active: event.target.checked })} /> Lokasi aktif</label>}
    {(error || regionError) && <p className="error" role="alert">{error || regionError}</p>}
    <div className="account-actions">
      <button className="primary" disabled={pending || !provinceCode || !location.cityCode || !location.typeCode || !cities.some(city => city.code === location.cityCode)}>
        {pending ? 'Menyimpan…' : 'Simpan tag lokasi'}
      </button>
      <button className="secondary" type="button" onClick={onCancel} disabled={pending}>Batal</button>
    </div>
  </form>;
}

export default function CompanyLocations({ companyId, readOnly, onUpdated }) {
  const [locations, setLocations] = useState(null);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const endpoint = '/api/auth/employer/companies/' + companyId + '/locations';

  useEffect(() => {
    const controller = new AbortController();
    requestJson(endpoint, { signal: controller.signal }).then(data => setLocations(data.locations)).catch(error => {
      if (!controller.signal.aborted) setError(error.message);
    });
    return () => controller.abort();
  }, [endpoint]);

  function saved(location) {
    setLocations(previous => [...previous.filter(item => item.id !== location.id), location]
      .sort((a, b) => Number(b.active) - Number(a.active) || a.label.localeCompare(b.label)));
    setEditing(null);
    setStatus('Tag lokasi disimpan.');
    onUpdated();
  }

  return <section className="company-team" aria-labelledby="company-locations-title">
    <h3 id="company-locations-title">Tag lokasi</h3>
    {error ? <p role="alert">{error}</p> : !locations ? <p role="status">Memuat lokasi…</p> : (
      <>
        {locations.length ? <ul>
          {locations.map(location => <li key={location.id}>
            <div><strong className="location-tag">{location.label}</strong><span>{[location.typeName, location.cityName, location.provinceName].filter(Boolean).join(' · ')}</span>
              {location.address && <span>{location.address}</span>}
              {!location.active && <span>Nonaktif</span>}
            </div>
            {!readOnly && <button className="secondary" type="button" aria-label={'Edit tag lokasi ' + location.label}
              onClick={() => { setEditing(location); setStatus(''); }}><MapPin size={16} /> Edit</button>}
          </li>)}
        </ul> : <p>Belum ada tag lokasi. Tambahkan nama gedung, kawasan, atau tempat kerja yang ingin ditampilkan di iklan.</p>}
        {!readOnly && !editing && <button className="secondary" type="button"
          onClick={() => { setEditing(emptyLocation); setStatus(''); }}><Plus size={16} /> Tambah tag lokasi</button>}
        {!readOnly && editing && <LocationEditor key={editing.id ?? 'new'} endpoint={endpoint} initial={editing}
          onSave={saved} onCancel={() => setEditing(null)} />}
        {status && <p className="success" role="status">{status}</p>}
      </>
    )}
  </section>;
}
