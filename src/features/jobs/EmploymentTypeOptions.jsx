import React from 'react';
import { useLocationList } from '../../shared/LocationRegion.jsx';

export default function EmploymentTypeOptions({ empty, selected }) {
  const result = useLocationList('/api/employment-types', 'items');
  const types = result?.items ?? [];
  return <>
    <option value="">{result?.error ? 'Tipe kerja belum dapat dimuat' : !result ? 'Memuat tipe kerja…' : empty}</option>
    {selected && !types.some(type => type.name === selected) && <option>{selected}</option>}
    {types.map(type => <option key={type.name}>{type.name}</option>)}
  </>;
}
