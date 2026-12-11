import React from 'react';
import LocationRegion, { cityPath, emptyRegion, useLocationList } from '../../shared/LocationRegion.jsx';

export const emptyWorkLocation = { ...emptyRegion, address: '', tagIds: [] };

export function prefillJobLocations(companyLocations) {
  const grouped = new Map();
  for (const location of companyLocations) {
    if (!location.active) continue;
    const { countryCode, provinceCode, cityCode, districtCode, masterTagId, masterTagActive, address } = location;
    const identity = [countryCode, provinceCode, cityCode, districtCode || ''].join(':');
    if (!grouped.has(identity)) {
      grouped.set(identity, { countryCode, provinceCode, cityCode, districtCode: districtCode || '', address: '', tagIds: [] });
    }
    const group = grouped.get(identity);
    if (!masterTagId && !group.address) group.address = address;
    if (masterTagId && masterTagActive && !group.tagIds.includes(masterTagId)) group.tagIds.push(masterTagId);
  }
  return [...grouped.values()];
}

export default function JobLocationField({ index, location, onChange, onRemove, disabled }) {
  const path = cityPath(location);
  const tags = useLocationList(path && path + '/tags', 'tags');
  const available = (tags?.items ?? []).filter(tag => !location.districtCode ||
    !tag.districtCode || tag.districtCode === location.districtCode);
  const unavailable = tags?.items && location.tagIds.some(id => !available.some(tag => tag.id === id));

  return <fieldset className="job-location-options" disabled={disabled}>
    <legend>Lokasi kerja {index + 1}</legend>
    <LocationRegion region={location} disabled={disabled} onChange={values => onChange({ ...values, tagIds: [] })} />
    <label>Alamat kerja (opsional)<input value={location.address} maxLength={300}
      onChange={event => onChange({ address: event.target.value })} /></label>
    {path && <fieldset className="job-location-options tag-picker">
      <legend>Tag lokasi kerja (opsional)</legend>
      {tags?.error ? <p role="alert">{tags.error}</p> : !tags ? <p role="status">Memuat tag lokasi…</p> : (
        <>
          {available.length ? <div className="job-location-tags">
            {available.map(tag => (
              <label key={tag.id} className="job-location-tag">
                <input type="checkbox" checked={location.tagIds.includes(tag.id)}
                  onChange={event => onChange({ tagIds: event.target.checked ?
                    [...location.tagIds, tag.id] : location.tagIds.filter(id => id !== tag.id) })} />
                <span>{tag.name}<small>{[tag.typeName, tag.districtName].filter(Boolean).join(' · ')}</small></span>
              </label>
            ))}
          </div> : <p>Belum ada tag master aktif untuk wilayah ini.</p>}
          {unavailable && <button type="button" className="secondary" onClick={() => onChange({
            tagIds: location.tagIds.filter(id => available.some(tag => tag.id === id))
          })}>Hapus pilihan tag yang sudah nonaktif</button>}
        </>
      )}
    </fieldset>}
    {onRemove && <button type="button" className="secondary" onClick={onRemove}>Hapus lokasi kerja {index + 1}</button>}
  </fieldset>;
}
