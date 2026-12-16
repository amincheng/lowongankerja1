import React from 'react';
import LocationRegion, { emptyRegion } from '../../shared/LocationRegion.jsx';
import { domicileCountries, domicileCountryName } from '../../../server/country-codes.js';

export function initialDomicile(saved, countryCode) {
  const [, country, provinceCode = '', cityCode = '', districtCode = ''] = (saved?.key ?? '').split(':');
  const code = saved?.countryCode ?? country ?? countryCode;
  return { ...emptyRegion, countryCode: domicileCountryName(code) ? code : 'ID', provinceCode, cityCode, districtCode,
    provinceName: saved?.provinceName ?? '', cityName: saved?.cityName ?? '' };
}

export function domicileValue(region) {
  const { countryCode, provinceCode, cityCode, districtCode, provinceName, cityName } = region;
  if (countryCode !== 'ID') return countryCode ? { countryCode, provinceName, cityName } : '';
  if (districtCode) return ['district', countryCode, provinceCode, cityCode, districtCode].join(':');
  if (cityCode) return ['city', countryCode, provinceCode, cityCode].join(':');
  return provinceCode ? ['province', countryCode, provinceCode].join(':') : 'country:ID';
}

export function domicileReady(region) {
  return region.countryCode === 'ID' ? Boolean(region.districtCode) : Boolean(region.countryCode && region.cityName.trim());
}

export default function PromotionDomicile({ region, onChange }) {
  const domestic = region.countryCode === 'ID';

  function update(change) {
    onChange(Object.hasOwn(change, 'countryCode')
      ? { ...change, provinceName: '', cityName: '' }
      : { ...region, ...change });
  }

  return <fieldset className="profile-fields">
    <legend>Domisili saat ini</legend>
    <LocationRegion region={region} onChange={update} countryOptions={domicileCountries}
      showRegions={domestic} districtRequired districtFieldRequired={false} required={false} />
    {domestic && <small>Pilih provinsi, kabupaten/kota, dan kecamatan sebelum menerbitkan iklan.</small>}
    {region.countryCode && !domestic && <>
      <div className="form-columns">
        <label>Provinsi / negara bagian (jika ada)
          <input value={region.provinceName} maxLength={100} autoComplete="address-level1"
            onChange={event => update({ provinceName: event.target.value })} placeholder="Contoh Selangor" />
        </label>
        <label>Kota
          <input value={region.cityName} maxLength={100} autoComplete="address-level2"
            onChange={event => update({ cityName: event.target.value })} placeholder="Contoh Shah Alam" />
        </label>
      </div>
      <small>Ketik nama kota tempat tinggal Anda. Isi provinsi atau negara bagian jika berlaku.</small>
    </>}
  </fieldset>;
}
