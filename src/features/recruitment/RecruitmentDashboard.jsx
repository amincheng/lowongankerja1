import React, { useEffect, useState } from 'react';
import { requestJson } from '../../shared/http.js';
import { canUseCompany } from '../../shared/permissions.jsx';
import { educationLabels, genderLabels, SelectOptions } from './fields.jsx';
import { useLocationList } from '../../shared/LocationRegion.jsx';
import CandidateDetails from './CandidateDetails.jsx';

const reviewLabels = {
  new: 'Baru', reviewing: 'Sedang ditinjau', shortlisted: 'Daftar pendek',
  interview: 'Wawancara', accepted: 'Diterima', rejected: 'Ditolak'
};

const dateFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Jakarta' });

function usePage(path) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    setResult(null);
    setError('');
    if (!path) return;
    const controller = new AbortController();
    requestJson(path, { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setResult(data); })
      .catch(error => { if (!controller.signal.aborted) setError(error.message); });
    return () => controller.abort();
  }, [path]);
  return [result, error];
}

function Pagination({ cursor, next, setCursor }) {
  return <div className="account-actions">
    {cursor && <button className="secondary" onClick={() => setCursor(null)}>Halaman Pertama</button>}
    {next && <button className="secondary" onClick={() => setCursor(next)}>Berikutnya</button>}
  </div>;
}

function SuitableButton({ candidate, disabled, onChange }) {
  return <button className="secondary" type="button" disabled={disabled}
    aria-pressed={candidate.markedSuitable ?? false} aria-label={'Tandai cocok untuk ' + candidate.name}
    onClick={() => onChange(candidate.id, !candidate.markedSuitable)}>
    {candidate.markedSuitable ? 'Ditandai cocok' : 'Tandai cocok'}
  </button>;
}

export function ApplicationHistory() {
  const [cursor, setCursor] = useState(null);
  const [data, error] = usePage('/api/auth/recruitment/my-applications' + (cursor ? '?before=' + cursor : ''));
  return <section className="dashboard-panel">
    <h2>Lamaran Saya</h2>
    {data?.entries.length ? <ul className="company-list">
      {data.entries.map(item => <li key={item.id}>
        <div><strong>{item.title}</strong><p>{item.company}</p></div>
        <time dateTime={item.createdAt}>{dateFormat.format(new Date(item.createdAt))}</time>
      </li>)}
    </ul> : data && <p>Belum ada lamaran yang dikirim lewat Lowongan1.</p>}
    {!data && !error && <p role="status">Memuat lamaran…</p>}
    {error && <p role="alert">{error}</p>}
    <Pagination cursor={cursor} setCursor={setCursor} next={data?.next} />
  </section>;
}

