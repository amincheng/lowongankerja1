import React, { useState } from 'react';
import { educationLabels } from '../../shared/candidateEducation.js';
import { useSkillSearch } from '../../shared/useSkillSearch.js';
import SkillSuggestions from '../promotions/SkillPicker.jsx';

export const genderLabels = { male: 'Laki-laki', female: 'Perempuan' };
export { educationLabels };

export function SelectOptions({ labels, empty }) {
  return <>
    <option value="">{empty}</option>
    {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
  </>;
}

export function recruitmentFormValues(fields, skillIds) {
  const number = value => value === '' || value === undefined ? null : Number(value);
  return {
    systemApply: fields.systemApply === 'on', chatEnabled: fields.chatEnabled === 'on',
    whatsapp: fields.whatsapp?.trim() ?? '', applicationEmail: fields.applicationEmail?.trim() ?? '',
    gender: fields.gender || null, education: number(fields.education), minAge: number(fields.minAge),
    maxAge: number(fields.maxAge), experience: number(fields.experience), skillIds
  };
}

export function RecruitmentFields({ catalog, skillIds, onSkillsChange, initial, companyContact, suggestSkills = false }) {
  const [whatsapp, setWhatsapp] = useState(Boolean(initial?.whatsapp));
  const [email, setEmail] = useState(Boolean(initial?.applicationEmail));
  return <>
    <fieldset className="profile-fields">
      <legend>Cara Melamar dan Menghubungi</legend>
      <label className="recruitment-checkbox"><input type="checkbox" name="systemApply" defaultChecked={initial?.systemApply ?? true} /> Lamar lewat Lowongan1</label>
      <label className="recruitment-checkbox"><input type="checkbox" name="chatEnabled" defaultChecked={initial?.chatEnabled ?? false} /> Izinkan chat lewat Lowongan1</label>
      <label className="recruitment-checkbox"><input type="checkbox" checked={whatsapp} onChange={event => setWhatsapp(event.target.checked)} /> Izinkan WhatsApp</label>
      {whatsapp && <label>Nomor WhatsApp (contoh 6281234567890)
        <input key={companyContact?.id} name="whatsapp" type="tel" pattern="[1-9][0-9]{7,14}" maxLength={15}
          defaultValue={initial?.whatsapp ?? companyContact?.whatsapp} required />
      </label>}
      <label className="recruitment-checkbox"><input type="checkbox" checked={email} onChange={event => setEmail(event.target.checked)} /> Terima lamaran melalui email</label>
      {email && <label>Email tujuan
        <input key={companyContact?.id} name="applicationEmail" type="email" maxLength={254}
          defaultValue={initial?.applicationEmail ?? companyContact?.email} required />
      </label>}
    </fieldset>
    <fieldset className="profile-fields">
      <legend>Persyaratan Kandidat (Opsional)</legend>
      <div className="form-columns">
        <label>Jenis kelamin<select name="gender" defaultValue={initial?.gender ?? ''}><SelectOptions labels={genderLabels} empty="Semua" /></select></label>
        <label>Pendidikan minimum<select name="education" defaultValue={initial?.education ?? ''}><SelectOptions labels={educationLabels} empty="Semua" /></select></label>
        <label>Usia minimum<input name="minAge" type="number" min={15} max={100} defaultValue={initial?.minAge} /></label>
        <label>Usia maksimum<input name="maxAge" type="number" min={15} max={100} defaultValue={initial?.maxAge} /></label>
        <label>Pengalaman kerja minimum (bulan)<input name="experience" type="number" min={0} max={960} defaultValue={initial?.experience} /></label>
      </div>
      {suggestSkills ? <SkillSuggestions catalog={catalog} skillIds={skillIds} onSkillsChange={onSkillsChange}
        label="Keahlian (opsional)" showAllOnOpen limit={30} /> :
        <SkillPicker catalog={catalog} skillIds={skillIds} onSkillsChange={onSkillsChange}
          searchLabel="Cari skill wajib" selectLabel="Pilih skill wajib" />}
    </fieldset>
  </>;
}
export function SkillPicker({ catalog, skillIds, onSkillsChange, searchLabel, selectLabel, limit = 30 }) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState('');
  const { matches } = useSkillSearch(query);
  const choices = catalog.filter(skill => !skillIds.includes(skill.id) && matches(skill));

  return <>
    <label>{searchLabel}<input type="search" value={query} onChange={event => {
      setQuery(event.target.value);
      setSelected('');
    }} /></label>
    <div className="skill-picker">
      <select aria-label={selectLabel} value={selected} onChange={event => setSelected(event.target.value)}>
        <option value="">Pilih dari master skill</option>
        {choices.map(skill => <option key={skill.id} value={skill.id}>{skill.name} · {skill.group}</option>)}
      </select>
      <button className="secondary" type="button" disabled={!selected || skillIds.length >= limit} onClick={() => {
        onSkillsChange([...skillIds, Number(selected)]);
        setSelected('');
        setQuery('');
      }}>Tambah</button>
    </div>
    {skillIds.length > 0 && <div className="account-actions">
      {catalog.filter(skill => skillIds.includes(skill.id)).map(skill => (
        <button className="secondary" key={skill.id} type="button" aria-label={'Hapus skill ' + skill.name}
          onClick={() => onSkillsChange(skillIds.filter(id => id !== skill.id))}>{skill.name} ×</button>
      ))}
    </div>}
  </>;
}
