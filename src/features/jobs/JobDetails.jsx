import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, BarChart3, Bookmark, BriefcaseBusiness, Check, Clock3, Code2, MapPin, Megaphone, Shapes, Users, Wallet } from 'lucide-react';
import { requestJson } from '../../shared/http.js';
import { educationLabels, genderLabels } from '../recruitment/fields.jsx';
import { useLocationList } from '../../shared/LocationRegion.jsx';
import { cvEndpoint } from '../storage/CandidateCvUpload.jsx';
import { jobPageHref } from '../../shared/pageTitles.js';

const logos = { shapes: Shapes, code: Code2, megaphone: Megaphone, chart: BarChart3, wallet: Wallet, users: Users };

function relativeDate(value) {
  const hours = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 3600000));
  if (hours === 0) return 'Baru saja';
  if (hours < 24) return hours + ' jam lalu';
  return Math.floor(hours / 24) + ' hari lalu';
}

function JobContent({ blocks, text }) {
  if (!blocks?.length) return <p className="description">{text}</p>;
  return <div className="job-content-blocks">
    {blocks.map(({ type, lines }, index) => {
      if (type === 'paragraph') return <React.Fragment key={index}>
        {lines.map((line, lineIndex) => <p key={lineIndex}>{line}</p>)}
      </React.Fragment>;
      const List = type === 'numbered' ? 'ol' : 'ul';
      return <List key={index}>{lines.map((line, lineIndex) => <li key={lineIndex}>{line}</li>)}</List>;
    })}
  </div>;
}

function CompanyLogo({ job }) {
  const Icon = logos[job.logo] || BriefcaseBusiness;
  const [unavailable, setUnavailable] = useState(null);
  return <div className={'company-logo ' + job.color}>
    {job.logoUrl && unavailable !== job.logoUrl
      ? <img src={job.logoUrl} alt="" onError={() => setUnavailable(job.logoUrl)} />
      : <Icon size={24} />}
  </div>;
}

export function JobCard({ job, saved, onSave, linkCompany = true }) {
  return (
    <article className="job-card">
      <CompanyLogo job={job} />
      <div className="job-content">
        <h3><a href={job.url}>{job.title}</a></h3>
        <p className="company-name">
          {linkCompany && job.companyUrl ? <a className="job-company-link" href={job.companyUrl}>{job.company}</a> : job.company}
          <span className="dot" /><MapPin size={14} />{job.location}
        </p>
        <div className="tags">{job.premium && <span className="premium-badge">Premium</span>}<span>{job.employment_type}</span><span>{job.arrangement}</span></div>
      </div>
      <div className="job-side">
        <div className="job-meta"><strong>{job.salary}</strong><span><Clock3 size={13} />{relativeDate(job.posted_at)}</span></div>
        <button className={'save-icon' + (saved ? ' is-saved' : '')} aria-pressed={saved} aria-label={'Simpan ' + job.title} onClick={onSave}>
          <Bookmark size={19} />
        </button>
      </div>
    </article>
  );
}

export function JobPage({ reference, user, checkingSession, onSignIn, onChat }) {
  const [job, setJob] = useState(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    requestJson('/api/jobs/detail/' + encodeURIComponent(reference), { signal: controller.signal })
      .then(({ job }) => {
        if (!controller.signal.aborted) {
          setJob(job);
          document.title = job.pageTitle;
        }
      })
      .catch(error => { if (!controller.signal.aborted) setError(error.message); });
    return () => controller.abort();
  }, [reference, retry]);

  return <main className="container job-detail">
    <a className="job-back" href="/#lowongan"><ArrowLeft size={17} /> Jelajahi lowongan</a>
    {job ? <JobDetails job={job} user={user} checkingSession={checkingSession} onSignIn={onSignIn} onChat={onChat} /> :
      error ? <div className="empty">
        <p role="alert">{error}</p>
        <button onClick={() => { setError(''); setRetry(value => value + 1); }}>Coba lagi</button>
      </div> : <p role="status">Memuat lowongan…</p>}
  </main>;
}

