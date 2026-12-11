import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, BarChart3, Bookmark, BriefcaseBusiness, Check, Clock3, Code2, MapPin, Megaphone, Shapes, Users, Wallet, X } from 'lucide-react';

const logos = { shapes: Shapes, code: Code2, megaphone: Megaphone, chart: BarChart3, wallet: Wallet, users: Users };

function relativeDate(value) {
  const hours = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 3600000));
  if (hours === 0) return 'Baru saja';
  if (hours < 24) return hours + ' jam lalu';
  return Math.floor(hours / 24) + ' hari lalu';
}

function CompanyLogo({ job }) {
  const Icon = logos[job.logo] || BriefcaseBusiness;
  return <div className={'company-logo ' + job.color}><Icon size={24} /></div>;
}

export function JobCard({ job, saved, onSave, onOpen }) {
  return (
    <article className="job-card">
      <CompanyLogo job={job} />
      <div className="job-content">
        <h3><button onClick={onOpen}>{job.title}</button></h3>
        <p className="company-name">{job.company}<span className="dot" /><MapPin size={14} />{job.location}</p>
        <div className="tags"><span>{job.employment_type}</span><span>{job.arrangement}</span></div>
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

export function JobDialog({ job, onClose }) {
  const dialog = useRef(null);
  const [applying, setApplying] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    dialog.current.showModal();
  }, []);

  async function submit(event) {
    event.preventDefault();
    setSending(true);
    setError('');
    try {
      const response = await fetch('/api/jobs/' + encodeURIComponent(job.slug) + '/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget)))
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setSuccess(data.message);
    } catch (error) {
      setError(error instanceof TypeError ? 'Koneksi gagal. Coba kirim lagi.' : error.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="dialog-title">
      <div className="dialog-heading">
        <CompanyLogo job={job} />
        <button className="save-icon" onClick={() => dialog.current.close()} aria-label="Tutup detail"><X size={20} /></button>
      </div>
      <h2 id="dialog-title">{job.title}</h2>
      <p className="company-name">{job.company}<span className="dot" /><MapPin size={14} />{job.location}</p>
      <div className="tags"><span>{job.employment_type}</span><span>{job.arrangement}</span><span>{job.salary}</span></div>
      <p className="company-name">{[job.category, job.subcategory].filter(Boolean).join(' / ')}</p>
      <p className="description">{job.description}</p>
      {job.workLocations?.length > 0 && (
        <section className="job-company-profile">
          <h3>Lokasi kerja</h3>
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
          <h3>Lokasi kerja</h3>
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
          <h3>Tentang {job.company_profile.name}</h3>
          <p>{[job.company_profile.industry, job.company_profile.location].filter(Boolean).join(' · ')}</p>
          {job.company_profile.description && <p className="company-description">{job.company_profile.description}</p>}
          {job.company_profile.website && <a className="dashboard-link" href={job.company_profile.website} target="_blank" rel="noreferrer">Situs perusahaan</a>}
        </section>
      )}
      {success ? <p className="success" role="status"><Check size={18} />{success}</p> :
        applying ? (
          <form className="application" onSubmit={submit}>
            <h3>{job.demo ? 'Kirim lamaran demo' : 'Kirim lamaran'}</h3>
            {job.demo && <p>Gunakan data contoh. Lamaran disimpan di database situs dan tidak dikirim ke perusahaan.</p>}
            <label>Nama lengkap<input name="name" maxLength={120} required /></label>
            <label>Email<input name="email" type="email" maxLength={254} required /></label>
            <label>Tautan portofolio (opsional)<input name="portfolio" type="url" maxLength={500} placeholder="https://…" /></label>
            <label>Pesan lamaran<textarea name="message" rows={3} maxLength={3000} required /></label>
            {error && <p className="error" role="alert">{error}</p>}
            <button className="primary" disabled={sending}>{sending ? 'Mengirim…' : 'Kirim lamaran'}<ArrowRight size={17} /></button>
          </form>
        ) : <button className="primary" onClick={() => setApplying(true)}>Lamar sekarang <ArrowUpRight size={17} /></button>}
    </dialog>
  );
}
