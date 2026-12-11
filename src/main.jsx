import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ArrowDown, ArrowRight, ArrowUpRight, BarChart3, Bookmark, BriefcaseBusiness,
  Check, ChevronDown, Clock3, Code2, Globe2, MapPin, Megaphone, Search, Shapes, Users,
  Wallet, X
} from 'lucide-react';
import './style.css';

const categories = ['Semua', 'Teknologi', 'Desain', 'Pemasaran', 'Keuangan', 'Sumber Daya Manusia'];
const logos = { shapes: Shapes, code: Code2, megaphone: Megaphone, chart: BarChart3, wallet: Wallet, users: Users };
const initialFilters = { q: '', location: '', category: '', type: '', sort: 'newest' };

function readSaved() {
  try {
    const ids = JSON.parse(localStorage.getItem('karirkita-saved') || '[]');
    return Array.isArray(ids) ? ids : [];
  } catch {
    return [];
  }
}

function relativeDate(value) {
  const hours = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 3600000));
  if (hours === 0) return 'Baru saja';
  if (hours < 24) return hours + ' jam lalu';
  return Math.floor(hours / 24) + ' hari lalu';
}

function Brand() {
  return <img className="brand" src="/lowongankerja1-logo.png" alt="LowonganKerja1" width="920" height="143" />;
}

function CompanyLogo({ job }) {
  const Icon = logos[job.logo] || BriefcaseBusiness;
  return <div className={'company-logo ' + job.color}><Icon size={24} /></div>;
}