function JobDetails({ job, user, checkingSession, onSignIn, onChat }) {
  const [applying, setApplying] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [contact, setContact] = useState(null);
  const [contactPending, setContactPending] = useState(false);
  const seeker = user?.role === 'job_seeker';
  const cv = useLocationList(seeker && applying ? cvEndpoint : '', null);
  const options = job.applicationOptions ?? { system: true };
  const category = { name: job.category, slug: job.categorySlug };
  const subcategories = job.subcategoryTaxonomy ??
    (job.subcategories ?? [job.subcategory]).filter(Boolean).map(name => ({ name }));
  const requirements = job.requirements ?? { skills: [] };
  const criteria = [
    requirements.gender && genderLabels[requirements.gender],
    requirements.minAge && requirements.maxAge ? 'Usia ' + requirements.minAge + '–' + requirements.maxAge + ' tahun' :
      requirements.minAge ? 'Usia minimum ' + requirements.minAge + ' tahun' :
        requirements.maxAge && 'Usia maksimum ' + requirements.maxAge + ' tahun',
    requirements.education && 'Minimum ' + educationLabels[requirements.education],
    requirements.experience != null && 'Pengalaman minimum ' + requirements.experience + ' bulan',
    requirements.skills.length > 0 && 'Skill wajib ' + requirements.skills.join(', ')
  ].filter(Boolean);

  async function submit(event) {
    event.preventDefault();
    setSending(true);
    setError('');
    try {
      const form = Object.fromEntries(new FormData(event.currentTarget));
      const data = await requestJson('/api/auth/recruitment/jobs/' + encodeURIComponent(job.slug) + '/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, workLocationId: Number(form.workLocationId) || null, attachCv: form.attachCv === 'on' })
      });
      setSuccess(data.message);
    } catch (error) {
      setError(error instanceof TypeError ? 'Koneksi gagal. Coba kirim lagi.' : error.message);
    } finally {
      setSending(false);
    }
  }

  async function openContact(chat) {
    setContactPending(true);
    setError('');
    try {
      if (chat) {
        const { id } = await requestJson('/api/auth/recruitment/chat', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jobSlug: job.slug })
        });
        onChat(id);
      } else {
        setContact(await requestJson('/api/auth/recruitment/jobs/' + encodeURIComponent(job.slug) + '/contact'));
      }
    } catch (error) {
      setError(error.message);
    } finally {
      setContactPending(false);
    }
  }

  return (
    <article className="job-detail-card">
      <CompanyLogo job={job} />
      <h1>{job.title} <span className="job-code">({job.code})</span></h1>
      <p className="company-name">{job.company}<span className="dot" /><MapPin size={14} />{job.location}</p>
      {job.companyUrl && <a className="job-company-link job-company-openings" href={job.companyUrl}>
        Lihat semua lowongan dari {job.company} <ArrowRight size={16} aria-hidden="true" />
      </a>}
      <div className="tags">{job.premium && <span className="premium-badge">Premium</span>}
        <span>{job.employment_type}</span><span>{job.arrangement}</span><span>{job.salary}</span>
      </div>
      {category.name && <nav className="categories job-taxonomy" aria-label="Kategori dan subkategori lowongan">
        {category.slug ? <a href={jobPageHref(category)}>{category.name}</a> : <span>{category.name}</span>}
        {subcategories.map(item => category.slug && item.slug ?
          <a key={item.id ?? item.slug} href={jobPageHref(category, item)}>{item.name}</a> :
          <span key={item.id ?? item.name}>{item.name}</span>)}
      </nav>}
      {(job.opening || job.contentBlocks?.opening?.length > 0) &&
        <JobContent text={job.opening} blocks={job.contentBlocks?.opening} />}
      {(job.description || job.contentBlocks?.description?.length > 0) &&
        <JobContent text={job.description} blocks={job.contentBlocks?.description} />}
      {(job.requirementsText || job.contentBlocks?.requirements?.length > 0 || criteria.length > 0) && <section className="job-company-profile">
        <h2>Persyaratan kandidat</h2>
        {(job.requirementsText || job.contentBlocks?.requirements?.length > 0) &&
          <JobContent text={job.requirementsText} blocks={job.contentBlocks?.requirements} />}
        {criteria.length > 0 && <ul>{criteria.map(criterion => <li key={criterion}>{criterion}</li>)}</ul>}
      </section>}
      {job.workLocations?.length > 0 && (
        <section className="job-company-profile">
          <h2>Lokasi kerja</h2>
          <ul className="job-locations">
            {job.workLocations.map(location => <li key={location.id}>
              <strong>{[location.district, location.city, location.province].filter(Boolean).join(', ')}</strong>
              {location.address && <span>{location.address}</span>}
              {location.tags.length > 0 && <ul className="job-locations work-tag-list">
                {location.tags.map(tag => <li key={tag.id}>
                  <strong className="location-tag">{tag.label}</strong><span>{[tag.type, tag.address].filter(Boolean).join(' · ')}</span>
                </li>)}
              </ul>}
            </li>)}
          </ul>
        </section>
      )}
      {!job.workLocations?.length && job.locations?.length > 0 && (
        <section className="job-company-profile">
          <h2>Lokasi kerja</h2>
          <ul className="job-locations">
            {job.locations.map(location => <li key={location.id}>
              <strong className="location-tag">{location.label}</strong>
              <span>{[location.type, location.city, location.province].filter(Boolean).join(' · ')}</span>
              {location.address && <span>{location.address}</span>}
            </li>)}
          </ul>
        </section>
      )}
      {job.company_profile && (
        <section className="job-company-profile">
          <h2>Tentang {job.company_profile.name}</h2>
          <p>{[job.company_profile.employerType === 'individual' ? 'Perorangan' : '', job.company_profile.industry,
            job.company_profile.location].filter(Boolean).join(' · ')}</p>
          {job.contentBlocks?.companyProfile?.length > 0
            ? <JobContent blocks={job.contentBlocks.companyProfile} />
            : job.company_profile.description && <p className="company-description">{job.company_profile.description}</p>}
          {job.company_profile.website && <a className="dashboard-link" href={job.company_profile.website} target="_blank" rel="noreferrer">Situs perusahaan</a>}
        </section>
      )}
      {!user && !checkingSession && <button className="primary" onClick={onSignIn}>Masuk atau daftar untuk melamar</button>}
      {user && !seeker && <p>Masuk sebagai pencari kerja untuk melamar.</p>}
      {seeker && <>
        <div className="account-actions">
          {options.system && !applying && !success &&
            <button className="primary" onClick={() => setApplying(true)}>Lamar lewat Lowongan1 <ArrowUpRight size={17} /></button>}
          {options.chat && <button className="secondary" disabled={contactPending} onClick={() => openContact(true)}>Chat pemberi kerja</button>}
          {(job.hasApplicationInstructions || options.whatsapp || options.email) && !contact &&
            <button className="secondary" disabled={contactPending} onClick={() => openContact(false)}>
              {job.hasApplicationInstructions ? 'Lihat cara melamar' : 'Lihat kontak lamaran'}
            </button>}
          {contact?.whatsapp && <a className="secondary" href={'https://wa.me/' + contact.whatsapp} target="_blank" rel="noreferrer">WhatsApp</a>}
          {contact?.email && <a className="secondary" href={'mailto:' + encodeURIComponent(contact.email).replace('%40', '@')}>Kirim email lamaran</a>}
        </div>
        {contact?.instructions && <section className="job-company-profile">
          <h2>Cara melamar</h2>
          <p className="description">{contact.instructions}</p>
        </section>}
        {success ? <p className="success" role="status"><Check size={18} />{success}</p> : applying && (
          <form className="application" onSubmit={submit}>
            <h2>{job.demo ? 'Kirim lamaran demo' : 'Kirim lamaran'}</h2>
            {job.demo && <p>Gunakan data contoh. Lamaran disimpan di database situs dan tidak dikirim ke perusahaan.</p>}
            {!job.demo && <p>Jenis kelamin, umur, pendidikan, pengalaman, dan skill dari profil akan disertakan untuk penyaringan.</p>}
            <label>Nama lengkap<input name="name" maxLength={120} required /></label>
            <label>Email akun<input value={user.email} type="email" readOnly /></label>
            {cv?.items?.enabled && cv.items.document && <label className="recruitment-checkbox">
              <input type="checkbox" name="attachCv" /> Lampirkan {cv.items.document.filename}
            </label>}
            {job.workLocations?.length > 0 && <label>Lokasi penempatan yang diminati
              <select name="workLocationId">
                <option value="">Semua lokasi</option>
                {job.workLocations.map(place => <option key={place.id} value={place.id}>
                  {[place.district, place.city, place.province].filter(Boolean).join(', ')}
                </option>)}
              </select>
            </label>}
            <label>Tautan portofolio (opsional)<input name="portfolio" type="url" maxLength={500} placeholder="https://…" /></label>
            <label>Pesan lamaran<textarea name="message" rows={3} maxLength={3000} required /></label>
            <button className="primary" disabled={sending}>{sending ? 'Mengirim…' : 'Kirim lamaran'}<ArrowRight size={17} /></button>
          </form>
        )}
      </>}
      {error && <p className="error" role="alert">{error}</p>}
    </article>
  );
}
