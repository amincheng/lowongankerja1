import React, { useEffect, useState } from 'react';
import { articleDashboardPath, articleDashboardSection, dashboardPath } from '../../../server/site-pages.js';
import { ArrowLeft, Bookmark, BriefcaseBusiness, Building2, ClipboardList, Plus, UserRound } from 'lucide-react';
import { requestJson } from '../../shared/http.js';
import { roleLabels } from '../../shared/roles.js';
import { canUseCompany, membershipLabels } from '../../shared/permissions.jsx';
import AdminAccess from './AdminAccess.jsx';
import LocationMaster from './LocationMaster.jsx';
import LocationTagCatalog from './LocationTagCatalog.jsx';
import MaintenanceHistory from './MaintenanceHistory.jsx';
import PageTitleSettings from './PageTitleSettings.jsx';
import AdminAccounts from '../recruitment/AdminAccounts.jsx';
import RegionGroups from './RegionGroups.jsx';
import SearchSynonyms from './SearchSynonyms.jsx';
import SkillSuggestions from './SkillSuggestions.jsx';
import { PendingAccounts, PublicationManagement } from './PublicationManagement.jsx';
import PackageAdministration from '../job-packages/PackageAdministration.jsx';
import { CompanyCredits } from '../job-packages/EmployerCredits.jsx';
import StorageSettings from '../storage/StorageSettings.jsx';
import StaffPosting from './StaffPosting.jsx';
import MasterCatalog from './MasterCatalog.jsx';
import PeopleDirectory from './PeopleDirectory.jsx';
import PremiumRequests from './PremiumRequests.jsx';
import SiteCopySettings from './SiteCopySettings.jsx';
import AdminRecords from './AdminRecords.jsx';
import RecentChats from './RecentChats.jsx';
import DatabaseBackup from './DatabaseBackup.jsx';
import PromotionAdmin from '../promotions/PromotionAdmin.jsx';
import ArticleAdmin from '../articles/ArticleAdmin.jsx';
import PromotionSettings from '../promotions/PromotionSettings.jsx';
import { directoryPath, promotionEditorPath, promotionManagePath } from '../promotions/PromotionFields.jsx';
import { PromotionAccessInbox } from '../promotions/PromotionAccess.jsx';
import { MyPromotionList } from '../promotions/PromotionPages.jsx';
import { ApplicationHistory, CandidateDirectory, HiringInbox } from '../recruitment/RecruitmentDashboard.jsx';
import EmployerChatInbox from '../recruitment/EmployerChatInbox.jsx';

const EmailSettings = React.lazy(() => import('./EmailSettings.jsx'));

const dateFormat = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' });

function Metrics({ items, onOpen }) {
  return <dl className="dashboard-metrics">
    {items.map(([label, value, target]) => <div key={label}><dt>{label}</dt><dd>
      {target ? <button className="metric-link" type="button" aria-label={'Lihat daftar ' + label + ', ' + value}
        onClick={() => onOpen(target)}>{value}</button> : value}
    </dd></div>)}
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
    <h2>Profil Perusahaan Terbaru</h2>
    {companies.length ? <ul className="company-list">
      {companies.map(company => <li key={company.id}>
        <div><strong>{company.name || 'Profil belum bernama'}</strong><p>{[company.industry, company.location].filter(Boolean).join(' · ')}</p></div>
        <span>{company.members} anggota aktif</span>
      </li>)}
    </ul> : <p>Belum ada profil perusahaan.</p>}
  </section>;
}

function AdminOverview({ data, onOpen, onChat }) {
  const { totals, accounts } = data;
  const counts = new Map(accounts.map(account => [account.role, account.count]));
  return <>
    <Metrics onOpen={onOpen} items={[
      ['Akun', totals.users, 'accounts'], ['Lowongan', totals.jobs, 'moderation'], ['Lamaran', totals.applications, 'applications'],
      ['Perusahaan', totals.companies, 'companies'], ['Kategori', totals.categories, 'categories'],
      ['Subkategori', totals.subcategories, 'subcategories/all'], ['Master Skill', totals.skills, 'skills'],
      ['Tag Lokasi', totals.locationTags, 'location-tags']
    ]} />
    <section className="dashboard-panel">
      <h2>Akun Berdasarkan Peran</h2>
      <Metrics onOpen={onOpen} items={Object.entries(roleLabels).map(([role, label]) => [label, counts.get(role) ?? 0, 'accounts/' + role])} />
    </section>
    <RecentChats onChat={onChat} />
  </>;
}

