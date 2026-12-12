import React from 'react';

export default function EmployerTypeField({ value, onChange, disabled }) {
  return <label>Jenis pemberi kerja
    <select name="employerType" value={value} onChange={onChange} disabled={disabled} required>
      <option value="company">Perusahaan</option>
      <option value="individual">Perorangan</option>
    </select>
  </label>;
}