export function HiringInbox() {
  const [jobSearch, setJobSearch] = useState('');
  const [jobQuery, setJobQuery] = useState('');
  const [jobCursor, setJobCursor] = useState(null);
  const [jobId, setJobId] = useState('');
  const [match, setMatch] = useState(false);
  const [marked, setMarked] = useState(false);
  const [location, setLocation] = useState('');
  const [cursor, setCursor] = useState(null);
  const [status, setStatus] = useState('');
  const [revision, setRevision] = useState(0);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const jobParams = new URLSearchParams({ q: jobQuery });
  if (jobCursor) jobParams.set('before', jobCursor);
  const [jobPage, jobError] = usePage('/api/auth/employer/recruitment/jobs?' + jobParams);
  const params = new URLSearchParams();
  if (match) params.set('match', 'yes');
  if (marked) params.set('marked', 'yes');
  if (location) params.set('location', location);
  if (cursor) params.set('before', cursor);
  if (status) params.set('status', status);
  params.set('refresh', revision);
  const [data, error] = usePage(jobId ? '/api/auth/employer/jobs/' + jobId + '/applications?' + params : null);
  const placement = data?.placements ?? [];

  async function updateApplication(id, action, values, success) {
    setSaving(true);
    setFeedback(null);
    try {
      await requestJson('/api/auth/employer/jobs/' + jobId + '/applications/' + id + '/' + action, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values)
      });
      if (action === 'suitable' && marked) setCursor(null);
      setRevision(previous => previous + 1);
      setFeedback({ success });
    } catch (error) {
      setFeedback({ error: error.message });
    } finally {
      setSaving(false);
    }
  }

  return <section className="dashboard-panel">
    <h2>Kelola Lamaran Kerja</h2>
    <form className="application" onSubmit={event => {
      event.preventDefault();
      setJobQuery(jobSearch);
      setJobCursor(null);
    }}>
      <label>Cari lowongan<input type="search" value={jobSearch} maxLength={120}
        onChange={event => setJobSearch(event.target.value)} /></label>
      <button className="secondary">Cari lowongan</button>
    </form>
    <div className="application">
      <div className="form-columns">
        <label>Lowongan<select value={jobId} disabled={saving} onChange={event => {
          setJobId(event.target.value);
          setMatch(false);
          setMarked(false);
          setStatus('');
          setFeedback(null);
          setLocation('');
          setCursor(null);
        }}>
          <option value="">Pilih lowongan</option>
          {jobId && !jobPage?.entries.some(job => String(job.id) === jobId) &&
            <option value={jobId}>{data?.title ?? 'Lowongan terpilih'}</option>}
          {jobPage?.entries.map(job => (
            <option key={job.id} value={job.id}>{job.title} · {job.company}</option>
          ))}
        </select></label>
        {jobId && <label>Lokasi penempatan<select value={location} onChange={event => {
          setLocation(event.target.value);
          setCursor(null);
        }}>
          <option value="">Semua lokasi</option>
          {location && !placement.length && <option value={location}>Lokasi terpilih</option>}
          {placement.map(place => <option key={place.id} value={place.id}>{place.name}</option>)}
        </select></label>}
        {jobId && <label>Status lamaran<select value={status} onChange={event => {
          setStatus(event.target.value);
          setCursor(null);
        }}>
          <option value="">Semua status</option>
          {Object.entries(reviewLabels).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
        </select></label>}
      </div>
      {jobId && <label className="recruitment-checkbox"><input type="checkbox" checked={match} onChange={event => {
        setMatch(event.target.checked);
        setCursor(null);
      }} /> Hanya kandidat yang memenuhi persyaratan lowongan</label>}
      {jobId && <label className="recruitment-checkbox"><input type="checkbox" checked={marked} onChange={event => {
        setMarked(event.target.checked);
        setCursor(null);
      }} /> Hanya kandidat yang ditandai cocok</label>}
    </div>
    <div className="account-actions">
      {jobCursor && <button className="secondary" onClick={() => setJobCursor(null)}>Lowongan Terbaru</button>}
      {jobPage?.next && <button className="secondary" onClick={() => setJobCursor(jobPage.next)}>Lowongan Berikutnya</button>}
    </div>
    {data?.entries.length ? <ul className="company-list">
      {data.entries.map(item => <li key={item.id}>
        <div>
          <strong>{item.name}</strong>
          <p>{item.email} · {dateFormat.format(new Date(item.createdAt))}</p>
          <p>{[item.placement, item.gender && genderLabels[item.gender], item.age != null && item.age + ' tahun',
            item.education && educationLabels[item.education], item.experienceMonths != null &&
              item.experienceMonths + ' bulan pengalaman'].filter(Boolean).join(' · ')}</p>
          {item.skills.length > 0 && <p>{item.skills.join(', ')}</p>}
          <p className="recruitment-message">{item.message}</p>
          {item.portfolio && <a href={item.portfolio} target="_blank" rel="noreferrer">Portofolio</a>}
          {item.hasCv && <p><a href={'/api/auth/employer/recruitment/applications/' + item.id + '/cv'}>Unduh CV PDF</a></p>}
          <p>{item.matches ? 'Memenuhi kriteria' : 'Data belum memenuhi semua kriteria'}</p>
        </div>
        <div className="company-list-actions">
          <SuitableButton candidate={item} disabled={saving} onChange={(id, marked) =>
            updateApplication(id, 'suitable', { marked }, marked ? 'Kandidat ditandai cocok.' : 'Penanda kandidat dihapus.')} />
          <label>Status untuk {item.name}
            <select value={item.status ?? 'new'} disabled={saving} onChange={event =>
              updateApplication(item.id, 'status', { status: event.target.value }, 'Status lamaran disimpan.')}>
              {Object.entries(reviewLabels).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
            </select>
          </label>
        </div>
      </li>)}
    </ul> : data && <p>Belum ada lamaran yang cocok.</p>}
    {jobId && !data && !error && <p role="status">Memuat kandidat…</p>}
    {feedback?.success && <p role="status">{feedback.success}</p>}
    {feedback?.error && <p className="error" role="alert">{feedback.error}</p>}
    {(error || jobError) && <p role="alert">{error || jobError}</p>}
    <Pagination cursor={cursor} setCursor={setCursor} next={data?.next} />
  </section>;
}

export function CandidateDirectory({ companies, onChat }) {
  const [filters, setFilters] = useState({});
  const [revision, setRevision] = useState(0);
  const [companyId, setCompanyId] = useState('');
  const [jobQuery, setJobQuery] = useState('');
  const [jobId, setJobId] = useState('');
  const [skillChoice, setSkillChoice] = useState('');
  const [selectedSkills, setSelectedSkills] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [detail, setDetail] = useState(null);
  const [pending, setPending] = useState(false);
  const [sendError, setSendError] = useState('');
  const available = companies.filter(company => canUseCompany(company, 'manage_recruitment'));
  const params = new URLSearchParams({ ...filters, companyId, revision });
  if (cursor) params.set('before', cursor);
  const [data, error] = usePage(companyId ? '/api/auth/employer/recruitment/candidates?' + params : null);
  const jobs = useLocationList(companyId ? '/api/auth/employer/recruitment/jobs?' + new URLSearchParams({ companyId, q: jobQuery }) : '', 'entries');
  const catalog = useLocationList(companyId ? '/api/jobs/skills' : '', 'skills');
  if (!available.length) return null;

  async function start(seekerId) {
    setPending(true);
    setSendError('');
    try {
      const { id } = await requestJson('/api/auth/recruitment/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ seekerId, companyId: Number(companyId) })
      });
      onChat(id);
    } catch (error) {
      setSendError(error.message);
    } finally {
      setPending(false);
    }
  }

  async function markCandidate(seekerId, marked) {
    setPending(true);
    setSendError('');
    try {
      await requestJson('/api/auth/employer/recruitment/candidates/' + seekerId + '/suitable', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ companyId: Number(companyId), marked })
      });
      if (filters.marked) setCursor(null);
      setRevision(previous => previous + 1);
    } catch (error) {
      setSendError(error.message);
    } finally {
      setPending(false);
    }
  }

  return <section className="dashboard-panel">
    <h2>Cari Kandidat</h2>
    <form className="application" onSubmit={event => {
      event.preventDefault();
      const values = Object.fromEntries(new FormData(event.currentTarget));
      setFilters({ ...values, jobId, skills: selectedSkills.join(',') });
      setCursor(null);
      setRevision(value => value + 1);
    }}>
      <div className="form-columns">
        <label>Perusahaan<select value={companyId} disabled={pending} onChange={event => {
          setCompanyId(event.target.value);
          setCursor(null);
          setJobId('');
          setJobQuery('');
          setFilters(previous => ({ ...previous, jobId: '' }));
        }}>
          <option value="">Pilih perusahaan</option>
          {available.map(company => <option key={company.id} value={company.id}>{company.name}</option>)}
        </select></label>
        <label>Kata kunci<input name="q" type="search" maxLength={120} placeholder="Nama, skill, jabatan, atau perusahaan sebelumnya" /></label>
        <label>Domisili<input name="location" type="search" maxLength={120} /></label>
        <label>Pendidikan minimum<select name="education"><SelectOptions labels={educationLabels} empty="Semua pendidikan" /></select></label>
        <label>Pengalaman minimum (bulan)<input name="experience" type="number" min={0} max={960} /></label>
        <label>Cari nama lowongan<input type="search" maxLength={120} value={jobQuery}
          onChange={event => setJobQuery(event.target.value)} disabled={!companyId} /></label>
        <label>Cocokkan dengan lowongan<select value={jobId} disabled={!companyId} onChange={event => setJobId(event.target.value)}>
          <option value="">Gunakan filter yang dipilih</option>
          {jobId && !jobs?.items?.some(item => String(item.id) === jobId) && <option value={jobId}>Lowongan terpilih</option>}
          {jobs?.items?.map(item => <option value={item.id} key={item.id}>{item.title}</option>)}
        </select></label>
      </div>
      <div className="skill-picker">
        <select aria-label="Pilih skill wajib" value={skillChoice} onChange={event => setSkillChoice(event.target.value)}>
          <option value="">Pilih skill wajib</option>
          {catalog?.items?.filter(item => !selectedSkills.includes(String(item.id))).map(item =>
            <option value={item.id} key={item.id}>{item.name} · {item.group}</option>)}
        </select>
        <button className="secondary" type="button" disabled={!skillChoice || selectedSkills.length >= 30} onClick={() => {
          setSelectedSkills(previous => [...previous, skillChoice]);
          setSkillChoice('');
        }}>Tambah skill</button>
      </div>
      {selectedSkills.length > 0 && <div className="account-actions">{selectedSkills.map(id => (
        <button className="secondary" type="button" key={id}
          onClick={() => setSelectedSkills(previous => previous.filter(value => value !== id))}>
          {catalog?.items?.find(item => String(item.id) === id)?.name ?? 'Skill'} ×
        </button>
      ))}</div>}
      <label className="recruitment-checkbox"><input type="checkbox" name="marked" value="yes" /> Hanya kandidat yang ditandai cocok</label>
      <button className="secondary" disabled={!companyId}>Cari kandidat</button>
    </form>
    {data?.entries.length ? <ul className="company-list">
      {data.entries.map(item => <li key={item.id}>
        <div><strong>{item.name}</strong>
          <p>{[item.headline, item.location].filter(Boolean).join(' · ')}</p>
          {item.summary && <p>{item.summary}</p>}
          {item.skills.length > 0 && <p>{item.skills.join(', ')}</p>}
          <p>{[item.education && educationLabels[item.education], item.experienceMonths != null &&
            item.experienceMonths + ' bulan pengalaman'].filter(Boolean).join(' · ')}</p>
        </div>
        <div className="account-actions">
          <SuitableButton candidate={item} disabled={pending} onChange={markCandidate} />
          <button className="secondary" onClick={() => setDetail({ companyId, userId: item.id })}>Lihat profil</button>
          <button className="secondary" disabled={pending} onClick={() => start(item.id)}>Chat kandidat</button>
        </div>
      </li>)}
    </ul> : data && <p>Belum ada kandidat yang cocok.</p>}
    {companyId && !data && !error && <p role="status">Memuat kandidat…</p>}
    {(error || sendError || jobs?.error || catalog?.error) && <p role="alert">{error || sendError || jobs?.error || catalog?.error}</p>}
    <Pagination cursor={cursor} setCursor={setCursor} next={data?.next} />
    {detail && <CandidateDetails {...detail} onClose={() => setDetail(null)} onChat={onChat} />}
  </section>;
}
