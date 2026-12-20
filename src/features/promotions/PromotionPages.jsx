import React, { lazy, Suspense, useEffect, useState } from 'react';
import { ArrowRight, MapPin } from 'lucide-react';
import { requestJson } from '../../shared/http.js';
import { useLocationList } from '../../shared/LocationRegion.jsx';
import { canUseCompany } from '../../shared/permissions.jsx';
import { contactApi, PromotionAccessInbox } from './PromotionAccess.jsx';
import CandidatePortrait from '../storage/CandidatePortrait.jsx';
import PromotionSignup from './PromotionSignup.jsx';
import SkillPicker from './SkillPicker.jsx';
import PromotionConversation from './PromotionConversation.jsx';
import OwnerPromotionChats from './OwnerPromotionChats.jsx';
import JobContent from '../jobs/JobContent.jsx';
import {
  availabilityOptions, directoryPath, educationOptions, experienceOptions, genderOptions, OptionField,
  optionLabel, ownApi, promotionEditorPath, promotionManagePath, promotionStatuses, publicApi, RegionField, TaxonomyFields, usePromotionCatalog, wibDate
} from './PromotionFields.jsx';

export { promotionEditorPath };
const PromotionForm = lazy(() => import('./PromotionForm.jsx'));

function PromotionIdentity({ promotion, linked = false }) {
  const employmentTypes = promotion.employmentTypes ?? promotion.details?.employmentTypes;
  return <div className="promotion-identity">
    <CandidatePortrait photoUrl={promotion.photoUrl} zoomable={!linked} />
    <div>
      {linked ? <h3><a href={promotion.url}>{promotion.headline}</a></h3> : <h1>{promotion.headline}</h1>}
      <p>{promotion.displayName}</p>
      <p className="promotion-location"><MapPin size={15} aria-hidden="true" />{promotion.ownerDetails?.domicile || promotion.location}</p>
      {employmentTypes?.length > 0 && <p className="promotion-employment">
        <strong>Jenis kerja yang dicari</strong> · {employmentTypes.join(', ')}
      </p>}
    </div>
  </div>;
}

const emptyFilters = { q: '', category: '', subcategory: '', location: null, employment: '', experience: '',
  education: '', skillIds: [], minAge: '', maxAge: '', gender: '' };

function promotionTaxonomyHref(category, subcategoryId) {
  const query = new URLSearchParams({ category });
  if (subcategoryId) query.set('subcategory', subcategoryId);
  return directoryPath + '?' + query;
}

function initialPromotionFilters(directory) {
  if (!directory) return emptyFilters;
  const query = new URLSearchParams(window.location.search);
  const category = query.get('category') ?? '';
  const subcategory = query.get('subcategory') ?? '';
  return { ...emptyFilters, category, subcategory: category ? subcategory : '' };
}

