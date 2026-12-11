import React, { useEffect, useState } from 'react';
import { MapPin, Plus } from 'lucide-react';
import { requestJson } from '../../shared/http.js';
import LocationRegion, { cityPath, emptyRegion, useLocationList } from '../../shared/LocationRegion.jsx';

const emptyLocation = { ...emptyRegion, masterTagId: null, address: '', active: true };

function LocationEditor({ endpoint, initial, onSave, onCancel }) {
  const [location, setLocation] = useState(() => ({ ...emptyLocation, ...initial }));
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const path = cityPath(location);
  const tagList = useLocationList(path && path + '/tags', 'tags');
  const available = (tagList?.items ?? []).filter(tag => !location.districtCode ||
    !tag.districtCode || tag.districtCode === location.districtCode);

  function change(values) {
    setError('');
    setLocation(previous => ({ ...previous, ...values }));
  }

  async function save(event) {
    event.preventDefault();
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
    <LocationRegion region={location} disabled={pending}
      onChange={values => change({ ...values, masterTagId: null })} />
    {path && <label>Tag lokasi (opsional)
      <select aria-label="Tag lokasi (opsional)" value={location.masterTagId ?? ''} disabled={pending}
        onChange={event => change({ masterTagId: event.target.value ? Number(event.target.value) : null })}>
        <option value="">Tanpa tag lokasi</option>
        {location.masterTagId && !available.some(tag => tag.id === location.masterTagId) &&
          <option value={location.masterTagId}>{location.label} (tag tersimpan)</option>}
        {available.map(tag => <option key={tag.id} value={tag.id}>
          {[tag.name, tag.typeName, tag.districtName].filter(Boolean).join(' · ')}
        </option>)}
      </select>
    </label>}
    {path && tagList && !available.length && <p>Belum ada tag master aktif untuk wilayah ini. Lokasi tetap bisa disimpan.</p>}
    <label>Alamat untuk ditampilkan pada iklan (opsional)<textarea value={location.address} rows={2} maxLength={300}
      onChange={event => change({ address: event.target.value })} disabled={pending} /></label>
    {initial.id && <label className="location-toggle"><input type="checkbox" checked={location.active}
      disabled={pending} onChange={event => change({ active: event.target.checked })} /> Lokasi aktif</label>}
    {(error || tagList?.error) && <p className="error" role="alert">{error || tagList.error}</p>}
    <div className="account-actions">
      <button className="primary" disabled={pending || !location.countryCode || !location.provinceCode || !location.cityCode}>
        {pending ? 'Menyimpan…' : 'Simpan lokasi perusahaan'}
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
    setStatus('Lokasi perusahaan disimpan.');
    onUpdated();
  }

  return <section className="company-team" aria-labelledby="company-locations-title">
    <h3 id="company-locations-title">Lokasi perusahaan</h3>
    {error ? <p role="alert">{error}</p> : !locations ? <p role="status">Memuat lokasi…</p> : (
      <>
        {locations.length ? <ul>
          {locations.map(location => <li key={location.id}>
            <div><strong className={location.masterTagId ? 'location-tag' : undefined}>
              {location.masterTagId ? location.label : location.districtName || location.cityName}
            </strong><span>{[location.typeName, location.districtName, location.cityName, location.provinceName].filter(Boolean).join(' · ')}</span>
              {location.address && <span>{location.address}</span>}
              {!location.active && <span>Nonaktif</span>}
            </div>
            {!readOnly && <button className="secondary" type="button" aria-label={'Edit lokasi ' + location.label}
              onClick={() => { setEditing(location); setStatus(''); }}><MapPin size={16} /> Edit</button>}
          </li>)}
        </ul> : <p>Belum ada lokasi. Pilih provinsi dan kabupaten/kota. Kecamatan serta tag dari Master lokasi boleh dikosongkan.</p>}
        {!readOnly && !editing && <button className="secondary" type="button"
          onClick={() => { setEditing(emptyLocation); setStatus(''); }}><Plus size={16} /> Tambah lokasi perusahaan</button>}
        {!readOnly && editing && <LocationEditor key={editing.id ?? 'new'} endpoint={endpoint} initial={editing}
          onSave={saved} onCancel={() => setEditing(null)} />}
        {status && <p className="success" role="status">{status}</p>}
      </>
    )}
  </section>;
}
