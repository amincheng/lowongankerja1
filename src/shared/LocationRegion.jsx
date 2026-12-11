import React, { useEffect, useState } from 'react';
import { requestJson } from './http.js';

const countriesPath = '/api/locations/countries';

export const emptyRegion = { countryCode: 'ID', provinceCode: '', cityCode: '', districtCode: '' };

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
      .then(data => setResult({ url, items: data[key] }))
      .catch(error => {
        if (!controller.signal.aborted) setResult({ url, error: error.message });
      });
    return () => controller.abort();
  }, [url, key]);
  return result?.url === url ? result : null;
}

export default function LocationRegion({ region, onChange, disabled }) {
  const { countryCode, provinceCode, cityCode, districtCode } = region;
  const provincePath = countryCode && countriesPath + '/' + countryCode + '/provinces';
  const cityListPath = provinceCode && provincePath + '/' + provinceCode + '/cities';
  const districtsPath = cityPath(region);
  const countries = useLocationList(countriesPath, 'countries');
  const provinces = useLocationList(provincePath, 'provinces');
  const cities = useLocationList(cityListPath, 'cities');
  const districts = useLocationList(districtsPath && districtsPath + '/districts', 'districts');

  function select(label, value, data, setter, required = true) {
    return <label>{label}
      <select aria-label={label} value={value || ''} disabled={disabled || !data?.items?.length}
        required={required} onChange={event => setter(event.target.value)}>
        <option value="">{required ? 'Pilih ' + label.toLowerCase() : 'Tanpa kecamatan'}</option>
        {data?.items?.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
      </select>
    </label>;
  }

  const error = [countries, provinces, cities, districts].find(data => data?.error)?.error;
  return <>
    {select('Negara', countryCode, countries, code => onChange({ countryCode: code, provinceCode: '', cityCode: '', districtCode: '' }))}
    <div className="form-columns">
      {select('Provinsi', provinceCode, provinces, code => onChange({ provinceCode: code, cityCode: '', districtCode: '' }))}
      {select('Kabupaten/Kota', cityCode, cities, code => onChange({ cityCode: code, districtCode: '' }))}
    </div>
    {select('Kecamatan (opsional)', districtCode, districts, code => onChange({ districtCode: code }), false)}
    {error && <p className="error" role="alert">{error}</p>}
  </>;
}
