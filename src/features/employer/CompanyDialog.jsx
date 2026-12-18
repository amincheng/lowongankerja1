import React, { useEffect, useRef, useState } from 'react';
import { Building2, X } from 'lucide-react';
import { requestJson } from '../../shared/http.js';
import CompanyTeam from './CompanyTeam.jsx';
import CompanyLocations from './CompanyLocations.jsx';
import { canUseCompany, membershipLabels } from '../../shared/permissions.jsx';
import EmployerTypeField from './EmployerTypeField.jsx';
import CompanyLogoUpload from './CompanyLogoUpload.jsx';
import LocationRegion, { emptyRegion, ForeignRegionFields } from '../../shared/LocationRegion.jsx';
import { domicileCountries } from '../../../server/country-codes.js';

const emptyCompany = { name: '', industry: '', location: '', address: '', email: '', whatsapp: '', website: '', description: '', openingTemplate: '', employerType: 'company' };
export default function CompanyDialog({ companyId, onClose, onSaved, admin = false }) {
  const endpoint = admin ? '/api/auth/admin/people/companies' : '/api/auth/employer/companies';
  const dialog = useRef(null);
  const [company, setCompany] = useState(companyId ? null : emptyCompany);
  const [members, setMembers] = useState([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    dialog.current.showModal();
    if (!companyId) return;
    const controller = new AbortController();
    requestJson(endpoint + '/' + companyId, { signal: controller.signal })
      .then(data => {
        setCompany(data.company);
        setMembers(data.members);
      })
      .catch(error => {
        if (!controller.signal.aborted) setError(error.message);
      });
    return () => controller.abort();
  }, [companyId, endpoint]);

  function change(event) {
    const { name, value } = event.target;
    setSaved(false);
    setCompany(previous => ({ ...previous, [name]: value }));
  }

  function changeRegion(change) {
    setSaved(false);
    setCompany(previous => ({
      ...previous,
      profileRegion: Object.hasOwn(change, 'countryCode') ? change : { ...(previous.profileRegion ?? emptyRegion), ...change }
    }));
  }

  async function save(event) {
    event.preventDefault();
    setPending(true);
    setError('');
    setSaved(false);
    const creating = !company.id;
    try {
      const data = await requestJson(creating ? endpoint : endpoint + '/' + company.id, {
        method: creating ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...company, profileRegion })
      });
      setCompany(data.company);
      if (creating) setMembers(data.members);
      setSaved(true);
      onSaved();
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }

  async function appointOwner(member) {
    if (!window.confirm('Tetapkan ' + member.email + ' sebagai kepala tim perusahaan ini?')) return;
    setPending(true);
    setError('');
    try {
      const data = await requestJson(endpoint + '/' + company.id + '/owners/' + member.id, { method: 'PUT' });
      setMembers(previous => previous.map(item => item.id === member.id ? { ...item, role: data.member.role } : item));
      onSaved();
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }

  const readOnly = !admin && company?.id && !canUseCompany(company, 'edit_company');
  const profileRegion = company?.profileRegion ?? emptyRegion;
  const domestic = profileRegion.countryCode === 'ID';

  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="company-title">
      <div className="dialog-heading">
        <span className="company-logo"><Building2 size={24} /></span>
        <button className="save-icon" type="button" onClick={() => dialog.current.close()} aria-label="Tutup profil perusahaan"><X size={20} /></button>
      </div>
      <h2 id="company-title">{companyId || company?.id ? 'Profil Pemberi Kerja' : 'Tambah Profil Pemberi Kerja'}</h2>
      {company ? (
        <>
          <form className="application account-form" onSubmit={save}>
            <EmployerTypeField value={company.employerType} onChange={change} disabled={Boolean(readOnly) || pending} />
            <label>{company.employerType === 'individual' ? 'Nama pemberi kerja' : 'Nama perusahaan'}
              <input name="name" value={company.name} onChange={change} maxLength={120} required readOnly={readOnly} disabled={pending} />
            </label>
            <label>Bidang usaha<input name="industry" value={company.industry} onChange={change} maxLength={120} readOnly={readOnly} disabled={pending} /></label>
            <fieldset className="profile-fields" disabled={Boolean(readOnly) || pending}>
              <legend>Domisili Pemberi Kerja</legend>
              <LocationRegion region={profileRegion} onChange={changeRegion} countryOptions={domicileCountries}
                showRegions={domestic} districtRequired />
              {profileRegion.countryCode && !domestic &&
                <ForeignRegionFields region={profileRegion} onChange={changeRegion} required />}
              {!company.profileRegion && company.location && <small>Lokasi tersimpan sebelumnya {company.location}</small>}
            </fieldset>
            <label>Alamat {company.employerType === 'individual' ? 'pemberi kerja' : 'perusahaan'}
              <textarea name="address" rows={2} maxLength={500} value={company.address ?? ''} onChange={change}
                autoComplete="street-address" readOnly={readOnly} disabled={pending} />
            </label>
            <label>Email {company.employerType === 'individual' ? 'pemberi kerja' : 'perusahaan'}
              <input name="email" type="email" maxLength={254} value={company.email ?? ''} onChange={change}
                placeholder="Contoh info@perusahaan.co.id" readOnly={readOnly} disabled={pending} />
            </label>
            <label>Nomor WhatsApp {company.employerType === 'individual' ? 'pemberi kerja' : 'perusahaan'} (opsional)
              <input name="whatsapp" type="tel" maxLength={35} value={company.whatsapp ?? ''} onChange={change}
                placeholder="Contoh 081234567890 atau +6281234567890" readOnly={readOnly} disabled={pending} />
            </label>
            <small>Email dan nomor WhatsApp ini akan mengisi kontak lamaran saat opsi terkait diaktifkan pada iklan baru.</small>
            <label>Situs web<input type="url" name="website" value={company.website} onChange={change} placeholder="https://…" maxLength={500} readOnly={readOnly} disabled={pending} /></label>
            <label>Tentang pemberi kerja<textarea name="description" value={company.description} onChange={change} rows={4} maxLength={admin ? 3000 : 2000} readOnly={readOnly} disabled={pending} /></label>
            <label>Template paragraf pembuka lowongan (opsional)
              <textarea name="openingTemplate" value={company.openingTemplate ?? ''} onChange={change} rows={4}
                maxLength={1000} readOnly={readOnly} disabled={pending} aria-describedby="opening-template-help"
                placeholder="{nama_perusahaan} sedang mencari {judul_posisi} untuk bergabung dengan tim kami di {lokasi_kerja}." />
            </label>
            <p id="opening-template-help">
              Gunakan <code>{'{nama_perusahaan}'}</code>, <code>{'{judul_posisi}'}</code>, atau <code>{'{lokasi_kerja}'}</code> agar teks terisi otomatis pada iklan baru.
            </p>
            {saved && <p className="success" role="status">Profil pemberi kerja sudah disimpan.</p>}
            {error && <p className="error" role="alert">{error}</p>}
            {!readOnly && <button className="primary" disabled={pending}>{pending ? 'Menyimpan…' : 'Simpan profil'}</button>}
          </form>
          {!company.id && <p>Simpan profil untuk mulai mengunggah logo.</p>}
          {company.id && !readOnly && !admin && (
            <CompanyLogoUpload endpoint={endpoint + '/' + company.id + '/logo'} logoUrl={company.logoUrl} disabled={pending}
              onSaved={logoUrl => { setCompany(previous => ({ ...previous, logoUrl })); onSaved(); }} />
          )}
          {(readOnly || admin) && company.logoUrl && <img src={company.logoUrl} alt="Logo pemberi kerja" className="company-logo-preview" />}
          {company.id && <CompanyLocations endpoint={endpoint + '/' + company.id + '/locations'} readOnly={readOnly} onUpdated={onSaved} />}
          {admin && members.length > 0 && <section className="company-team">
            <h3>Tim Pemberi Kerja</h3>
            <ul>{members.map(member => <li key={member.id}>
              <strong>{member.email}</strong><span>{member.role === 'owner' ? 'Kepala tim' : 'Anggota tim'} · {membershipLabels[member.status]}</span>
              {member.role === 'member' && member.status === 'active' && member.active &&
                <button className="secondary" type="button" disabled={pending} onClick={() => appointOwner(member)}>Jadikan kepala tim</button>}
            </li>)}</ul>
          </section>}
          {company.role === 'owner' && <CompanyTeam companyId={company.id} members={members} onMembersChange={setMembers} />}
        </>
      ) : error ? <p role="alert">{error}</p> : <p role="status">Memuat profil perusahaan…</p>}
    </dialog>
  );
}
