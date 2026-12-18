import React, { useState } from 'react';

const salaryOptions = [
  'Sesuai UMK/UMP',
  'Bisa dinegosiasikan',
  'Gaji dirahasiakan',
  'Gaji pokok dan insentif',
  'Komisi per penjualan',
  'Upah harian sesuai kesepakatan',
  'Honor per proyek'
];

export default function JobSalaryField({ initial = '' }) {
  const [salary, setSalary] = useState(initial);
  return <div className="form-columns">
    <label>Opsi gaji
      <select value="" onChange={event => setSalary(event.target.value)}>
        <option value="">Pilih opsi untuk mengisi gaji</option>
        {salaryOptions.map(option => <option key={option}>{option}</option>)}
      </select>
    </label>
    <label>Gaji (opsional)
      <input name="salary" value={salary} onChange={event => setSalary(event.target.value)}
        maxLength={80} placeholder="Contoh Rp5–8 juta per bulan" />
    </label>
  </div>;
}
