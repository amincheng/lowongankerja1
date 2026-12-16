import React, { useEffect, useState } from 'react';
import { requestJson } from './http.js';

const countriesPath = '/api/locations/countries';

export const emptyRegion = { countryCode: 'ID', provinceCode: '', cityCode: '', districtCode: '' };

export function ForeignRegionFields({ region, onChange, disabled, required = false }) {
  return <div className="form-columns">
    <label>Provinsi / negara bagian (jika ada)
      <input value={region.provinceName ?? ''} maxLength={100} autoComplete="address-level1" disabled={disabled}
        onChange={event => onChange({ provinceName: event.target.value })} placeholder="Contoh Selangor" />
    </label>
    <label>Kota
      <input value={region.cityName ?? ''} maxLength={100} autoComplete="address-level2" disabled={disabled} required={required}
        onChange={event => onChange({ cityName: event.target.value })} placeholder="Contoh Shah Alam" />
    </label>
  </div>;
}

export function tagMatchesDistrict(tag, districtCode) {
  const codes = tag.districtCodes ?? (tag.districtCode ? [tag.districtCode] : []);
  return !districtCode || !codes.length || codes.includes(districtCode);
}

export function cityPath({ countryCode, provinceCode, cityCode }) {
  if (!countryCode || !provinceCode || !cityCode) return '';
  return countriesPath + '/' + countryCode + '/provinces/' + provinceCode + '/cities/' + cityCode;
}

export function useLocationList(url, key) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    requestJson(url, { signal: controller.signal })
      .then(data => {
        if (!controller.signal.aborted) setResult({ url, items: key ? data[key] : data });
      })
      .catch(error => {
        if (!controller.signal.aborted) setResult({ url, error: error.message });
      });
    return () => controller.abort();
  }, [url, key]);
  return result?.url === url ? result : null;
}

export default function LocationRegion({ region, onChange, disabled, showDistrict = true, required = true, cityOptional = false,
  districtRequired = false, districtFieldRequired = districtRequired, countryOptions, showRegions = true }) {
  const { countryCode, provinceCode, cityCode, districtCode } = region;
  const provincePath = showRegions && countryCode && countriesPath + '/' + countryCode + '/provinces';
  const cityListPath = provincePath && provinceCode && provincePath + '/' + provinceCode + '/cities';
  const districtsPath = showRegions && showDistrict && cityPath(region);
  const countries = useLocationList(countryOptions ? '' : countriesPath, 'countries');
  const provinces = useLocationList(provincePath, 'provinces');
  const cities = useLocationList(cityListPath, 'cities');
  const districts = useLocationList(districtsPath && districtsPath + '/districts', 'districts');

  function select(label, value, data, setter, { fieldRequired = required, empty } = {}) {
    return <label>{label}
      <select aria-label={label} value={value || ''} disabled={disabled || !data?.items?.length}
        required={fieldRequired} onChange={event => setter(event.target.value)}>
        <option value="">{empty ?? 'Pilih ' + label.toLowerCase()}</option>
        {data?.items?.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
      </select>
    </label>;
  }

  const error = [countries, provinces, cities, districts].find(data => data?.error)?.error;
  return <>
    {select('Negara', countryCode, countryOptions ? { items: countryOptions } : countries,
      code => onChange({ countryCode: code, provinceCode: '', cityCode: '', districtCode: '' }))}
    {showRegions && <div className="form-columns">
      {select('Provinsi', provinceCode, provinces, code => onChange({ provinceCode: code, cityCode: '', districtCode: '' }))}
      {select('Kabupaten/Kota', cityCode, cities, code => onChange({ cityCode: code, districtCode: '' },
        cities?.items?.find(city => city.code === code)?.name), {
        fieldRequired: required && !cityOptional, empty: cityOptional ? 'Seluruh provinsi' : undefined
      })}
    </div>}
    {showRegions && showDistrict && select(districtRequired ? 'Kecamatan' : 'Kecamatan (opsional)', districtCode, districts, code => onChange({ districtCode: code }), {
      fieldRequired: districtFieldRequired,
      empty: districtRequired ? 'Pilih kecamatan' : cityOptional ? 'Seluruh kabupaten/kota' : 'Tanpa kecamatan'
    })}
    {error && <p className="error" role="alert">{error}</p>}
  </>;
}