const adminMenu = [
  ['Operasional', [
    ['overview', 'Ringkasan'], ['moderation', 'Daftar Lowongan'], ['postings', 'Posting Lowongan'],
    ['applications', 'Daftar Lamaran'], ['promotions', 'Moderasi Iklan Cari Kerja'], ['chats', 'Chat Terbaru']
  ]],
  ['Akun dan Perusahaan', [
    ['accounts', 'Akun Pengguna'], ['employers', 'Daftar Pemberi Kerja'], ['companies', 'Daftar Perusahaan'],
    ['seekers', 'Daftar Pencari Kerja'], ['team', 'Tim Support dan Izin']
  ]],
  ['Premium dan Kuota', [
    ['premium-requests', 'Permintaan Premium'], ['premium', 'Iklan Premium'], ['packages', 'Paket Iklan dan Kuota']
  ]],
  ['Artikel', [
    [articleDashboardSection, 'Kelola Artikel'], ['article-categories', 'Kategori Artikel']
  ]],
  ['Master Data', [
    ['categories', 'Kategori Lowongan'], ['subcategories', 'Subkategori Lowongan'], ['employment-types', 'Tipe Kerja'], ['skills', 'Master Skill'],
    ['skill-suggestions', 'Usulan Skill'], ['search-synonyms', 'Sinonim Pencarian Lowongan'],
    ['locations', 'Master Wilayah'], ['region-groups', 'Grup Wilayah Pencarian'], ['tag-types', 'Jenis Tag Lokasi'], ['location-tags', 'Tag Lokasi']
  ]],
  ['Pengaturan Situs', [
    ['page-titles', 'Judul Halaman'], ['site-copy', 'Isi Halaman dan Copyright'], ['promotion-settings', 'Pengaturan Iklan Cari Kerja'],
    ['email', 'Pengaturan Email'], ['storage', 'Penyimpanan R2']
  ]],
  ['Pemeliharaan', [
    ['history', 'Riwayat Deploy dan Database'], ['backup', 'Cadangan PostgreSQL']
  ]]
];

function SuperAdminSections({ data, categories, section, onNavigate, onUpdated, onCatalogChanged, onChat, siteSettings, onSiteCopySaved }) {
  const [requested, detail] = section.split('/');
  const categorySlug = requested === 'categories' ? detail : undefined;
  const active = categorySlug ? 'subcategories' :
    adminMenu.some(([, entries]) => entries.some(([key]) => key === requested)) ? requested : 'overview';
  const initialRole = active === 'accounts' && Object.hasOwn(roleLabels, detail) ? detail : undefined;
  const showAllSubcategories = active === 'subcategories' && detail === 'all';
  const [accountsRevision, setAccountsRevision] = useState(0);
  const refreshAccounts = () => setAccountsRevision(value => value + 1);

  function content() {
    switch (active) {
      case 'promotions': return <PromotionAdmin />;
      case articleDashboardSection: return <ArticleAdmin id={detail} />;
      case 'promotion-settings': return <PromotionSettings />;
      case 'overview': return <AdminOverview data={data} onOpen={onNavigate} onChat={onChat} />;
      case 'postings': return <StaffPosting categories={categories} canSearchAllTags />;
      case 'moderation': return <PublicationManagement key={active} website canEdit canDelete categories={categories} onUpdated={onUpdated} />;
      case 'premium': return <PublicationManagement key={active} website premiumOnly canEdit canDelete categories={categories} onUpdated={onUpdated} />;
      case 'premium-requests': return <PremiumRequests categories={categories} />;
      case 'accounts': return <>
        <PendingAccounts accountsRevision={accountsRevision} onUpdated={refreshAccounts} />
        <AdminAccounts key={initialRole ?? 'all'} initialRole={initialRole} onChat={onChat} accountsRevision={accountsRevision}
          onAccountUpdated={() => { refreshAccounts(); onUpdated(); }} />
      </>;
      case 'companies':
      case 'applications': return <AdminRecords key={active} kind={active} onUpdated={onUpdated} />;
      case 'chats': return <RecentChats onChat={onChat} />;
      case 'team': return <AdminAccess onUpdated={onUpdated} />;
      case 'employers':
      case 'seekers': return <PeopleDirectory key={active} role={active} />;
      case 'locations': return <LocationMaster />;
      case 'location-tags': return <LocationTagCatalog onTotalChanged={onUpdated} />;
      case 'region-groups': return <RegionGroups />;
      case 'search-synonyms': return <SearchSynonyms />;
      case 'skill-suggestions': return <SkillSuggestions onUpdated={onUpdated} />;
      case 'packages': return <PackageAdministration />;
      case 'page-titles': return <PageTitleSettings categories={categories} />;
      case 'site-copy': return <SiteCopySettings settings={siteSettings} onSaved={onSiteCopySaved} />;
      case 'email': return <React.Suspense fallback={<p>Memuat pengaturan…</p>}><EmailSettings /></React.Suspense>;
      case 'storage': return <StorageSettings />;
      case 'backup': return <DatabaseBackup />;
      case 'history': return <MaintenanceHistory />;
      default: return <MasterCatalog key={section} kind={active} categories={categories}
        categorySlug={categorySlug} showAllSubcategories={showAllSubcategories} onNavigate={onNavigate} onCatalogChanged={() => {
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
          <button type="button" aria-current={key === active ? 'page' : undefined} onClick={() => onNavigate(key)}>{label}</button>
        </li>)}</ul>
      </div>)}
    </nav>
    <div className="admin-dashboard-content">{content()}</div>
  </div>;
}