function PromotionFilters({ filters, onSearch }) {
  const [draft, setDraft] = useState(filters);
  const [filterRevision, setFilterRevision] = useState(0);
  const catalog = usePromotionCatalog();
  const invalidAges = Boolean(draft.minAge && draft.maxAge && Number(draft.minAge) > Number(draft.maxAge));
  const update = (name, value) => setDraft(previous => ({ ...previous, [name]: value }));
  return <form className="application dashboard-panel promotion-filters" onSubmit={event => {
    event.preventDefault();
    if (!invalidAges) onSearch(draft);
  }}>
    <label>Cari posisi atau nama tampil
      <input value={draft.q} maxLength={120} onChange={event => update('q', event.target.value)} />
    </label>
    <TaxonomyFields categories={catalog.categories} category={draft.category} subcategory={draft.subcategory}
      onCategory={category => setDraft(previous => ({ ...previous, category, subcategory: '' }))}
      onSubcategory={value => update('subcategory', value)} />
    <div className="form-columns">
      <RegionField key={filterRevision} label="Domisili atau lokasi penempatan" scope="candidate"
        selected={draft.location} onChange={value => update('location', value)}
        hint="Pilih grup wilayah, provinsi, atau kota dari saran. Contoh Jabodetabek, Jawa Barat, atau Bandung." />
    </div>
    <details>
      <summary>Filter Lanjutan</summary>
      <div className="form-columns">
        <OptionField label="Jenis kerja" options={catalog.employmentTypes.map(({ name }) => [name, name])}
          empty="Semua jenis kerja" value={draft.employment} onChange={value => update('employment', value)} />
        <OptionField label="Pengalaman" options={experienceOptions} empty="Semua pengalaman"
          value={draft.experience} onChange={value => update('experience', value)} />
        <OptionField label="Pendidikan" options={educationOptions} empty="Semua pendidikan"
          value={draft.education} onChange={value => update('education', value)} />
        <OptionField label="Jenis kelamin" options={genderOptions} empty="Semua jenis kelamin"
          value={draft.gender} onChange={value => update('gender', value)} />
        <label>Usia minimum (tahun)<input type="number" min={15} max={100} value={draft.minAge}
          aria-invalid={invalidAges} onChange={event => update('minAge', event.target.value)} /></label>
        <label>Usia maksimum (tahun)<input type="number" min={15} max={100} value={draft.maxAge}
          aria-invalid={invalidAges} onChange={event => update('maxAge', event.target.value)} /></label>
      </div>
      {invalidAges && <p className="error" role="alert">Usia maksimum harus sama dengan atau lebih besar dari usia minimum.</p>}
      <fieldset className="profile-fields">
        <legend>Keahlian</legend>
        <small>Hasil mencakup kandidat yang memiliki semua keahlian yang dipilih.</small>
        <SkillPicker key={filterRevision} catalog={catalog.skills} skillIds={draft.skillIds}
          onSkillsChange={ids => update('skillIds', ids)} />
      </fieldset>
    </details>
    {catalog.error && <p className="error">{catalog.error}</p>}
    <div className="account-actions">
      <button className="primary">Cari kandidat</button>
      <button className="secondary" type="button" onClick={() => {
        setDraft(emptyFilters);
        setFilterRevision(value => value + 1);
        onSearch(emptyFilters);
      }}>Reset filter</button>
    </div>
  </form>;
}

export function PromotionList({ directory = false, user, checkingSession }) {
  const [retry, setRetry] = useState(0);
  const [filters, setFilters] = useState(() => initialPromotionFilters(directory));
  const [page, setPage] = useState(1);
  const { location, skillIds, ...criteria } = filters;
  const query = new URLSearchParams({ ...criteria, skills: skillIds.join(','), locationKey: location?.key ?? '',
    page, directory: directory ? '1' : '', refresh: retry });
  const result = useLocationList(publicApi + '?' + query, null);
  const items = result?.items?.promotions;
  useEffect(() => {
    if (directory) document.title = 'Cari Kerja | Lowongan1';
  }, [directory]);

  const Container = directory ? 'main' : 'section';
  return <Container className={'container promotion-listing' + (directory ? ' promotion-directory' : '')}
    id="cari-kerja" aria-labelledby="promotion-list-title">
    <div className="listing-heading">
      {directory ? <h1 id="promotion-list-title">Cari Kerja</h1> :
        <h2 id="promotion-list-title">Kandidat yang Sedang Mencari Kerja</h2>}
      <div className="account-actions">
        {!directory && <a className="secondary" href={directoryPath}>Lihat Semua Kandidat <ArrowRight size={16} /></a>}
        {directory && !checkingSession && (!user || user.role === 'job_seeker') &&
          <a className="primary" href={promotionEditorPath}>Pasang Iklan Cari Kerja</a>}
      </div>
    </div>
    {directory && <PromotionFilters filters={filters} onSearch={value => { setFilters(value); setPage(1); }} />}
    {!result && <p role="status">Memuat iklan Cari Kerja…</p>}
    {result?.error && <div className="empty"><p>{result.error}</p>
      <button type="button" onClick={() => setRetry(value => value + 1)}>Coba lagi</button></div>}
    {items && (items.length ? <div className="promotion-list">{items.map(promotion =>
      <article className="promotion-card" key={promotion.code}>
        <PromotionIdentity promotion={promotion} linked />
      </article>
    )}</div> : <p className="empty">Belum ada iklan Cari Kerja yang sesuai.</p>)}
    {directory && (page > 1 || result?.items?.next) && <nav className="account-actions promotion-pagination" aria-label="Halaman kandidat">
      <button className="secondary" type="button" disabled={page === 1} onClick={() => setPage(value => value - 1)}>Sebelumnya</button>
      <span>Halaman {page}</span>
      <button className="secondary" type="button" disabled={!result?.items?.next || page === 100}
        onClick={() => setPage(value => value + 1)}>Berikutnya</button>
    </nav>}
  </Container>;
}