function JobCard({ job, saved, onSave, onOpen }) {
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

function JobDialog({ job, onClose }) {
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
      <p className="description">{job.description}</p>
      {success ? <p className="success" role="status"><Check size={18} />{success}</p> :
        applying ? (
          <form className="application" onSubmit={submit}>
            <h3>Kirim lamaran demo</h3>
            <p>Gunakan data contoh. Lamaran disimpan di database situs dan tidak dikirim ke perusahaan.</p>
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

function App() {
  const [filters, setFilters] = useState(initialFilters);
  const [query, setQuery] = useState('');
  const [location, setLocation] = useState('');
  const [jobs, setJobs] = useState([]);
  const [saved, setSaved] = useState(readSaved);
  const [view, setView] = useState('all');
  const [activeJob, setActiveJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const results = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams(view === 'all' ? filters : { sort: filters.sort });
    setLoading(true);
    setError(false);
    fetch('/api/jobs?' + params, { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then(data => { setJobs(data); setLoading(false); })
      .catch(() => {
        if (!controller.signal.aborted) { setError(true); setLoading(false); }
      });
    return () => controller.abort();
  }, [filters, view, retry]);

  function updateFilters(values) {
    setFilters(previous => ({ ...previous, ...values }));
  }

  function toggleSave(id) {
    const next = saved.includes(id) ? saved.filter(value => value !== id) : [...saved, id];
    setSaved(next);
    try {
      localStorage.setItem('karirkita-saved', JSON.stringify(next));
    } catch {
      // The current session can still use its saved jobs.
    }
  }

  function goToResults(nextView) {
    setView(nextView);
    results.current.scrollIntoView({ behavior: 'smooth' });
  }

  function search(event) {
    event.preventDefault();
    updateFilters({ q: query, location });
    goToResults('all');
  }

  function clearSearch() {
    setQuery('');
    setLocation('');
    setFilters(initialFilters);
  }

  const visibleJobs = view === 'saved' ? jobs.filter(job => saved.includes(job.id)) : jobs;
  const hasFilters = filters.q || filters.location || filters.category || filters.type;

  return (
    <>
      <header className="header">
        <div className="container header-inner">
          <a href="#" className="home" aria-label="LowonganKerja1, beranda" onClick={() => setView('all')}><Brand /></a>
          <nav aria-label="Navigasi utama">
            <button className={view === 'all' ? 'current' : ''} onClick={() => goToResults('all')}>Jelajahi Lowongan</button>
          </nav>
          <button className={'saved-button' + (view === 'saved' ? ' current' : '')} onClick={() => goToResults('saved')}>
            <Bookmark size={17} /> <span>Tersimpan</span>{saved.length > 0 && <span className="saved-count">{saved.length}</span>}
          </button>
        </div>
      </header>
      <main>
        <section className="hero">
          <div className="hero-pattern" aria-hidden="true" />
          <div className="container hero-inner">
            <h1>Temukan pekerjaan<br />yang <em>klik</em> denganmu<span>.</span></h1>
            <p>Cari peluang kerja berdasarkan posisi, lokasi, atau cara kerja yang kamu inginkan.</p>
            <form className="search" onSubmit={search}>
              <label><Search size={20} /><input aria-label="Posisi atau perusahaan" placeholder="Posisi atau perusahaan" value={query} maxLength={120} onChange={event => setQuery(event.target.value)} /></label>
              <label><MapPin size={20} /><input aria-label="Kota atau remote" placeholder="Kota atau remote" value={location} maxLength={120} onChange={event => setLocation(event.target.value)} /></label>
              <button className="primary" type="submit">Cari lowongan <ArrowRight size={18} /></button>
            </form>
            <div className="quick-search">
              <span>Pencarian populer</span>
              {['Frontend', 'Desain', 'Remote'].map(term => (
                <button key={term} onClick={() => {
                  setQuery(term === 'Remote' ? '' : term);
                  setLocation(term === 'Remote' ? term : '');
                  setFilters({ ...initialFilters, q: term === 'Remote' ? '' : term, location: term === 'Remote' ? term : '' });
                  goToResults('all');
                }}>{term}<ArrowUpRight size={12} /></button>
              ))}
            </div>
          </div>
        </section>
        <section className="container listing" ref={results} aria-labelledby="listing-title">
          <div className="listing-heading">
            <div>
              <h2 id="listing-title">{view === 'saved' ? 'Lowongan tersimpan' : 'Jelajahi lowongan'}</h2>
              <p aria-live="polite">{loading ? 'Memuat lowongan…' : error ? 'Lowongan belum bisa dimuat.' : visibleJobs.length + ' lowongan' + (view === 'saved' ? ' tersimpan' : ' ditemukan · Data demo')}</p>
            </div>
            <label className="select sort"><ArrowDown size={15} /><select aria-label="Urutkan lowongan" value={filters.sort} onChange={event => updateFilters({ sort: event.target.value })}><option value="newest">Terbaru</option><option value="oldest">Terlama</option></select><ChevronDown size={14} /></label>
          </div>
          {view === 'all' && (
            <div className="filter-bar">
              <div className="categories" aria-label="Kategori lowongan">
                {categories.map((category, index) => {
                  const value = index === 0 ? '' : category;
                  return <button key={category} className={filters.category === value ? 'selected' : ''} aria-pressed={filters.category === value} onClick={() => updateFilters({ category: value })}>{category}</button>;
                })}
              </div>
              <label className="select"><select aria-label="Tipe pekerjaan" value={filters.type} onChange={event => updateFilters({ type: event.target.value })}><option value="">Semua tipe</option><option>Penuh waktu</option><option>Kontrak</option><option>Magang</option></select><ChevronDown size={14} /></label>
            </div>
          )}
          <div className="job-list" aria-busy={loading}>
            {loading ? <div className="empty"><BriefcaseBusiness size={26} /><p>Memuat daftar lowongan…</p></div> :
              error ? <div className="empty"><p>Pastikan server dan database berjalan.</p><button onClick={() => setRetry(previous => previous + 1)}>Coba lagi</button></div> :
              visibleJobs.length === 0 ? <div className="empty"><Search size={26} /><p>{view === 'saved' ? 'Belum ada lowongan tersimpan.' : 'Belum ada lowongan yang cocok.'}</p>{view === 'all' && hasFilters && <button onClick={clearSearch}>Atur ulang pencarian</button>}</div> :
                visibleJobs.map(job => <JobCard job={job} key={job.id} saved={saved.includes(job.id)} onSave={() => toggleSave(job.id)} onOpen={() => setActiveJob(job)} />)}
          </div>
        </section>
      </main>
      <footer className="footer"><div className="container footer-inner"><Brand /><span><Globe2 size={16} /> Bahasa Indonesia</span></div></footer>
      {activeJob && <JobDialog job={activeJob} onClose={() => setActiveJob(null)} />}
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