const canWriteArticles = permissions => permissions.includes('manage_articles') || permissions.includes('write_own_articles');

function SupportOverview({ data, categories }) {
  const { operations, companies, memberships, permissions = [] } = data;
  const membershipCounts = new Map(memberships?.map(item => [item.status, item.count]));
  return <>
    {operations && <>
      <Metrics items={[[ 'Lowongan terbit', operations.totals.jobs ], [ 'Lamaran dalam 7 hari', operations.totals.recentApplications ]]} />
      <JobSummary jobs={operations.recentJobs} heading="Lowongan Terbaru" empty="Belum ada lowongan." />
    </>}
    {companies && <RecentCompanies companies={companies} />}
    {memberships && <section className="dashboard-panel">
      <h2>Ringkasan Keanggotaan</h2>
      <Metrics items={Object.entries(membershipLabels).map(([status, label]) => [label, membershipCounts.get(status) ?? 0])} />
    </section>}
    {permissions.includes('activate_users') && <PendingAccounts allAccounts /> }
    {permissions.includes('manage_promotions') && <PromotionAdmin />}
    {permissions.includes('post_employer_jobs') &&
      <a className="secondary" href={dashboardPath('postings')}>Posting Lowongan</a>}
    {canWriteArticles(permissions) && <a className="secondary" href={articleDashboardPath}>Kelola Artikel</a>}
    {(permissions.includes('manage_job_publication') || permissions.includes('edit_job_listings') ||
      permissions.includes('post_employer_jobs') || permissions.includes('delete_job_listings')) &&
      <PublicationManagement website categories={categories} canEdit={permissions.includes('edit_job_listings') || permissions.includes('post_employer_jobs')}
        canModerate={permissions.includes('manage_job_publication')} canDelete={permissions.includes('delete_job_listings')} />}
    {!permissions.length && <p>Super Admin belum memberikan izin untuk akun ini.</p>}
  </>;
}

function EmployerOverview({ data, revision, section, onNavigate, onCompany, onPost, onChat }) {
  const { companies, totals, jobs } = data;
  const [packageRevision, setPackageRevision] = useState(0);
  const canRecruit = companies.some(company => canUseCompany(company, 'manage_recruitment'));
  const canPublish = companies.some(company => canUseCompany(company, 'publish_jobs'));
  const current = section === 'jobs' || (canRecruit && ['applications', 'candidates', 'access', 'chat'].includes(section)) ? section : 'overview';
  return <>
    <div className="dashboard-actions">
      <button className="primary" onClick={() => onPost()}><Plus size={18} /> Pasang Lowongan</button>
      <button className="secondary" onClick={() => onCompany()}><Building2 size={18} /> Tambah Perusahaan</button>
    </div>
    <nav className="dashboard-actions recruitment-tabs" aria-label="Menu pemberi kerja">
      <button className="secondary" type="button" aria-pressed={current === 'overview'}
        onClick={() => onNavigate('overview')}>Ringkasan</button>
      <button className="secondary" type="button" aria-pressed={current === 'jobs'}
        onClick={() => onNavigate('jobs')}>Kelola Lowongan Kerja</button>
      {canRecruit && <>
        <button className="secondary" type="button" aria-pressed={current === 'applications'}
          onClick={() => onNavigate('applications')}>Kelola Lamaran Kerja</button>
        <button className="secondary" type="button" aria-pressed={current === 'chat'}
          onClick={() => onNavigate('chat')}>Kelola Chat</button>
        <button className="secondary" type="button" aria-pressed={current === 'candidates'}
          onClick={() => onNavigate('candidates')}>Cari Kandidat</button>
        <a className="secondary" href={directoryPath}>Cari Kandidat dari Iklan</a>
      </>}
    </nav>
    {current === 'applications' && <HiringInbox />}
    {current === 'candidates' && <CandidateDirectory companies={companies} onChat={onChat} />}
    {current === 'access' && <PromotionAccessInbox employer />}
    {current === 'chat' && <EmployerChatInbox />}
    {current === 'jobs' && (canPublish ?
      <PublicationManagement revisionKey={revision} onCreditUpdated={() => setPackageRevision(value => value + 1)} /> :
      <JobSummary jobs={jobs} showApplications={totals.applications !== null} heading="Lowongan Tim" empty="Belum ada lowongan untuk perusahaan yang dapat kamu akses." />)}
    {current === 'overview' && <>
    <Metrics onOpen={onNavigate} items={[
      ['Perusahaan Saya', companies.length], ['Lowongan Tim', totals.jobs, 'jobs'],
      ...(totals.applications === null ? [] : [['Lamaran Masuk', totals.applications, canRecruit ? 'applications' : null]])
    ]} />
    <section className="dashboard-panel">
      <h2>Profil Pemberi Kerja</h2>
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
              <button className="secondary" onClick={() => onPost(company.id)} aria-label={'Pasang lowongan untuk ' + company.name}>Pasang Lowongan</button>}
          </div>
        </li>)}
      </ul> : <p>Tambahkan perusahaan sendiri atau minta pemilik perusahaan menambahkan akunmu ke tim.</p>}
    </section>
    <CompanyCredits companies={companies} revision={revision + '-' + packageRevision} />
    </>}
  </>;
}