export function MyPromotionList() {
  const [before, setBefore] = useState(null);
  const listing = useLocationList(ownApi + '/ads' + (before ? '?before=' + before : ''), null);
  const ads = listing?.items?.ads;

  return <>
    {!listing && <p role="status">Memuat iklan Anda…</p>}
    {listing?.error && <p role="alert">{listing.error}</p>}
    {ads && !ads.length && <p>Belum ada iklan Cari Kerja atau draf yang tersimpan.</p>}
    {ads?.length > 0 && <ul className="company-list">{ads.map(ad => <li key={ad.code}>
      <div><strong>{ad.headline || 'Draf belum diberi judul'}</strong><p>{promotionStatuses[ad.status]}</p>
        {ad.createdAt && <p>Tanggal input <time dateTime={ad.createdAt}>{wibDate(ad.createdAt)}</time></p>}
        {ad.publishedAt && <p>Mulai tayang <time dateTime={ad.publishedAt}>{wibDate(ad.publishedAt)}</time></p>}
        {ad.reviewMessage && <p>Pesan admin · {ad.reviewMessage}</p>}
      </div>
      <a className="secondary" href={promotionManagePath + '/' + ad.code}>
        {['changes_requested', 'rejected'].includes(ad.status) ? 'Perbaiki Iklan' : 'Edit Iklan'}</a>
    </li>)}</ul>}
    {(before || listing?.items?.next) && <nav className="account-actions" aria-label="Halaman iklan saya">
      {before && <button className="secondary" type="button" onClick={() => setBefore(null)}>Halaman pertama</button>}
      {listing?.items?.next && <button className="secondary" type="button"
        onClick={() => setBefore(listing.items.next)}>Berikutnya</button>}
    </nav>}
  </>;
}

function PromotionEditorForm({ code }) {
  const endpoint = ownApi + (code ? '?ad=' + encodeURIComponent(code) : '?mode=new');
  const data = useLocationList(endpoint, null);
  return data?.items ? <Suspense fallback={<p role="status">Memuat formulir…</p>}>
    <PromotionForm key={code ?? 'new'} initial={data.items} />
  </Suspense> : <p role={data?.error ? 'alert' : 'status'}>{data?.error || 'Memuat formulir…'}</p>;
}

export function PromotionEditor({ user, checkingSession, onSignIn, manage = false, code }) {
  const listing = manage && !code;
  const title = listing ? 'Iklan Cari Kerja Saya' : code ? 'Edit Iklan Cari Kerja' : 'Pasang Iklan Cari Kerja';
  const seeker = user?.role === 'job_seeker';
  useEffect(() => { document.title = title + ' | Lowongan1'; }, [title]);
  return <main className={'container promotion-page' + (seeker ? ' promotion-editor-page' : ' promotion-compose')}>
    {seeker && !listing && <a className="dashboard-back" href={promotionManagePath}>← Iklan Cari Kerja Saya</a>}
    <h1>{title}</h1>
    {checkingSession ? <p role="status">Memeriksa akun…</p> : seeker ? (
      listing ? <>
        <a className="primary" href={promotionEditorPath}>Pasang Iklan Cari Kerja</a>
        <MyPromotionList />
        <PromotionAccessInbox />
      </> : <PromotionEditorForm key={user.email + '/' + (code ?? 'new')} code={code} />
    ) : !manage && !user ? <PromotionSignup onSignIn={onSignIn} /> : <>
      <p>Masuk dengan akun pencari kerja untuk {manage ? 'mengelola iklan Anda' : 'memasang iklan'}.</p>
      <button className="secondary" type="button" onClick={() => onSignIn()}>{user ? 'Ganti akun' : 'Masuk'}</button>
    </>}
  </main>;
}

