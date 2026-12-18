import React, { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useLocationList } from '../../shared/LocationRegion.jsx';
import { JobCard } from './JobDetails.jsx';

export default function CompanyJobsPage({ reference, saved, onSave }) {
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const result = useLocationList('/api/jobs/company/' + encodeURIComponent(reference) + '?page=' + page + '&retry=' + retry, null);
  const listing = result?.items;

  useEffect(() => {
    if (listing) document.title = listing.title;
  }, [listing]);

  return <main className="container job-detail company-jobs-page">
    <a className="job-back" href="/#lowongan"><ArrowLeft size={17} /> Jelajahi lowongan</a>
    <h1>{listing ? 'Lowongan di ' + listing.name : 'Lowongan Pemberi Kerja'}</h1>
    {!result && <p role="status">Memuat lowongan…</p>}
    {result?.error && <div className="empty">
      <p role="alert">{result.error}</p>
      <button className="secondary" type="button" onClick={() => setRetry(value => value + 1)}>Coba lagi</button>
    </div>}
    {listing && (listing.jobs.length > 0 ? <div className="job-list">
      {listing.jobs.map(job => <JobCard key={job.id} job={job} saved={saved.includes(job.id)}
        onSave={() => onSave(job.id)} linkCompany={false} />)}
    </div> : <p className="empty">Belum ada lowongan aktif di halaman ini.</p>)}
    {(page > 1 || listing?.next) && <nav className="account-actions promotion-pagination" aria-label="Halaman lowongan">
      <button className="secondary" type="button" disabled={page === 1} onClick={() => setPage(value => value - 1)}>Sebelumnya</button>
      <span>Halaman {page}</span>
      <button className="secondary" type="button" disabled={!listing?.next || page === 10000}
        onClick={() => setPage(value => value + 1)}>Berikutnya</button>
    </nav>}
  </main>;
}