function SeekerOverview({ data, savedCount, onProfile, onSaved, onBrowse, onChat }) {
  return <>
    <div className="dashboard-actions">
      <button className="primary" onClick={onProfile}><UserRound size={18} /> Data Diri &amp; Skill</button>
      <a className="secondary" href={promotionEditorPath}>Pasang Iklan Cari Kerja</a>
      <a className="secondary" href={promotionManagePath}>Iklan Cari Kerja Saya</a>
      <button className="secondary" onClick={onBrowse}><BriefcaseBusiness size={18} /> Jelajahi Lowongan</button>
      <button className="secondary" onClick={onSaved}><Bookmark size={18} /> Lowongan Tersimpan</button>
      <button className="secondary" onClick={() => onChat()}>Chat Rekrutmen</button>
    </div>
    <Metrics items={[[ 'Skill di profil', data.skills ], [ 'Tersimpan di browser', savedCount ]]} />
    <section className="dashboard-panel">
      <h2>Profil Pencari Kerja</h2>
      <p>{data.fullName || 'Isi data diri dan skill untuk melengkapi profilmu.'}</p>
    </section>
    <section className="dashboard-panel">
      <h2>Status Iklan Cari Kerja</h2>
      <MyPromotionList />
    </section>
    <PromotionAccessInbox />
    <ApplicationHistory />
  </>;
}

export default function Dashboard({ user, section, onNavigate, categories, revision, savedCount, onBrowse, onSaved, onProfile, onCompany, onPost, onChat,
  onCatalogChanged, siteSettings, onSiteCopySaved }) {
  const [data, setData] = useState(null);
  const [requested, detail] = section.split('/');
  const supportArticles = data?.role === 'support' && requested === articleDashboardSection && canWriteArticles(data.permissions);
  const supportPosting = data?.role === 'support' && section === 'postings' && data.permissions.includes('post_employer_jobs');
  const dashboardRole = data?.role === 'support' && data.permissions.length === 1 && data.permissions.includes('write_own_articles')
    ? 'Penulis Artikel' : roleLabels[user.role];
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
    <main className={'dashboard container' + (data?.role === 'employer' && section === 'chat' ? ' dashboard-chat' : '')}>
      <button className="dashboard-back" onClick={onBrowse}><ArrowLeft size={17} /> Jelajahi Lowongan</button>
      <div className="dashboard-heading">
        <span className="company-logo"><ClipboardList size={24} /></span>
        <div><h1>Dashboard {dashboardRole}</h1><p>{user.email}</p></div>
      </div>
      {error && <div className="dashboard-panel"><p role="alert">{error}</p><button className="secondary" onClick={() => setRetry(value => value + 1)}>Coba lagi</button></div>}
      {!data && !error && <p role="status">Memuat dashboard…</p>}
      {data?.role === 'super_admin' && <SuperAdminSections data={data} categories={categories} onChat={onChat}
        section={section} onNavigate={onNavigate}
        onUpdated={() => setRetry(value => value + 1)} onCatalogChanged={onCatalogChanged} siteSettings={siteSettings}
        onSiteCopySaved={onSiteCopySaved} />}
      {supportArticles && <ArticleAdmin id={detail} />}
      {supportPosting && <>
        <a className="dashboard-back" href={dashboardPath('overview')}>← Ringkasan</a>
        <StaffPosting categories={categories} />
      </>}
      {data?.role === 'support' && !supportArticles && !supportPosting && <SupportOverview data={data} categories={categories} />}
      {data?.role === 'employer' && <EmployerOverview data={data} revision={revision} section={section} onNavigate={onNavigate}
        onCompany={onCompany} onPost={onPost} onChat={onChat} />}
      {data?.role === 'job_seeker' && <SeekerOverview data={data} savedCount={savedCount} onProfile={onProfile} onSaved={onSaved} onBrowse={onBrowse} onChat={onChat} />}
    </main>
  );
}