function PromotionContact({ promotion, user, onSignIn, onRegister, checkingSession }) {
  const [companyId, setCompanyId] = useState('');
  const employer = user?.role === 'employer';
  const companies = useLocationList(employer ? '/api/auth/employer/companies' : '', 'companies');
  const eligible = companies?.items?.filter(company => company.name && canUseCompany(company, 'manage_recruitment')) ?? [];
  const preferred = new URLSearchParams(window.location.search).get('perusahaan');
  const initial = eligible.find(company => String(company.id) === preferred) ?? (eligible.length === 1 ? eligible[0] : null);
  const selected = companyId || (initial ? String(initial.id) : '');
  if (checkingSession) return null;
  if (!user) return <div className="account-actions">
    <button className="primary" type="button" onClick={onSignIn}>Masuk sebagai Pemberi Kerja</button>
    <button className="secondary" type="button" onClick={onRegister}>Daftar sebagai Pemberi Kerja</button>
  </div>;
  if (!employer) return null;

  return <div className="application">
    {(promotion.emailAvailable || promotion.whatsappAvailable) && <DirectContacts promotion={promotion} />}
    {eligible.length > 1 && <label>Perusahaan untuk chat
      <select value={selected} onChange={event => setCompanyId(event.target.value)}>
        <option value="">Pilih perusahaan</option>
        {eligible.map(company => <option value={company.id} key={company.id}>{company.name}</option>)}
      </select>
    </label>}
    {!companies && <p role="status">Memuat perusahaan Anda…</p>}
    {companies?.items && !eligible.length && <p>Chat tersedia untuk anggota perusahaan dengan izin rekrutmen.</p>}
    {companies?.error && <p role="alert">{companies.error}</p>}
    {eligible.length > 1 && !selected && <p>Pilih perusahaan untuk melihat riwayat chat.</p>}
    {selected && <PromotionConversation key={selected} promotion={promotion} company={selected} />}
  </div>;
}

