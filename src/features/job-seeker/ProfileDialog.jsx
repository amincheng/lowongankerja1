import React, { useEffect, useRef, useState } from 'react';
import { Plus, Trash2, UserRound, X } from 'lucide-react';
import { genderLabels, SelectOptions } from '../recruitment/fields.jsx';
import WorkHistory from './WorkHistory.jsx';
import CandidateCvUpload from '../storage/CandidateCvUpload.jsx';
import CandidatePhotoUpload from '../storage/CandidatePhotoUpload.jsx';
import LocationRegion, { emptyRegion } from '../../shared/LocationRegion.jsx';
import { educationOptions } from '../../shared/candidateEducation.js';
import { requestJson } from '../../shared/http.js';
import { useSkillSearch } from '../../shared/useSkillSearch.js';

const levels = [
  ['beginner', 'Pemula'], ['intermediate', 'Menengah'], ['advanced', 'Mahir'], ['expert', 'Ahli']
];
const maritalLabels = {
  single: 'Belum menikah', married: 'Menikah', divorced: 'Cerai hidup', widowed: 'Cerai mati'
};
const residenceLabels = {
  owned: 'Milik sendiri', rented: 'Sewa / Kontrak / Kost', hosted: 'Numpang / Menumpang',
  employer_provided: 'Rumah dinas / Fasilitas kerja'
};

async function readJson(response) {
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || 'Profil belum bisa diakses.');
  return data;
}

