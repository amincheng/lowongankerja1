import React, { useState } from 'react';
import CompanyDialog from '../employer/CompanyDialog.jsx';
import ProfileDialog from '../job-seeker/ProfileDialog.jsx';
import { wibDate } from '../../shared/wibDate.js';
import { useLocationList } from '../../shared/LocationRegion.jsx';
import { membershipLabels } from '../../shared/permissions.jsx';

const root = '/api/auth/admin/people/';
const accountStatus = user => user.active ? 'Aktif' : user.activationPending ? 'Menunggu aktivasi' : 'Nonaktif';

function EmployerDetails({ user, onBack, onUpdated }) {
  const [companyId, setCompanyId] = useState(null);
  const [revision, setRevision] = useState(0);
  const data = useLocationList(root + 'employers/' + user.id + '?revision=' + revision, null);
  return <section className="dashboard-panel">
    <button className="dashboard-back" type="button" onClick={onBack}>← Daftar Pemberi Kerja</button>
    <h2>{user.email}</h2>
    <p>{accountStatus(data?.items?.account ?? user)}</p>
    <p>Daftar {wibDate(user.registeredAt)} · Aktivasi {wibDate(user.activatedAt)}</p>
    <h3>Profil Perusahaan atau Perorangan</h3>
    {data?.items && (data.items.companies.length ? <ul className="company-list">{data.items.companies.map(company => <li key={company.id}>
      <div><strong>{company.name || 'Profil belum bernama'}</strong><p>
        {[company.employerType === 'individual' ? 'Perorangan' : 'Perusahaan', company.industry,
          company.role === 'owner' ? 'Kepala tim' : 'Anggota tim', membershipLabels[company.status]].filter(Boolean).join(' · ')}
      </p></div>
      <button className="secondary" type="button" onClick={() => setCompanyId(company.id)}>Lihat dan edit profil</button>
    </li>)}</ul> : <p>Akun ini belum terhubung ke profil perusahaan atau perorangan.</p>)}
    {!data && <p role="status">Memuat pemberi kerja…</p>}
    {data?.error && <p role="alert">{data.error}</p>}
    {companyId && <CompanyDialog admin companyId={companyId} onClose={() => setCompanyId(null)} onSaved={() => {
      setRevision(value => value + 1);
      onUpdated();
    }} />}
  </section>;
}

export default function PeopleDirectory({ role }) {
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [before, setBefore] = useState('');
  const [selected, setSelected] = useState(null);
  const [revision, setRevision] = useState(0);
  const employer = role === 'employers';
  const heading = employer ? 'Daftar Pemberi Kerja' : 'Daftar Pencari Kerja';
  const list = useLocationList(root + role + '?' + new URLSearchParams({ q, before, revision }), null);
  const refresh = () => setRevision(value => value + 1);

  if (employer && selected) return <EmployerDetails user={selected} onBack={() => setSelected(null)} onUpdated={refresh} />;

  return <section className="dashboard-panel">
    <h2>{heading}</h2>
    <form className="application" onSubmit={event => {
      event.preventDefault();
      setQ(search);
      setBefore('');
      refresh();
    }}>
      <label>{employer ? 'Cari email atau perusahaan' : 'Cari nama atau email'}
        <input type="search" value={search} maxLength={120} onChange={event => setSearch(event.target.value)} />
      </label>
      <button className="secondary">Cari</button>
    </form>
    {list?.items && (list.items.users.length ? <ul className="company-list">{list.items.users.map(user => <li key={user.id}>
      <div><strong>{user.fullName || user.email}</strong>
        <p>{[user.fullName && user.email, user.companyNames, accountStatus(user)].filter(Boolean).join(' · ')}</p>
        <p>Daftar {wibDate(user.registeredAt)} · Aktivasi {wibDate(user.activatedAt)}</p>
      </div>
      <button className="secondary" type="button" onClick={() => setSelected(user)}>Lihat detail</button>
    </li>)}</ul> : <p>Tidak ada akun yang cocok.</p>)}
    {!list && <p role="status">Memuat daftar akun…</p>}
    {list?.error && <p role="alert">{list.error}</p>}
    <div className="account-actions">
      {before && <button className="secondary" type="button" onClick={() => setBefore('')}>Halaman pertama</button>}
      {list?.items?.next && <button className="secondary" type="button" onClick={() => setBefore(String(list.items.next))}>Berikutnya</button>}
    </div>
    {selected && <ProfileDialog adminUser={selected} onClose={() => setSelected(null)} onSaved={refresh} />}
  </section>;
}
