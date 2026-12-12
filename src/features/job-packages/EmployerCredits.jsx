import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { requestJson } from '../../shared/http.js';
import { useLocationList } from '../../shared/LocationRegion.jsx';
import { canUseCompany } from '../../shared/permissions.jsx';

export const employerPackagesPath = '/api/auth/employer/job-packages';
const dateFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Jakarta' });
const idr = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
const sourceLabels = { default: 'Bawaan', paid: 'Berbayar', complimentary: 'Dari pengelola' };
const operationLabels = { publish: 'Terbit', renew: 'Perpanjang', premium: 'Upgrade Premium' };

export const creditLabel = option =>
  option.name + ' · ' + sourceLabels[option.source] + ' · ' +
  (option.remaining === null ? 'tanpa batas kuota' : option.remaining + ' tersisa') +
  (option.listingDays ? ' · ' + option.listingDays + ' hari tayang' : '') +
  (option.premiumDays ? ' · Premium ' + option.premiumDays + ' hari' : '');

export function UsageHistory({ entries }) {
  return entries.length ? <ul className="company-list">{entries.map(item => <li key={item.id}>
    <div><strong>{item.title}</strong><p>{operationLabels[item.operation]} · {item.packageName} · {sourceLabels[item.source]}</p></div>
    <time dateTime={item.usedAt}>{dateFormat.format(new Date(item.usedAt))}</time>
  </li>)}</ul> : <p>Belum ada pemakaian kuota tercatat.</p>;
}

export function CompanyCredits({ companies, revision }) {
  const available = companies.filter(company => canUseCompany(company, 'publish_jobs'));
  const [companyId, setCompanyId] = useState('');
  const [before, setBefore] = useState('');
  const selected = available.some(company => String(company.id) === companyId) ? companyId :
    (available.length === 1 ? String(available[0].id) : '');
  const catalog = useLocationList(available.length ? employerPackagesPath + '/catalog' : '', 'packages');
  const query = new URLSearchParams({ before, revision });
  const history = useLocationList(selected ? employerPackagesPath + '/companies/' + selected + '?' + query : '', null);
  const data = history?.items;

  if (!available.length) return null;
  return <section className="dashboard-panel">
    <h2>Paket dan kuota iklan</h2>
    <div className="application">
      <label>Perusahaan<select value={selected} onChange={event => {
        setCompanyId(event.target.value);
        setBefore('');
      }}>
        <option value="">Pilih perusahaan</option>
        {available.map(company => <option key={company.id} value={company.id}>{company.name}</option>)}
      </select></label>
    </div>
    {data && <>
      <h3>Kuota yang bisa digunakan</h3>
      {data.options.length ? <ul className="company-list">{data.options.map(option => <li key={option.key}>
        <div>{creditLabel(option)}{option.validUntil && <p>Berlaku sampai {dateFormat.format(new Date(Date.parse(option.validUntil) - 1))}</p>}</div>
      </li>)}</ul> : <p>Perusahaan ini belum memiliki kuota tersedia.</p>}
      <h3>Riwayat pemakaian</h3>
      <UsageHistory entries={data.usage} />
      <div className="account-actions">
        {before && <button className="secondary" onClick={() => setBefore('')}>Terbaru</button>}
        {data.next && <button className="secondary" onClick={() => setBefore(String(data.next))}>Berikutnya</button>}
      </div>
    </>}
    {catalog?.items?.length > 0 && <>
      <h3>Paket yang ditawarkan</h3>
      <ul className="company-list">{catalog.items.map(item => <li key={item.code}>
        <div><strong>{item.name}</strong><p>{item.listingDays ? 'Tayang ' + item.listingDays + ' hari' : 'Tayang tanpa batas waktu'}
          {item.premiumDays ? ' · Premium ' + item.premiumDays + ' hari' : ''}</p></div>
        <span>{item.price ? idr.format(item.price) + ' per iklan' : 'Gratis'}</span>
      </li>)}</ul>
      {catalog.items.some(item => item.price > 0) && <p>Hubungi pengelola untuk membeli paket.</p>}
    </>}
    {(history?.error || catalog?.error) && <p role="alert">{history?.error || catalog.error}</p>}
  </section>;
}

export function CreditActionDialog({ job, operation, onClose, onDone }) {
  const dialog = useRef(null);
  const requestKey = useRef(null);
  const options = useLocationList(employerPackagesPath + '/companies/' + job.companyId, null);
  const eligible = options?.items?.options.filter(option => operation !== 'premium' || option.kind === 'premium') ?? [];
  const [choice, setChoice] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { dialog.current.showModal(); }, []);

  async function apply(event) {
    event.preventDefault();
    setPending(true);
    setError('');
    requestKey.current ??= globalThis.crypto?.randomUUID?.() ?? null;
    try {
      await requestJson(employerPackagesPath + '/jobs/' + job.id, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ operation, packageChoice: choice, requestKey: requestKey.current })
      });
      onDone(operation === 'premium' ? 'Iklan ditingkatkan ke Premium.' : 'Masa tayang diperpanjang.');
      dialog.current?.close();
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }

  return <dialog ref={dialog} onClose={onClose} aria-labelledby="job-credit-title">
    <div className="dialog-heading">
      <h2 id="job-credit-title">{operation === 'premium' ? 'Upgrade ke Premium' : 'Perpanjang masa tayang'}</h2>
      <button className="save-icon" disabled={pending} onClick={() => dialog.current.close()} aria-label="Tutup"><X size={20} /></button>
    </div>
    <p>{job.title} · {job.company}</p>
    <form className="application" onSubmit={apply}>
      <label>Pilih paket<select required value={choice} onChange={event => setChoice(event.target.value)} disabled={pending || !eligible.length}>
        <option value="">Pilih dari kuota perusahaan</option>
        {eligible.map(option => <option key={option.key} value={option.key}>{creditLabel(option)}</option>)}
      </select></label>
      {options?.items && !eligible.length && <p>Belum ada kuota yang sesuai.</p>}
      {(error || options?.error) && <p role="alert">{error || options.error}</p>}
      <button className="primary" disabled={pending || !choice}>Gunakan satu kuota</button>
    </form>
  </dialog>;
}
