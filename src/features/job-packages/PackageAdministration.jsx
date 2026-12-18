import React, { useState } from 'react';
import { requestJson } from '../../shared/http.js';
import { useLocationList } from '../../shared/LocationRegion.jsx';
import { creditLabel, UsageHistory } from './EmployerCredits.jsx';

const root = '/api/auth/admin/job-packages';
const types = { free: 'Gratis', paid: 'Berbayar', premium: 'Premium' };
const emptyPackage = { code: '', name: '', kind: 'paid', active: false, price: 0, listingDays: 30, premiumDays: 14, defaultQuota: null };
const asNumber = value => value ? Number(value) : null;
const idr = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
const dateFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Jakarta' });

function Pagination({ cursor, next, onChange }) {
  return <div className="account-actions">
    {cursor && <button className="secondary" onClick={() => onChange('')}>Terbaru</button>}
    {next && <button className="secondary" onClick={() => onChange(String(next))}>Berikutnya</button>}
  </div>;
}

export default function PackageAdministration() {
  const [revision, setRevision] = useState(0);
  const [selectedPackage, setSelectedPackage] = useState('');
  const [kind, setKind] = useState('paid');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [companyCursor, setCompanyCursor] = useState('');
  const [company, setCompany] = useState(null);
  const [grantCursor, setGrantCursor] = useState('');
  const [usageCursor, setUsageCursor] = useState('');
  const [source, setSource] = useState('complimentary');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const catalog = useLocationList(root + '/catalog?revision=' + revision, 'packages');
  const companies = useLocationList(root + '/companies?' + new URLSearchParams({ q: query, before: companyCursor }), null);
  const balanceParams = new URLSearchParams({ grantsBefore: grantCursor, before: usageCursor, revision });
  const endpoint = company ? root + '/companies/' + company.id : '';
  const companyData = useLocationList(endpoint ? endpoint + '?' + balanceParams : '', null);
  const data = companyData?.items;
  const selected = catalog?.items?.find(item => item.code === selectedPackage);
  const draft = selected ?? emptyPackage;
  const grantable = catalog?.items?.filter(item => source === 'paid' ?
    item.active && item.kind !== 'free' : item.active || item.kind === 'free') ?? [];
  const error = feedback?.error || catalog?.error || companies?.error || companyData?.error;

  async function save(url, method, body, message) {
    setBusy(true);
    setFeedback(null);
    try {
      const result = await requestJson(url, method === 'DELETE' ? { method } : {
        method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
      });
      setRevision(value => value + 1);
      setFeedback({ message });
      return result;
    } catch (error) {
      setFeedback({ error: error.message });
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function savePackage(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const result = await save(root + '/catalog' + (selected ? '/' + selected.code : ''), selected ? 'PUT' : 'POST', {
      code: selected?.code ?? fields.code, name: fields.name, kind,
      active: fields.active === 'on', price: kind === 'free' ? 0 : Number(fields.price),
      listingDays: asNumber(fields.listingDays), premiumDays: kind === 'premium' ? asNumber(fields.premiumDays) : null,
      defaultQuota: kind === 'free' ? asNumber(fields.defaultQuota) : null
    }, 'Paket tersimpan.');
    if (result) setSelectedPackage(result.code);
  }

  async function grant(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    const result = await save(endpoint + '/grants', 'POST', {
      code: fields.code, source, quantity: asNumber(fields.quantity), validThrough: fields.validThrough || null,
      amount: source === 'paid' ? asNumber(fields.amount) : null, reference: source === 'paid' ? fields.reference : null
    }, source === 'paid' ? 'Pembayaran manual tercatat dan kuota ditambahkan.' : 'Kuota gratis diberikan.');
    if (result) {
      form.reset();
      setGrantCursor('');
    }
  }

  async function removePackage() {
    if (!window.confirm('Hapus paket ' + selected.name + '?')) return;
    if (await save(root + '/catalog/' + selected.code, 'DELETE', null, 'Paket dihapus.')) {
      setSelectedPackage('');
      setKind('paid');
    }
  }

  return <section className="dashboard-panel">
    <h2>Master Paket dan Kuota Iklan</h2>
    <label className="select" aria-label="Pilih paket">
      <select aria-label="Pilih paket" value={selectedPackage} disabled={busy} onChange={event => {
        const item = catalog?.items?.find(entry => entry.code === event.target.value);
        setSelectedPackage(event.target.value);
        setKind(item?.kind ?? 'paid');
      }}>
        <option value="">Buat paket baru</option>
        {catalog?.items?.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
      </select>
    </label>
    <form key={JSON.stringify(selected ?? selectedPackage)} className="application account-form" onSubmit={savePackage}>
      <div className="form-columns">
        {selected ? <p>Jenis paket {types[selected.kind]}</p> : <label>Jenis paket<select value={kind} onChange={event => setKind(event.target.value)}>
          <option value="paid">Berbayar</option><option value="premium">Premium</option>
        </select></label>}
        {!selected && <label>Kode paket<input name="code" pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={40} required /></label>}
        <label>Nama paket<input name="name" maxLength={100} defaultValue={draft.name} required /></label>
        {kind !== 'free' && <label>Harga per iklan (Rp)<input name="price" type="number" min={0} max={2147483647} defaultValue={draft.price} required /></label>}
        <label>Masa tayang (hari)<input name="listingDays" type="number" min={1} max={365} defaultValue={draft.listingDays ?? ''} required={kind !== 'free'} /></label>
        {kind === 'premium' && <label>Masa Premium (hari)<input name="premiumDays" type="number" min={1} max={365} defaultValue={draft.premiumDays} required /></label>}
        {kind === 'free' && <label>Kuota bawaan seumur perusahaan<input name="defaultQuota" type="number" min={0} max={10000} defaultValue={draft.defaultQuota ?? ''} /></label>}
      </div>
      <label className="recruitment-checkbox"><input name="active" type="checkbox" defaultChecked={draft.active} /> Tawarkan paket ini</label>
      {kind === 'free' && <p>Kuota kosong berarti tanpa batas. Masa tayang bawaan adalah 5 tahun jika kolomnya kosong. Perubahan berlaku untuk pemakaian berikutnya.</p>}
      <div className="account-actions">
        <button className="primary" disabled={busy}>Simpan paket</button>
        {selected && selected.kind !== 'free' && <button type="button" className="secondary master-delete" disabled={busy}
          onClick={removePackage}>Hapus paket</button>}
      </div>
    </form>

    <h3>Kuota per Perusahaan</h3>
    <form className="application" onSubmit={event => {
      event.preventDefault();
      setQuery(search);
      setCompanyCursor('');
    }}>
      <label>Cari perusahaan<input type="search" maxLength={120} value={search} onChange={event => setSearch(event.target.value)} /></label>
      <button className="secondary">Cari</button>
    </form>
    <div className="application account-form">
      <label>Perusahaan<select disabled={busy} value={company?.id ?? ''} onChange={event => {
        setCompany(companies?.items?.companies.find(item => String(item.id) === event.target.value) ?? null);
        setUsageCursor('');
        setGrantCursor('');
      }}>
        <option value="">Pilih perusahaan</option>
        {company && !companies?.items?.companies.some(item => item.id === company.id) && <option value={company.id}>{company.name}</option>}
        {companies?.items?.companies.map(item => <option key={item.id} value={item.id}>{item.name || 'Perusahaan #' + item.id}</option>)}
      </select></label>
    </div>
    <Pagination cursor={companyCursor} next={companies?.items?.next} onChange={setCompanyCursor} />
    {company && <>
      <form key={company.id} className="application account-form" onSubmit={grant}>
        <div className="form-columns">
          <label>Sumber kuota<select value={source} disabled={busy} onChange={event => setSource(event.target.value)}>
            <option value="complimentary">Gratis khusus</option><option value="paid">Pembayaran manual terkonfirmasi</option>
          </select></label>
          <label>Paket<select key={source} name="code" required>
            <option value="">Pilih paket</option>
            {grantable.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
          </select></label>
          <label>Jumlah iklan<input name="quantity" type="number" min={1} max={10000} required={source === 'paid'}
            placeholder={source === 'complimentary' ? 'Kosongkan jika tanpa batas' : undefined} /></label>
          <label>Kuota berlaku sampai (WIB)<input name="validThrough" type="date" /></label>
          {source === 'paid' && <>
            <label>Jumlah yang diterima (Rp)<input name="amount" type="number" min={1} max={2147483647} required /></label>
            <label>Referensi pembayaran<input name="reference" maxLength={120} required /></label>
          </>}
        </div>
        <button className="primary" disabled={busy || grantable.length === 0}>Tambahkan kuota</button>
      </form>
      {data && <>
        <h3>Kuota Tersedia</h3>
        <ul className="company-list">{data.options.map(option => <li key={option.key}>{creditLabel(option)}</li>)}</ul>
        {!data.options.length && <p>Belum ada kuota aktif.</p>}
        <h3>Pemberian Kuota dan Pembayaran</h3>
        <ul className="company-list">{data.grants.map(item => <li key={item.id}>
          <div><strong>{item.packageName}</strong>
            <p>{item.used} dari {item.quantity ?? 'tanpa batas'} terpakai
              {item.reference ? ' · ' + item.reference + ' · ' + idr.format(item.amount) : ' · Gratis khusus'}
              {item.validUntil ? ' · sampai ' + dateFormat.format(new Date(Date.parse(item.validUntil) - 1)) : ''}
              {item.revokedAt ? ' · Dicabut' : ''}
            </p>
          </div>
          {!item.revokedAt && item.source === 'complimentary' && <button className="secondary" disabled={busy} onClick={() => {
            if (window.confirm('Cabut kuota yang belum dipakai?')) save(endpoint + '/grants/' + item.id + '/revoke', 'PUT', {}, 'Sisa kuota gratis dicabut.');
          }}>Cabut sisa kuota</button>}
        </li>)}</ul>
        <Pagination cursor={grantCursor} next={data.grantsNext} onChange={setGrantCursor} />
        <h3>Riwayat Pemakaian</h3>
        <UsageHistory entries={data.usage} />
        <Pagination cursor={usageCursor} next={data.next} onChange={setUsageCursor} />
      </>}
    </>}
    {error && <p className="error" role="alert">{error}</p>}
    {feedback?.message && <p role="status">{feedback.message}</p>}
  </section>;
}
