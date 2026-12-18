import React, { useState } from 'react';
import LocationRegion, { cityPath, emptyRegion, tagMatchesDistrict, useLocationList } from '../../shared/LocationRegion.jsx';
import JobTagSearch from './JobTagSearch.jsx';

export const emptyWorkLocation = { ...emptyRegion, address: '', tagIds: [] };

export function prefillJobLocations(companyLocations) {
  const grouped = new Map();
  for (const location of companyLocations) {
    if (!location.active) continue;
    const { countryCode, provinceCode, cityCode, cityName, districtCode, masterTagId, address } = location;
    const identity = [countryCode, provinceCode, cityCode, districtCode || ''].join(':');
    if (!grouped.has(identity)) {
      grouped.set(identity, { countryCode, provinceCode, cityCode, cityName, districtCode: districtCode || '', address: '', tagIds: [] });
    }
    const group = grouped.get(identity);
    if (!masterTagId && !group.address) group.address = address;
  }
  return [...grouped.values()];
}

export default function JobLocationField({ index, location, onChange, onRemove, disabled, required = true,
  canSelectTags = false, canSearchAllTags = false }) {
  const [tagRevision, setTagRevision] = useState(0);
  const path = canSelectTags && !canSearchAllTags ? cityPath(location) : '';
  const tags = useLocationList(path && path + '/tags' + (tagRevision ? '?revision=' + tagRevision : ''), 'tags');
  const available = (tags?.items ?? []).filter(tag => tagMatchesDistrict(tag, location.districtCode));
  const unavailable = tags?.items && location.tagIds.some(id => !available.some(tag => tag.id === id));

  return <fieldset className="job-location-options" disabled={disabled}>
    <legend>Lokasi kerja {index + 1}</legend>
    <LocationRegion region={location} disabled={disabled} required={required} onChange={(values, cityName) =>
      onChange({ ...values, ...(values.cityCode !== undefined ? { cityName } : {}), ...(!canSearchAllTags ? { tagIds: [] } : {}) })} />
    <label className="job-location-address">Alamat kerja (opsional)<input value={location.address} maxLength={300}
      onChange={event => onChange({ address: event.target.value })} /></label>
    {canSelectTags && (canSearchAllTags ? <JobTagSearch location={location} onChange={onChange} /> :
      <fieldset className="job-location-options tag-picker">
      <legend>Tag Lokasi Kerja (Opsional)</legend>
      {!path ? <p>Pilih provinsi dan kabupaten/kota untuk menampilkan pilihan tag.</p> :
        tags?.error ? <p role="alert">{tags.error}</p> : !tags ? <p role="status">Memuat tag lokasi…</p> : (
        <>
          {available.length ? <>
            <p>Pilih satu atau beberapa tag untuk lokasi ini.</p>
            <div className="job-location-tags">
              {available.map(tag => (
                <label key={tag.id} className="job-location-tag">
                  <input type="checkbox" checked={location.tagIds.includes(tag.id)}
                    onChange={event => onChange({ tagIds: event.target.checked ?
                      [...location.tagIds, tag.id] : location.tagIds.filter(id => id !== tag.id) })} />
                  <span>{tag.name}<small>{[tag.typeName, tag.districtName].filter(Boolean).join(' · ')}</small></span>
                </label>
              ))}
            </div>
            <p aria-live="polite">{location.tagIds.length} tag terpilih</p>
          </> : <p>Belum ada tag aktif yang mencakup wilayah ini. Periksa cakupan tag di Master Tag Lokasi.</p>}
          {unavailable && <button type="button" className="secondary" onClick={() => onChange({
            tagIds: location.tagIds.filter(id => available.some(tag => tag.id === id))
          })}>Hapus pilihan tag yang sudah nonaktif</button>}
        </>
      )}
      {path && tags && <div className="account-actions">
        <button type="button" className="secondary" onClick={() => setTagRevision(value => value + 1)}>Muat ulang tag</button>
      </div>}
    </fieldset>)}
    {onRemove && <button type="button" className="secondary" onClick={onRemove}>Hapus lokasi kerja {index + 1}</button>}
  </fieldset>;
}