function DirectContacts({ promotion }) {
  const [contacts, setContacts] = useState({});
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const path = contactApi + '/' + promotion.code;
  const whatsappMessage = 'Halo, saya melihat iklan Cari Kerja Anda di Lowongan1 berjudul “' + promotion.headline +
    '”. Apakah Anda masih tersedia untuk berdiskusi mengenai peluang kerja? Terima kasih.';

  async function show(channel) {
    setPending(true);
    setError('');
    try {
      const { email, number } = await requestJson(path + '/' + channel, channel === 'whatsapp' ? { method: 'POST' } : undefined);
      setContacts(previous => ({ ...previous, [channel]: email ?? number }));
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  }

  return <section aria-label="Kontak kandidat">
    <div className="account-actions">
      {promotion.emailAvailable && (contacts.email ?
        <a className="secondary" href={'mailto:' + encodeURIComponent(contacts.email).replace('%40', '@')}>{contacts.email}</a> :
        <button className="secondary" type="button" disabled={pending} onClick={() => show('email')}>Lihat email</button>)}
      {promotion.whatsappAvailable && (contacts.whatsapp ?
        <a className="secondary" target="_blank" rel="noreferrer"
          href={'https://wa.me/' + contacts.whatsapp.replace(/^\+/, '') + '?text=' + encodeURIComponent(whatsappMessage)}>
          {contacts.whatsapp} · Buka WhatsApp</a> :
        <button className="secondary" type="button" disabled={pending} onClick={() => show('whatsapp')}>Lihat nomor WhatsApp</button>)}
    </div>
    {error && <p className="error" role="alert">{error}</p>}
  </section>;
}

function PromotionDetails({ promotion }) {
  const fields = promotion.details ?? {};
  const currency = value => value != null ? new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR',
    maximumFractionDigits: 0 }).format(value) : '';
  const values = [
    ['Lokasi penempatan', fields.preferredCities?.map(location => location.name).join(' · ')],
    ['Pilihan penempatan', [fields.relocate && 'Bersedia luar kota', fields.liveIn && 'Bersedia tinggal dalam'].filter(Boolean).join(' · ')],
    ['Pengalaman', optionLabel(experienceOptions, fields.experience)],
    ['Pendidikan terakhir', optionLabel(educationOptions, fields.education)],
    ['Ekspektasi gaji', [[currency(fields.salaryMin), currency(fields.salaryMax)].filter(Boolean).join(' – '),
      fields.negotiable && 'Negosiasi / sesuai UMR'].filter(Boolean).join(' · ')],
    ['Keahlian', promotion.skills?.join(' · ')],
    ['Usia', fields.age ? fields.age + ' tahun' : ''],
    ['Jenis kelamin', optionLabel(genderOptions, fields.gender)],
    ['Mulai kerja', optionLabel(availabilityOptions, fields.availability)]
  ].filter(([, value]) => value);
  return values.length > 0 && <dl className="promotion-details">{values.map(([label, value]) =>
    <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}

function OwnerAdDetails({ promotion }) {
  const own = promotion.ownerDetails;
  const values = [
    ['Email', own.email],
    ['WhatsApp', own.whatsapp],
    ['Tanggal input', own.createdAt && wibDate(own.createdAt)],
    ['Mulai tayang', own.publishedAt && wibDate(own.publishedAt)]
  ].filter(([, value]) => value);
  const contact = [
    promotion.chatAllowed && 'Chat Lowongan1',
    own.email && 'Email',
    own.whatsapp && own.whatsappVisible && 'WhatsApp'
  ].filter(Boolean);

  return <section aria-label="Data iklan saya">
    <h2>Data Iklan Saya</h2>
    <dl className="promotion-details">
      {values.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      <div><dt>Kontak yang dibagikan</dt><dd>{contact.join(', ') || 'Belum ada'}</dd></div>
    </dl>
    <div className="account-actions">
      <a className="secondary" href={promotionManagePath + '/' + promotion.code}>Edit Iklan Saya</a>
      {own.sharesCv && <a className="secondary" href={ownApi + '/cv/download'}>Unduh CV Saya</a>}
    </div>
  </section>;
}

export function PromotionDetail({ slug, user, onSignIn, onRegister, checkingSession }) {
  const signedIn = user?.role === 'job_seeker' || user?.role === 'employer';
  const endpoint = signedIn ? '/api/auth/promotion-view' : publicApi;
  const result = useLocationList(checkingSession ? '' : endpoint + '/' + encodeURIComponent(slug), 'promotion');
  const promotion = result?.items;
  useEffect(() => {
    document.title = (promotion?.headline ? promotion.headline + ' | ' : '') + 'Cari Kerja | Lowongan1';
  }, [promotion]);
  return <main className="container promotion-page">
    <a className="dashboard-back" href={directoryPath}>← Daftar Cari Kerja</a>
    {promotion ? <article className="dashboard-panel promotion-profile">
      <PromotionIdentity promotion={promotion} />
      {promotion.category && <nav className="categories job-taxonomy" aria-label="Kategori dan subkategori Cari Kerja">
        <a href={promotionTaxonomyHref(promotion.category)}>{promotion.category}</a>
        {promotion.subcategoryId && <a href={promotionTaxonomyHref(promotion.category, promotion.subcategoryId)}>
          {promotion.subcategory}
        </a>}
      </nav>}
      <section aria-label="Isi iklan">
        {promotion.summary && <>
          <h2>Ringkasan Diri dan Pengalaman</h2>
          <JobContent blocks={promotion.summaryBlocks} text={promotion.summary} />
        </>}
        <PromotionDetails promotion={promotion} />
      </section>
      {promotion.ownerDetails ? <>
        <OwnerAdDetails promotion={promotion} />
        <OwnerPromotionChats promotionCode={promotion.code} />
      </> : <>
        {promotion.maskedEmail && <p>Email {promotion.maskedEmail}</p>}
        {promotion.maskedWhatsApp && <p>WhatsApp {promotion.maskedWhatsApp}</p>}
        {!checkingSession && user?.role !== 'employer' &&
          <p>Pemberi kerja dengan akun aktif dapat melihat nama lengkap dan kontak yang dibagikan setelah login.</p>}
        <PromotionContact key={slug + '/' + user?.email} promotion={promotion} user={user} onSignIn={onSignIn}
          onRegister={onRegister} checkingSession={checkingSession} />
      </>}
    </article> : <p role={result?.error ? 'alert' : 'status'}>{result?.error || 'Memuat iklan…'}</p>}
  </main>;
}
