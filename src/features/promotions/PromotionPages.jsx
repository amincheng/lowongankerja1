import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ArrowRight, MapPin, X } from 'lucide-react';
import { requestJson } from '../../shared/http.js';
import { useLocationList } from '../../shared/LocationRegion.jsx';
import { canUseCompany } from '../../shared/permissions.jsx';
import { accessStatuses, contactApi, PromotionAccessInbox, scopes } from './PromotionAccess.jsx';
import CandidatePortrait from '../storage/CandidatePortrait.jsx';
import PromotionSignup from './PromotionSignup.jsx';
import { SkillPicker } from '../recruitment/fields.jsx';
import {
  availabilityOptions, directoryPath, educationOptions, experienceOptions, genderOptions, jsonOptions, OptionField,
  optionLabel, ownApi, promotionEditorPath, promotionStatuses, publicApi, RegionField, TaxonomyFields, usePromotionCatalog
} from './PromotionFields.jsx';

export { promotionEditorPath };
const PromotionForm = lazy(() => import('./PromotionForm.jsx'));

function PromotionIdentity({ promotion, linked = false }) {
  return <div className="promotion-identity">
    <CandidatePortrait photoUrl={promotion.photoUrl} />
    <div>
      {linked ? <h3><a href={directoryPath + '/' + promotion.code}>{promotion.headline}</a></h3> : <h1>{promotion.headline}</h1>}
      <p>{promotion.displayName}</p>
      <p className="promotion-location"><MapPin size={15} aria-hidden="true" />{promotion.location}</p>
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
      <summary>Filter lanjutan</summary>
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
          onSkillsChange={ids => update('skillIds', ids)} searchLabel="Cari keahlian" selectLabel="Pilih keahlian" limit={20} />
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

function OwnAdForm() {
  const [selected, setSelected] = useState(null);
  const [revision, setRevision] = useState(0);
  const [before, setBefore] = useState(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const newCode = useRef(null);
  const data = useLocationList(ownApi + (selected ? '?ad=' + selected : ''), null);
  const listing = useLocationList(ownApi + '/ads?' + new URLSearchParams({ revision, ...(before && { before }) }), null);
  const refresh = () => setRevision(value => value + 1);

  async function add() {
    setPending(true);
    setError('');
    try {
      newCode.current ??= crypto.randomUUID();
      const { code } = await requestJson(ownApi + '/ads', jsonOptions('POST', { code: newCode.current }));
      newCode.current = null;
      setBefore(null);
      setSelected(code);
      refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  }

  return <>
    <section className="dashboard-panel">
      <h3>Iklan Cari Kerja saya</h3>
      <p>Pilih iklan untuk mengedit isi atau melihat status pembayarannya.</p>
      <div className="account-actions">
        <button className="secondary" type="button" onClick={add} disabled={pending}>Buat iklan baru</button>
        {before && <button className="secondary" type="button" onClick={() => setBefore(null)}>Halaman pertama</button>}
        {listing?.items?.next && <button className="secondary" type="button" onClick={() => setBefore(listing.items.next)}>Berikutnya</button>}
      </div>
      {listing?.items?.ads.length > 0 && <ul className="company-list">{listing.items.ads.map(ad => <li key={ad.code}>
        <div><strong>{ad.headline || 'Draf tanpa judul'}</strong><p>{promotionStatuses[ad.status]}</p></div>
        <button className="secondary" type="button" aria-pressed={ad.code === (selected ?? data?.items?.promotion?.code)}
          onClick={() => setSelected(ad.code)}>Buka iklan</button>
      </li>)}</ul>}
      {(error || listing?.error) && <p role="alert">{error || listing.error}</p>}
    </section>
    {data?.items ? <Suspense fallback={<p role="status">Memuat formulir…</p>}>
      <PromotionForm key={selected ?? 'default'} initial={data.items} onChanged={refresh} />
    </Suspense> : <p role={data?.error ? 'alert' : 'status'}>{data?.error || 'Memuat iklan…'}</p>}
  </>;
}

function SeekerEditor() {
  const [open, setOpen] = useState(true);
  return <>
    <button className="primary" type="button" onClick={() => setOpen(true)}>Buka formulir Cari Kerja</button>
    {open && <FullscreenEditor onClose={() => setOpen(false)} />}
    <PromotionAccessInbox />
  </>;
}

function FullscreenEditor({ onClose }) {
  const dialog = useRef(null);
  useEffect(() => { dialog.current.showModal(); }, []);
  return <dialog ref={dialog} className="job-posting-fullscreen promotion-fullscreen" onClose={onClose}
    aria-labelledby="promotion-form-title">
    <div className="dialog-heading">
      <h2 id="promotion-form-title">Pasang Iklan Cari Kerja</h2>
      <button className="save-icon" type="button" onClick={() => dialog.current.close()} aria-label="Tutup formulir Cari Kerja"><X size={20} /></button>
    </div>
    <OwnAdForm />
  </dialog>;
}

export function PromotionEditor({ user, checkingSession, onSignIn }) {
  useEffect(() => { document.title = 'Pasang Iklan Cari Kerja | Lowongan1'; }, []);
  return <main className="container promotion-page promotion-compose">
    <a className="dashboard-back" href={directoryPath}>← Daftar Cari Kerja</a>
    <h1>Pasang Iklan Cari Kerja</h1>
    <p>Tampilkan posisi yang Anda cari agar perekrut bisa menemukan dan menghubungi Anda.</p>
    {checkingSession ? <p role="status">Memeriksa akun…</p> : !user ?
      <PromotionSignup onSignIn={onSignIn} /> : user.role !== 'job_seeker' ?
      <><p>Gunakan akun pencari kerja untuk memasang iklan.</p>
        <button className="secondary" type="button" onClick={() => onSignIn()}>Ganti akun</button></> :
      <SeekerEditor key={user.email} />}
  </main>;
}

function PromotionContact({ promotion, user, onSignIn, onRegister, onChat, checkingSession }) {
  const [companyId, setCompanyId] = useState('');
  const employer = user?.role === 'employer';
  const companies = useLocationList(employer ? '/api/auth/employer/companies' : '', 'companies');
  const eligible = companies?.items?.filter(company => company.name && canUseCompany(company, 'manage_recruitment')) ?? [];
  const preferred = new URLSearchParams(window.location.search).get('perusahaan');
  const initial = eligible.find(company => String(company.id) === preferred) ?? (eligible.length === 1 ? eligible[0] : null);
  const selected = companyId || (initial ? String(initial.id) : '');
  if (checkingSession) return null;
  if (!user) return <div className="account-actions">
    <button className="primary" type="button" onClick={onSignIn}>Masuk sebagai pemberi kerja</button>
    <button className="secondary" type="button" onClick={onRegister}>Daftar sebagai pemberi kerja</button>
  </div>;
  if (!employer) return <p>Gunakan akun pemberi kerja untuk meminta akses kontak lengkap.</p>;

  return <div className="application">
    <label>Hubungi sebagai perusahaan
      <select value={selected} onChange={event => setCompanyId(event.target.value)} disabled={!eligible.length}>
        <option value="">Pilih perusahaan</option>
        {eligible.map(company => <option value={company.id} key={company.id}>{company.name}</option>)}
      </select>
    </label>
    {companies?.items && !eligible.length && <p>Akun Anda memerlukan keanggotaan perusahaan aktif dengan izin rekrutmen.</p>}
    {companies?.error && <p role="alert">{companies.error}</p>}
    {selected && <RecruiterActions key={selected} promotion={promotion} company={selected} onChat={onChat} />}
  </div>;
}

function RecruiterActions({ promotion, company, onChat }) {
  const path = contactApi + '/' + promotion.code;
  const [revision, setRevision] = useState(0);
  const [selection, setSelection] = useState({ details: false, whatsapp: false });
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [whatsapp, setWhatsApp] = useState(null);
  const [details, setDetails] = useState(null);
  const [offer, setOffer] = useState('');
  const state = useLocationList(path + '/access?companyId=' + company + '&refresh=' + revision, 'access');
  const access = state?.items;
  const options = Object.keys(scopes).filter(scope => scope !== 'whatsapp' || promotion.whatsappAvailable);
  const requested = scope => access && !access[scope] && selection[scope];

  async function fire(action) {
    setPending(true);
    setFeedback(null);
    try {
      const message = await action();
      if (message) setFeedback({ message });
    } catch (error) {
      setFeedback({ error: error.message });
    } finally {
      setPending(false);
    }
  }

  function ask(event) {
    event.preventDefault();
    fire(async () => {
      await requestJson(path + '/access', jsonOptions('POST', {
        companyId: Number(company), details: Boolean(requested('details')), whatsapp: Boolean(requested('whatsapp'))
      }));
      setSelection({ details: false, whatsapp: false });
      setRevision(value => value + 1);
      return 'Permintaan dikirim ke pencari kerja.';
    });
  }

  function chat(event) {
    event.preventDefault();
    fire(async () => {
      const { id } = await requestJson('/api/auth/recruitment/chat',
        jsonOptions('POST', { companyId: Number(company), promotionCode: promotion.code }));
      if (offer.trim()) {
        await requestJson('/api/auth/recruitment/chat/' + id + '/messages', jsonOptions('POST', { message: offer.trim() }));
      }
      onChat(id);
    });
  }

  function openDetails() {
    setDetails(null);
    fire(async () => {
      const result = await requestJson(path + '/details?companyId=' + company);
      setDetails(result.details);
    });
  }

  function openWhatsApp() {
    setWhatsApp(null);
    fire(async () => {
      const { number } = await requestJson(path + '/whatsapp', jsonOptions('POST', { companyId: Number(company) }));
      setWhatsApp(number);
    });
  }

  return <>
    <form className="application" onSubmit={ask}>
      <fieldset className="profile-fields" disabled={pending || !access}>
        <legend>Minta akses</legend>
        {!state && <p role="status">Memeriksa status akses…</p>}
        {state?.error && <p role="alert">{state.error}</p>}
        {options.map(scope => access?.[scope] ?
          <p key={scope}>{scopes[scope]} · {accessStatuses[access[scope]]}</p> :
          <label className="promotion-toggle" key={scope}><input type="checkbox" checked={selection[scope]}
            onChange={event => setSelection({ ...selection, [scope]: event.target.checked })} />{scopes[scope]}</label>)}
        <div className="account-actions">
          {options.some(scope => !access?.[scope]) && <button className="secondary" disabled={!options.some(requested)}>Kirim permintaan</button>}
          {options.some(scope => access?.[scope] === 'pending') && <button className="secondary" type="button"
            onClick={() => setRevision(value => value + 1)}>Perbarui status</button>}
        </div>
      </fieldset>
    </form>
    <div className="account-actions">
      {access?.details === 'approved' && <button className="secondary" type="button" disabled={pending} onClick={openDetails}>Buka detail kandidat</button>}
      {access?.whatsapp === 'approved' && <button className="secondary" type="button" disabled={pending} onClick={openWhatsApp}>Lihat nomor WhatsApp</button>}
    </div>
    {details && access?.details === 'approved' && <section className="dashboard-panel">
      <h2>Detail kandidat</h2>
      <p className="promotion-summary">{details.summary}</p>
      <PromotionDetails promotion={{ ...promotion, ...details }} />
      {details.contactEmail && promotion.emailAvailable && <a className="dashboard-link"
        href={'mailto:' + encodeURIComponent(details.contactEmail).replace('%40', '@')}>Hubungi lewat email</a>}
      {details.cvAvailable && <a className="secondary" href={path + '/cv?companyId=' + company}>Unduh CV PDF</a>}
    </section>}
    {whatsapp && access?.whatsapp === 'approved' && <a className="dashboard-link" target="_blank" rel="noreferrer"
      href={'https://wa.me/' + whatsapp.slice(1)}>{whatsapp} · Buka WhatsApp</a>}
    {promotion.chatAllowed && <form className="application" onSubmit={chat}>
      <label>Pesan atau tautan lowongan (opsional)
        <textarea rows={3} maxLength={2000} value={offer} onChange={event => setOffer(event.target.value)} />
      </label>
      <div className="account-actions"><button className="primary" disabled={pending}>Tawari kerja lewat chat</button></div>
    </form>}
    {feedback?.error && <p className="error" role="alert">{feedback.error}</p>}
    {feedback?.message && <p role="status">{feedback.message}</p>}
  </>;
}

function PromotionDetails({ promotion }) {
  const fields = promotion.details;
  const currency = value => value != null ? new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR',
    maximumFractionDigits: 0 }).format(value) : '';
  const values = [
    ['Nama lengkap', promotion.fullName],
    ['Domisili', promotion.location],
    ['Kategori', [promotion.category, promotion.subcategory].filter(Boolean).join(' · ')],
    ['Kota penempatan', fields.preferredCities?.map(city => city.name).join(' · ')],
    ['Pilihan penempatan', [fields.relocate && 'Bersedia luar kota', fields.liveIn && 'Bersedia tinggal dalam'].filter(Boolean).join(' · ')],
    ['Jenis kerja', fields.employmentTypes?.join(' · ')],
    ['Pengalaman', optionLabel(experienceOptions, fields.experience)],
    ['Pendidikan terakhir', optionLabel(educationOptions, fields.education)],
    ['Ekspektasi gaji', [[currency(fields.salaryMin), currency(fields.salaryMax)].filter(Boolean).join(' – '),
      fields.negotiable && 'Negosiasi / sesuai UMR'].filter(Boolean).join(' · ')],
    ['Keahlian', promotion.skills.join(' · ')],
    ['Usia', fields.age ? fields.age + ' tahun' : ''],
    ['Jenis kelamin', optionLabel(genderOptions, fields.gender)],
    ['Mulai kerja', optionLabel(availabilityOptions, fields.availability)]
  ].filter(([, value]) => value);
  return <>
    <dl className="promotion-details">{values.map(([label, value]) =>
      <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    {promotion.workHistory?.length > 0 && <>
      <h3>Riwayat kerja</h3>
      <ul className="company-list">{promotion.workHistory.map(item => <li key={item.id}><div>
        <strong>{item.title} · {item.company}</strong>
        <p>{item.startMonth} – {item.endMonth || 'Sekarang'}</p>
        {item.description && <p className="promotion-summary">{item.description}</p>}
      </div></li>)}</ul>
    </>}
  </>;
}

export function PromotionDetail({ code, user, onSignIn, onRegister, onChat, checkingSession }) {
  const result = useLocationList(publicApi + '/' + encodeURIComponent(code), 'promotion');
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
      {promotion.maskedEmail && <p>Email {promotion.maskedEmail}</p>}
      {promotion.maskedWhatsApp && <p>WhatsApp {promotion.maskedWhatsApp}</p>}
      <p>Pemberi kerja dapat meminta akses detail dan kontak lengkap untuk disetujui pencari kerja.</p>
      <PromotionContact key={code + '/' + user?.email} promotion={promotion} user={user} onSignIn={onSignIn}
        onRegister={onRegister} onChat={onChat} checkingSession={checkingSession} />
    </article> : <p role={result?.error ? 'alert' : 'status'}>{result?.error || 'Memuat iklan…'}</p>}
  </main>;
}