export default function ProfileDialog({ onClose, adminUser, onSaved }) {
  const endpoint = adminUser ? '/api/auth/admin/people/seekers/' + adminUser.id + '/profile' : '/api/auth/profile';
  const catalogEndpoint = adminUser ? '/api/auth/admin/people/skills' : endpoint + '/catalog';
  const dialog = useRef(null);
  const [profile, setProfile] = useState(null);
  const [catalog, setCatalog] = useState([]);
  const [selected, setSelected] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestion, setSuggestion] = useState(null);

  useEffect(() => {
    dialog.current.showModal();
    const controller = new AbortController();
    const { signal } = controller;
    Promise.all([
      fetch(endpoint, { signal }).then(readJson),
      fetch(catalogEndpoint, { signal }).then(readJson)
    ]).then(([data, skills]) => {
      setCatalog(skills);
      setProfile({
        ...data,
        region: { ...emptyRegion, ...data.region },
        educationLevel: data.educationLevel ?? (data.education ? Math.min(data.education + 1, 6) : null),
        skills: data.skills.map(skill => ({
          ...skill, years: Math.floor(skill.experienceMonths / 12), months: skill.experienceMonths % 12
        }))
      });
    }).catch(error => {
      if (!signal.aborted) setError(error instanceof TypeError ? 'Koneksi gagal. Buka kembali profil untuk mencoba lagi.' : error.message);
    });
    return () => controller.abort();
  }, [endpoint, catalogEndpoint]);

  const skillById = new Map(catalog.map(skill => [skill.id, skill]));
  const added = new Set(profile?.skills.map(skill => skill.skillId));
  const { matches, loading: searchingSkills } = useSkillSearch(search);
  const choices = catalog.filter(skill => !added.has(skill.id) && matches(skill));
  const grouped = new Map();
  for (const skill of choices) {
    if (!grouped.has(skill.group)) grouped.set(skill.group, []);
    grouped.get(skill.group).push(skill);
  }

  function changeField(event) {
    const { name, value, checked, type } = event.target;
    setStatus('');
    setProfile(previous => ({ ...previous, [name]: type === 'checkbox' ? checked : value }));
  }

  function changeSkill(skillId, values) {
    setStatus('');
    setProfile(previous => ({
      ...previous,
      skills: previous.skills.map(skill => skill.skillId === skillId ? { ...skill, ...values } : skill)
    }));
  }

  function addSkill() {
    const skillId = Number(selected);
    if (!choices.some(skill => skill.id === skillId) || profile.skills.length >= 100) return;
    setProfile(previous => ({
      ...previous,
      skills: [...previous.skills, { skillId, level: 'beginner', years: 0, months: 0 }]
    }));
    setSelected('');
    setSearch('');
    setStatus('');
  }

  function removeSkill(skillId) {
    setProfile(previous => ({ ...previous, skills: previous.skills.filter(skill => skill.skillId !== skillId) }));
    setStatus('');
  }

  async function suggestSkill() {
    setSuggesting(true);
    setSuggestion(null);
    try {
      const { message } = await requestJson(endpoint + '/skill-suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: search })
      });
      setSuggestion({ message });
    } catch (error) {
      setSuggestion({ error: error.message });
    } finally {
      setSuggesting(false);
    }
  }

  async function save(event) {
    event.preventDefault();
    const { countryCode, provinceCode, cityCode, districtCode } = profile.region;
    if (!countryCode || !provinceCode || !cityCode || !districtCode) {
      setError('Pilih negara, provinsi, kabupaten/kota, dan kecamatan untuk domisili.');
      return;
    }
    setSaving(true);
    setError('');
    setStatus('');
    const skills = profile.skills.map(({ skillId, level, years, months }) => ({
      skillId, level, experienceMonths: Number(years) * 12 + Number(months)
    }));

    try {
      const response = await fetch(endpoint, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...profile, skills, birthday: profile.birthday || null, gender: profile.gender || null,
          maritalStatus: profile.maritalStatus || null, residenceStatus: profile.residenceStatus || null,
          heightCm: profile.heightCm ? Number(profile.heightCm) : null, weightKg: profile.weightKg ? Number(profile.weightKg) : null,
          educationLevel: Number(profile.educationLevel) || null, experienceMonths: profile.experienceMonths == null ||
            profile.experienceMonths === '' ? null : Number(profile.experienceMonths) })
      });
      setStatus((await readJson(response)).message);
      setProfile(previous => ({ ...previous, hasProfile: true }));
      onSaved?.();
    } catch (error) {
      setError(error instanceof TypeError ? 'Koneksi gagal. Coba simpan lagi.' : error.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog ref={dialog} className="profile-dialog" aria-labelledby="profile-title" onClose={onClose}>
      <div className="dialog-heading">
        <span className="company-logo"><UserRound size={24} /></span>
        <button className="save-icon" type="button" onClick={() => dialog.current.close()} aria-label="Tutup profil"><X size={20} /></button>
      </div>
      <h2 id="profile-title">Data Diri &amp; Skill</h2>
      {adminUser && <p>{adminUser.email}</p>}
      {!profile && (error ? <p role="alert">{error}</p> : <p role="status">Memuat profil…</p>)}
      {profile && (
        <form className="application account-form" onSubmit={save}>
          <fieldset className="profile-fields" disabled={saving}>
            <legend>Data Diri</legend>
            <label>Nama lengkap<input name="fullName" autoComplete="name" maxLength={120} value={profile.fullName} onChange={changeField} required /></label>
            <div className="form-columns">
              <label>Nomor HP<input name="phone" type="tel" autoComplete="tel" maxLength={40} value={profile.phone} onChange={changeField} /></label>
              <label>Nomor WhatsApp<input name="whatsapp" type="tel" maxLength={35} value={profile.whatsapp ?? ''}
                placeholder="Contoh 081234567890" onChange={changeField} /></label>
            </div>
            <fieldset className="profile-fields">
              <legend>Domisili</legend>
              {profile.location && !profile.region.districtCode && <p>Domisili tersimpan sebelumnya {profile.location}</p>}
              <LocationRegion region={profile.region} disabled={saving} districtRequired onChange={region => {
                setStatus('');
                setProfile(previous => ({ ...previous, region: { ...previous.region, ...region } }));
              }} />
              <label>Status tempat tinggal<select name="residenceStatus" value={profile.residenceStatus ?? ''} onChange={changeField}>
                <SelectOptions labels={residenceLabels} empty="Pilih (opsional)" />
              </select></label>
            </fieldset>
            <label>Judul profesional<input name="headline" maxLength={140} value={profile.headline} onChange={changeField} /></label>
            <label>Ringkasan profil<textarea name="summary" rows={3} maxLength={1500} value={profile.summary} onChange={changeField} /></label>
            <div className="form-columns">
              <label>Jenis kelamin<select name="gender" value={profile.gender ?? ''} onChange={changeField}>
                <SelectOptions labels={genderLabels} empty="Pilih (opsional)" />
              </select></label>
              <label>Tanggal lahir<input name="birthday" type="date" min="1900-01-01"
                value={profile.birthday ?? ''} onChange={changeField} /></label>
              <label>Status pernikahan<select name="maritalStatus" value={profile.maritalStatus ?? ''} onChange={changeField}>
                <SelectOptions labels={maritalLabels} empty="Pilih (opsional)" />
              </select></label>
              <label>Agama (opsional)<input name="religion" maxLength={80} value={profile.religion ?? ''} onChange={changeField} /></label>
              <label>Tinggi badan (cm, opsional)<input name="heightCm" type="number" min="0.1" max="300" step="0.1"
                value={profile.heightCm ?? ''} onChange={changeField} /></label>
              <label>Berat badan (kg, opsional)<input name="weightKg" type="number" min="0.1" max="700" step="0.1"
                value={profile.weightKg ?? ''} onChange={changeField} /></label>
              <label>Pendidikan terakhir<select name="educationLevel" value={profile.educationLevel ?? ''} onChange={changeField}>
                <option value="">Pilih (opsional)</option>
                {educationOptions.map(([code, label]) => <option value={code} key={code}>{label}</option>)}
              </select></label>
              <label>Total pengalaman kerja (bulan)<input name="experienceMonths" type="number" min={0} max={960}
                value={profile.experienceMonths ?? ''} onChange={changeField} /></label>
            </div>
            <label>Latar belakang pendidikan (opsional)
              <textarea name="educationBackground" rows={3} maxLength={1000} value={profile.educationBackground ?? ''}
                placeholder="Contoh: SMK Negeri 2 Bandung, Akuntansi, lulus 2023" onChange={changeField} />
            </label>
            <label className="recruitment-checkbox"><input name="discoverable" type="checkbox"
              checked={profile.discoverable ?? false} disabled={Boolean(adminUser)} onChange={changeField} /> Tampilkan profil profesional kepada perekrut yang berwenang</label>
            {!adminUser && <p>Jika dipilih, perekrut dapat menemukan nama, domisili, ringkasan, dan skill Anda, lalu mengirim chat.</p>}
            <label className="recruitment-checkbox"><input name="shareWorkHistory" type="checkbox"
              checked={profile.shareWorkHistory ?? false} disabled={Boolean(adminUser)} onChange={changeField} />
              Bagikan riwayat kerja, pendidikan, dan total pengalaman kepada perekrut</label>
          </fieldset>
          <fieldset className="profile-fields" disabled={saving}>
            <legend>Skill dan Pengalaman</legend>
            <label>Cari skill
              <input type="search" value={search} maxLength={120} placeholder="Contoh Excel, accounting, atau React"
                onChange={event => { setSearch(event.target.value); setSelected(''); setSuggestion(null); }} />
            </label>
            <div className="skill-picker">
              <select aria-label="Pilih skill" value={selected} onChange={event => setSelected(event.target.value)}>
                <option value="">{choices.length ? 'Pilih dari katalog skill' : searchingSkills ? 'Mencari skill…' : 'Tidak ada skill yang cocok'}</option>
                {[...grouped].map(([group, skills]) => (
                  <optgroup key={group} label={group}>
                    {skills.map(skill => <option key={skill.id} value={skill.id}>{skill.name}</option>)}
                  </optgroup>
                ))}
              </select>
              <button className="secondary" type="button" disabled={!selected || profile.skills.length >= 100} onClick={addSkill}><Plus size={16} /> Tambah skill</button>
            </div>
            {!adminUser && search.trim().length >= 2 && <button className="secondary" type="button"
              disabled={suggesting} onClick={suggestSkill}>Usulkan skill baru</button>}
            {suggestion && <p role={suggestion.error ? 'alert' : 'status'}>{suggestion.error || suggestion.message}</p>}
            {profile.skills.length === 0 && <p>Belum ada skill yang ditambahkan.</p>}
            {profile.skills.length >= 100 && <p>Batas 100 skill tercapai.</p>}
            {profile.skills.map(skill => {
              const name = skillById.get(skill.skillId)?.name ?? 'Skill';
              return (
                <fieldset className="skill-row" key={skill.skillId}>
                  <legend>{name}</legend>
                  <label>Level
                    <select aria-label={'Level ' + name} value={skill.level} onChange={event => changeSkill(skill.skillId, { level: event.target.value })}>
                      {levels.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </label>
                  <label>Tahun<input aria-label={'Tahun ' + name} type="number" min="0" max="80" step="1" value={skill.years} onChange={event => changeSkill(skill.skillId, { years: event.target.value })} /></label>
                  <label>Bulan<input aria-label={'Bulan ' + name} type="number" min="0" max="11" step="1" value={skill.months} onChange={event => changeSkill(skill.skillId, { months: event.target.value })} /></label>
                  <button className="save-icon" type="button" aria-label={'Hapus ' + name} onClick={() => removeSkill(skill.skillId)}><Trash2 size={16} /></button>
                </fieldset>
              );
            })}
          </fieldset>
          {error && <p className="error" role="alert">{error}</p>}
          {status && <p className="success" role="status">{status}</p>}
          <button className="primary" type="submit" disabled={saving}>{saving ? 'Menyimpan…' : 'Simpan profil'}</button>
        </form>
      )}
      {profile && (profile.hasProfile ? <WorkHistory path={endpoint + '/work-history'} /> : <p>Simpan data diri untuk mulai menambahkan riwayat kerja.</p>)}
      {profile && !adminUser && (profile.hasProfile ? <>
        <CandidatePhotoUpload />
        <CandidateCvUpload />
      </> : <p>Simpan data diri untuk mulai mengunggah foto dan CV.</p>)}
    </dialog>
  );
}
