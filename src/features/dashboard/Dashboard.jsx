import React, { useEffect, useState } from 'react';
import { ArrowLeft, Bookmark, BriefcaseBusiness, Building2, ClipboardList, Plus, UserRound } from 'lucide-react';
import { requestJson } from '../../shared/http.js';
import { roleLabels } from '../../shared/roles.js';
import { canUseCompany, membershipLabels } from '../../shared/permissions.jsx';
import AdminAccess from './AdminAccess.jsx';
import LocationMaster from './LocationMaster.jsx';
import MaintenanceHistory from './MaintenanceHistory.jsx';
import PageTitleSettings from './PageTitleSettings.jsx';
import AdminAccounts from '../recruitment/AdminAccounts.jsx';
import RegionGroups from './RegionGroups.jsx';
import { PendingAccounts, PublicationManagement } from './PublicationManagement.jsx';
import PackageAdministration from '../job-packages/PackageAdministration.jsx';
import { CompanyCredits } from '../job-packages/EmployerCredits.jsx';
import StorageSettings from '../storage/StorageSettings.jsx';
import StaffPosting from './StaffPosting.jsx';
import MasterCatalog from './MasterCatalog.jsx';
import { ApplicationHistory, CandidateDirectory, HiringInbox } from '../recruitment/RecruitmentDashboard.jsx';

const dateFormat = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' });

