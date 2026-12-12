import React, { useState } from 'react';
import { useLocationList } from '../../shared/LocationRegion.jsx';
import { educationLabels, genderLabels, SelectOptions } from '../recruitment/fields.jsx';

export const initialAdvancedFilters = { gender: '', education: '', experience: '', age: '', arrangement: '', skills: '' };

export default function AdvancedJobFilters({ filters, onApply }) {
  const active = Object.keys(initialAdvancedFilters).some(field => filters[field]);
  const [open, setOpen] = useState(active);
  const catalog = useLocationList(open ? '/api/jobs/skills' : '', 'skills');
  const [selected, setSelected] = useState(filters.skills ? filters.skills.split(',') : []);
  const [query, setQuery] = useState('');
  const [skill, setSkill] = useState('');
  const choices = catalog?.items?.filter(item => !selected.includes(String(item.id)) &&
    (item.name + ' ' + item.group).toLowerCase().includes(query.trim().toLowerCase())) ?? [];

  return <details className="advanced-job-filters" open={open} onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>Filter lanjutan{active ? ' · Aktif' : ''}</summary>
    <form className="application" onSubmit={event => {
      event.preventDefault();
      onApply({ ...Object.fromEntries(new FormData(event.currentTarget)), skills: selected.join(',') });
    }}>
      <div className="form-columns">
        <label>Jenis kelamin<select name="gender" defaultValue={filters.gender}>
          <SelectOptions labels={genderLabels} empty="Semua" />
        </select></label>
        <label>Pendidikan saya<select name="education" defaultValue={filters.education}>
          <SelectOptions labels={educationLabels} empty="Semua pendidikan" />
        </select></label>
        <label>Pengalaman saya (bulan)<input name="experience" type="number" min={0} max={960}
          defaultValue={filters.experience} placeholder="Contoh: 24" /></label>
        <label>Usia saya (tahun)<input name="age" type="number" min={15} max={100} defaultValue={filters.age} /></label>
        <label>Cara kerja<select name="arrangement" defaultValue={filters.arrangement}>
          <option value="">Semua cara kerja</option><option>Di kantor</option><option>Hibrida</option><option>Remote</option>
        </select></label>
      </div>
      <label>Cari skill<input type="search" value={query} onChange={event => { setQuery(event.target.value); setSkill(''); }} /></label>
      <div className="skill-picker">
        <select aria-label="Skill untuk pencarian" value={skill} onChange={event => setSkill(event.target.value)}>
          <option value="">Pilih skill</option>
          {choices.map(item => <option key={item.id} value={item.id}>{item.name} · {item.group}</option>)}
        </select>
        <button type="button" className="secondary" disabled={!skill || selected.length >= 30} onClick={() => {
          setSelected(previous => [...previous, skill]);
          setSkill('');
          setQuery('');
        }}>Tambah skill</button>
      </div>
      {selected.length > 0 && <div className="account-actions">
        {selected.map(id => <button type="button" className="secondary" key={id}
          onClick={() => setSelected(previous => previous.filter(value => value !== id))}>
          {catalog?.items?.find(item => String(item.id) === id)?.name ?? 'Skill'} ×
        </button>)}
      </div>}
      {catalog?.error && <p role="alert">{catalog.error}</p>}
      <div className="account-actions">
        <button className="primary">Terapkan filter</button>
        {active && <button className="secondary" type="button" onClick={() => onApply(initialAdvancedFilters)}>Reset filter lanjutan</button>}
      </div>
    </form>
  </details>;
}
