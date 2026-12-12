import React, { useState } from 'react';
import LocationRegion, { emptyRegion, useLocationList } from '../../shared/LocationRegion.jsx';
import { requestJson } from '../../shared/http.js';

const endpoint = '/api/auth/admin/locations/groups';
const emptyGroup = { name: '', active: true, cities: [] };
const cityKey = city => [city.countryCode, city.provinceCode, city.cityCode].join(':');

export default function RegionGroups() {
  const [revision, setRevision] = useState(0);
  const [group, setGroup] = useState(emptyGroup);
  const [region, setRegion] = useState(emptyRegion);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const list = useLocationList(endpoint + '?revision=' + revision, 'groups');
  const cities = useLocationList(region.provinceCode ?
    '/api/locations/countries/' + region.countryCode + '/provinces/' + region.provinceCode + '/cities' : '', 'cities');

  function select(id) {
    setGroup(list?.items?.find(item => String(item.id) === id) ?? emptyGroup);
    setRegion(emptyRegion);
    setMessage('');
    setError('');
  }

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const { id } = await requestJson(group.id ? endpoint + '/' + group.id : endpoint, {
        method: group.id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(group)
      });
      setGroup(previous => ({ ...previous, id }));
      setMessage('Grup wilayah tersimpan.');
      setRevision(value => value + 1);
    } catch (error) {
      setError(error.message);
    } finally {
      setSaving(false);
    }
  }

  function addCity() {
    const city = cities?.items?.find(item => item.code === region.cityCode);
    const place = { ...region, city: city?.name ?? region.cityCode };
    setGroup(previous => ({ ...previous, cities: [...previous.cities, place] }));
    setRegion(previous => ({ ...previous, cityCode: '' }));
  }

  async function remove() {
    if (!group.id || !window.confirm('Hapus grup wilayah ' + group.name + '?')) return;
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await requestJson(endpoint + '/' + group.id, { method: 'DELETE' });
      select('');
      setMessage('Grup wilayah dihapus.');
      setRevision(value => value + 1);
    } catch (error) {
      setError(error.message);
    } finally {
      setSaving(false);
    }
  }

  return <section className="dashboard-panel">
    <h2>Grup wilayah pencarian</h2>
    <form className="application" onSubmit={save}>
      <label>Grup wilayah
        <select value={group.id ?? ''} disabled={saving} onChange={event => select(event.target.value)}>
          <option value="">Buat grup baru</option>
          {list?.items?.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <label>Nama grup<input maxLength={120} required value={group.name} disabled={saving}
        onChange={event => setGroup(previous => ({ ...previous, name: event.target.value }))} /></label>
      <label className="recruitment-checkbox"><input type="checkbox" checked={group.active} disabled={saving}
        onChange={event => setGroup(previous => ({ ...previous, active: event.target.checked }))} /> Tampilkan dalam pencarian</label>
      {group.cities.length ? <ul className="company-list">{group.cities.map(city => <li key={cityKey(city)}>
        <strong>{city.city}{city.province ? ' · ' + city.province : ''}</strong>
        <button className="secondary" type="button" disabled={saving} onClick={() =>
          setGroup(previous => ({ ...previous, cities: previous.cities.filter(item => cityKey(item) !== cityKey(city)) }))}>Keluarkan</button>
      </li>)}</ul> : <p>Belum ada kota dalam grup ini.</p>}
      <fieldset className="profile-fields" disabled={saving}>
        <legend>Tambah kota anggota</legend>
        <LocationRegion region={region} onChange={values => setRegion(previous => ({ ...previous, ...values }))}
          showDistrict={false} required={false} disabled={saving} />
        <button type="button" className="secondary" onClick={addCity}
          disabled={!region.cityCode || group.cities.length >= 100 || group.cities.some(city => cityKey(city) === cityKey(region))}>Tambah kota</button>
      </fieldset>
      {message && <p role="status">{message}</p>}
      {(error || list?.error) && <p className="error" role="alert">{error || list.error}</p>}
      <div className="account-actions">
        <button className="primary" disabled={saving || (group.active && !group.cities.length)}>Simpan grup</button>
        {group.id && <button className="secondary master-delete" type="button" onClick={remove} disabled={saving}>Hapus grup</button>}
      </div>
    </form>
  </section>;
}