function Metrics({ items }) {
  return <dl className="dashboard-metrics">
    {items.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
  </dl>;
}

function JobSummary({ jobs, showApplications, heading, empty }) {
  return <section className="dashboard-panel">
    <h2>{heading}</h2>
    {jobs.length ? (
      <div className="dashboard-table">
        <table>
          <thead><tr><th scope="col">Posisi dan perusahaan</th><th scope="col">Kategori</th><th scope="col">Terbit</th>{showApplications && <th scope="col">Lamaran</th>}</tr></thead>
          <tbody>{jobs.map(job => (
            <tr key={job.id}>
              <th scope="row">{job.title}<span>{job.company}</span></th>
              <td>{job.category}</td>
              <td>{dateFormat.format(new Date(job.postedAt))}</td>
              {showApplications && <td>{job.applications ?? '—'}</td>}
            </tr>
          ))}</tbody>
        </table>
      </div>
    ) : <p>{empty}</p>}
  </section>;
}

function RecentCompanies({ companies }) {
  return <section className="dashboard-panel">
    <h2>Profil perusahaan terbaru</h2>
    {companies.length ? <ul className="company-list">
      {companies.map(company => <li key={company.id}>
        <div><strong>{company.name || 'Profil belum bernama'}</strong><p>{[company.industry, company.location].filter(Boolean).join(' · ')}</p></div>
        <span>{company.members} anggota aktif</span>
      </li>)}
    </ul> : <p>Belum ada profil perusahaan.</p>}
  </section>;
}

function AdminOverview({ data }) {
  const { totals, accounts } = data;
  const counts = new Map(accounts.map(account => [account.role, account.count]));
  return <>
    <Metrics items={[
      ['Akun', totals.users], ['Lowongan', totals.jobs], ['Lamaran', totals.applications],
      ['Perusahaan', totals.companies], ['Kategori', totals.categories], ['Subkategori', totals.subcategories], ['Master skill', totals.skills]
    ]} />
    <section className="dashboard-panel">
      <h2>Akun berdasarkan peran</h2>
      <Metrics items={Object.entries(roleLabels).map(([role, label]) => [label, counts.get(role) ?? 0])} />
    </section>
  </>;
}

const adminMenu = [
  ['Operasional', [
    ['overview', 'Ringkasan'], ['postings', 'Posting lowongan'], ['moderation', 'Moderasi lowongan'],
    ['accounts', 'Akun pengguna'], ['team', 'Tim support dan izin'], ['companies', 'Profil pemberi kerja']
  ]],
  ['Master data', [
    ['categories', 'Kategori lowongan'], ['subcategories', 'Subkategori lowongan'], ['skills', 'Master skill'],
    ['article-categories', 'Kategori artikel'], ['locations', 'Wilayah dan tag lokasi'], ['tag-types', 'Jenis tag lokasi'],
    ['region-groups', 'Grup wilayah pencarian'], ['packages', 'Paket iklan dan kuota']
  ]],
  ['Pengaturan', [
    ['page-titles', 'Judul halaman'], ['storage', 'Penyimpanan R2'], ['history', 'Riwayat deploy dan database']
  ]]
];

function SuperAdminSections({ data, categories, onUpdated, onCatalogChanged, onChat }) {
  const [active, setActive] = useState('overview');
  const [accountsRevision, setAccountsRevision] = useState(0);
  const refreshAccounts = () => setAccountsRevision(value => value + 1);

  function content() {
    switch (active) {
      case 'overview': return <AdminOverview data={data} />;
      case 'postings': return <StaffPosting categories={categories} />;
      case 'moderation': return <PublicationManagement website onUpdated={onUpdated} />;
      case 'accounts': return <>
        <PendingAccounts accountsRevision={accountsRevision} onUpdated={refreshAccounts} />
        <AdminAccounts onChat={onChat} accountsRevision={accountsRevision} onAccountUpdated={refreshAccounts} />
      </>;
      case 'team': return <AdminAccess onUpdated={onUpdated} />;
      case 'companies': return <RecentCompanies companies={data.companies} />;
      case 'locations': return <LocationMaster />;
      case 'region-groups': return <RegionGroups />;
      case 'packages': return <PackageAdministration />;
      case 'page-titles': return <PageTitleSettings categories={categories} />;
      case 'storage': return <StorageSettings />;
      case 'history': return <MaintenanceHistory />;
      default: return <MasterCatalog key={active} kind={active} categories={categories} onCatalogChanged={() => {
        onCatalogChanged();
        onUpdated();
      }} />;
    }
  }

  return <div className="admin-dashboard-layout">
    <nav className="admin-dashboard-nav" aria-label="Menu Super Admin">
      {adminMenu.map(([group, entries]) => <div key={group} className="admin-menu-group">
        <p>{group}</p>
        <ul>{entries.map(([key, label]) => <li key={key}>
          <button type="button" aria-current={key === active ? 'page' : undefined} onClick={() => setActive(key)}>{label}</button>
        </li>)}</ul>
      </div>)}
    </nav>
    <div className="admin-dashboard-content">{content()}</div>
  </div>;
}

function SupportOverview({ data }) {
  const { operations, companies, memberships, permissions = [] } = data;
  const membershipCounts = new Map(memberships?.map(item => [item.status, item.count]));
  return <>
    {operations && <>
      <Metrics items={[[ 'Lowongan terbit', operations.totals.jobs ], [ 'Lamaran dalam 7 hari', operations.totals.recentApplications ]]} />
      <JobSummary jobs={operations.recentJobs} heading="Lowongan terbaru" empty="Belum ada lowongan." />
    </>}
    {companies && <RecentCompanies companies={companies} />}
    {memberships && <section className="dashboard-panel">
      <h2>Ringkasan keanggotaan</h2>
      <Metrics items={Object.entries(membershipLabels).map(([status, label]) => [label, membershipCounts.get(status) ?? 0])} />
    </section>}
    {permissions.includes('activate_users') && <PendingAccounts />}
    {permissions.includes('manage_job_publication') && <PublicationManagement website />}
    {!permissions.length && <p>Super Admin belum memberikan izin untuk akun ini.</p>}
  </>;
}

function EmployerOverview({ data, revision, onCompany, onPost, onChat }) {
  const { companies, totals, jobs } = data;
  const [packageRevision, setPackageRevision] = useState(0);
  return <>
    <div className="dashboard-actions">
      <button className="primary" onClick={() => onPost()}><Plus size={18} /> Pasang lowongan</button>
      <button className="secondary" onClick={() => onCompany()}><Building2 size={18} /> Tambah perusahaan</button>
      <button className="secondary" onClick={() => onChat()}>Chat rekrutmen</button>
    </div>
    <Metrics items={[
      ['Perusahaan saya', companies.length], ['Lowongan tim', totals.jobs],
      ...(totals.applications === null ? [] : [['Lamaran masuk', totals.applications]])
    ]} />
    <section className="dashboard-panel">
      <h2>Profil pemberi kerja</h2>
      {companies.length ? <ul className="company-list">
        {companies.map(company => <li key={company.id}>
          <div>
            <strong>{company.name || 'Profil belum bernama'}</strong>
            <p>{[company.employerType === 'individual' ? 'Perorangan' : 'Perusahaan', company.role === 'owner' ? 'Kepala tim' : 'Anggota tim', membershipLabels[company.status], company.industry,
              company.locationCount + ' lokasi aktif'].filter(Boolean).join(' · ')}</p>
          </div>
          <div className="company-list-actions">
            {company.status === 'active' && <button className="secondary" onClick={() => onCompany(company.id)}
              aria-label={(canUseCompany(company, 'edit_company') ? 'Kelola ' : 'Lihat ') + (company.name || 'profil perusahaan')}>
              {company.role === 'owner' ? 'Kelola profil & tim' : canUseCompany(company, 'edit_company') ? 'Edit profil' : 'Lihat profil'}
            </button>}
            {company.name && canUseCompany(company, 'publish_jobs') &&
              <button className="secondary" onClick={() => onPost(company.id)} aria-label={'Pasang lowongan untuk ' + company.name}>Pasang lowongan</button>}
          </div>
        </li>)}
      </ul> : <p>Tambahkan perusahaan sendiri atau minta pemilik perusahaan menambahkan akunmu ke tim.</p>}
    </section>
    <JobSummary jobs={jobs} showApplications={totals.applications !== null} heading="Lowongan tim" empty="Belum ada lowongan untuk perusahaan yang dapat kamu akses." />
    <CompanyCredits companies={companies} revision={revision + '-' + packageRevision} />
    {companies.some(company => canUseCompany(company, 'publish_jobs')) &&
      <PublicationManagement revisionKey={revision} onCreditUpdated={() => setPackageRevision(value => value + 1)} />}
    {companies.some(company => canUseCompany(company, 'manage_recruitment')) && <HiringInbox />}
    <CandidateDirectory companies={companies} onChat={onChat} />
  </>;
}

function SeekerOverview({ data, savedCount, onProfile, onSaved, onBrowse, onChat }) {
  return <>
    <div className="dashboard-actions">
      <button className="primary" onClick={onProfile}><UserRound size={18} /> Data diri &amp; skill</button>
      <button className="secondary" onClick={onBrowse}><BriefcaseBusiness size={18} /> Jelajahi lowongan</button>
      <button className="secondary" onClick={onSaved}><Bookmark size={18} /> Lowongan tersimpan</button>
      <button className="secondary" onClick={() => onChat()}>Chat rekrutmen</button>
    </div>
    <Metrics items={[[ 'Skill di profil', data.skills ], [ 'Tersimpan di browser', savedCount ]]} />
    <section className="dashboard-panel">
      <h2>Profil pencari kerja</h2>
      <p>{data.fullName || 'Isi data diri dan skill untuk melengkapi profilmu.'}</p>
    </section>
    <ApplicationHistory />
  </>;
}

export default function Dashboard({ user, categories, revision, savedCount, onBrowse, onSaved, onProfile, onCompany, onPost, onChat, onCatalogChanged }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    requestJson('/api/auth/dashboard', { signal: controller.signal })
      .then(setData)
      .catch(error => {
        if (!controller.signal.aborted) setError(error.message);
      });
    return () => controller.abort();
  }, [revision, retry]);

  return (
    <main className="dashboard container">
      <button className="dashboard-back" onClick={onBrowse}><ArrowLeft size={17} /> Jelajahi lowongan</button>
      <div className="dashboard-heading">
        <span className="company-logo"><ClipboardList size={24} /></span>
        <div><h1>Dashboard {roleLabels[user.role]}</h1><p>{user.email}</p></div>
      </div>
      {error && <div className="dashboard-panel"><p role="alert">{error}</p><button className="secondary" onClick={() => setRetry(value => value + 1)}>Coba lagi</button></div>}
      {!data && !error && <p role="status">Memuat dashboard…</p>}
      {data?.role === 'support' && data.permissions.includes('post_employer_jobs') &&
        <StaffPosting categories={categories} />}
      {data?.role === 'super_admin' && <SuperAdminSections data={data} categories={categories} onChat={onChat}
        onUpdated={() => setRetry(value => value + 1)} onCatalogChanged={onCatalogChanged} />}
      {data?.role === 'support' && <SupportOverview data={data} />}
      {data?.role === 'employer' && <EmployerOverview data={data} revision={revision} onCompany={onCompany} onPost={onPost} onChat={onChat} />}
      {data?.role === 'job_seeker' && <SeekerOverview data={data} savedCount={savedCount} onProfile={onProfile} onSaved={onSaved} onBrowse={onBrowse} onChat={onChat} />}
    </main>
  );
}
