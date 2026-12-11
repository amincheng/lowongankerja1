import React, { useEffect, useRef, useState } from 'react';
import { BriefcaseBusiness, Check, Plus, X } from 'lucide-react';
import { requestJson } from '../../shared/http.js';
import { canUseCompany } from '../../shared/permissions.jsx';
import JobLocationField, { emptyWorkLocation, prefillJobLocations } from './JobLocationField.jsx';

export default function JobPostDialog({ categories, initialCompanyId, onClose, onPublished, returnToDashboard, onManageCompany }) {
  const dialog = useRef(null);
  const locationKeys = useRef(0);
  const [category, setCategory] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [published, setPublished] = useState(null);
  const [companies, setCompanies] = useState(null);
  const [companyId, setCompanyId] = useState('');
  const [locations, setLocations] = useState(null);
  const [locationError, setLocationError] = useState('');
  const subcategories = categories.find(item => item.name === category)?.subcategories ?? [];

  useEffect(() => {
    dialog.current.showModal();
    const controller = new AbortController();
    requestJson('/api/auth/employer/companies', { signal: controller.signal })
      .then(data => {
        const available = data.companies.filter(company => company.name.trim() && canUseCompany(company, 'publish_jobs'));
        const initial = available.find(company => company.id === initialCompanyId) ??
          (available.length === 1 ? available[0] : null);
        setCompanies(available);
        setCompanyId(initial ? String(initial.id) : '');
      })
      .catch(error => {
        if (!controller.signal.aborted) setError(error.message);
      });
    return () => controller.abort();
  }, [initialCompanyId]);

  useEffect(() => {
    if (!companyId) return;
    const controller = new AbortController();
    requestJson('/api/auth/employer/companies/' + companyId + '/locations', { signal: controller.signal })
      .then(data => {
        const prefilled = prefillJobLocations(data.locations);
        setLocations((prefilled.length ? prefilled : [emptyWorkLocation])
          .map(location => ({ ...location, key: ++locationKeys.current })));
      })
      .catch(error => {
        if (!controller.signal.aborted) setLocationError(error.message);
      });
    return () => controller.abort();
  }, [companyId]);

  function addLocation() {
    const location = { ...emptyWorkLocation, key: ++locationKeys.current };
    setLocations(previous => [...previous, location]);
  }

  function changeLocation(key, values) {
    setLocations(previous => previous.map(location => location.key === key ? { ...location, ...values } : location));
  }

  async function publish(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setPending(true);
    setError('');

    try {
      const response = await fetch('/api/auth/employer/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...fields, companyId: Number(companyId), locations: locations.map(({ key, ...location }) => location),
          subcategoryId: Number(subcategory)
        })
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || 'Lowongan gagal diterbitkan.');
        return;
      }
      setPublished(data.job);
    } catch {
      setError('Koneksi gagal. Coba lagi.');
    } finally {
      setPending(false);
    }
  }

  function close() {
    if (published) onPublished();
    onClose();
  }

  return (
    <dialog ref={dialog} onClose={close} aria-labelledby="post-title">
      <div className="dialog-heading">
        <span className="company-logo"><BriefcaseBusiness size={24} /></span>
        <button className="save-icon" onClick={() => dialog.current.close()} aria-label="Tutup formulir lowongan"><X size={20} /></button>
      </div>
      <h2 id="post-title">Pasang lowongan</h2>
      {published ? (
        <>
          <p className="success" role="status"><Check size={18} />{published.title} sudah diterbitkan.</p>
          <button className="primary" onClick={() => dialog.current.close()}>{returnToDashboard ? 'Kembali ke dashboard' : 'Lihat daftar lowongan'}</button>
        </>
      ) : companies?.length ? (
        <form className="application account-form" onSubmit={publish}>
          <label>Judul lowongan<input name="title" maxLength={120} required /></label>
          <label><span id="post-company-label">Perusahaan</span>
            <select aria-labelledby="post-company-label" value={companyId} disabled={pending} onChange={event => {
              setCompanyId(event.target.value);
              setLocations(null);
              setLocationError('');
            }} required>
              <option value="">Pilih perusahaan</option>
              {companies.map(company => <option key={company.id} value={company.id}>
                {company.name}
              </option>)}
            </select>
          </label>
          <div className="form-columns">
            <label><span id="post-category-label">Kategori</span>
              <select aria-labelledby="post-category-label" value={category} onChange={event => { setCategory(event.target.value); setSubcategory(''); }} required>
                <option value="">Pilih kategori</option>
                {categories.map(item => <option key={item.name}>{item.name}</option>)}
              </select>
            </label>
            <label><span id="post-subcategory-label">Subkategori</span>
              <select aria-labelledby="post-subcategory-label" value={subcategory} onChange={event => setSubcategory(event.target.value)} disabled={!category} required>
                <option value="">Pilih subkategori</option>
                {subcategories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
          </div>
          <section className="job-work-locations" aria-label="Lokasi kerja">
            {!companyId ? <p>Pilih perusahaan untuk menampilkan lokasinya.</p> : locationError ? <p role="alert">{locationError}</p> :
              !locations ? <p role="status">Memuat lokasi perusahaan…</p> : (
                <>
                  <p>Isian awal mengikuti lokasi perusahaan. Sesuaikan wilayah dan pilih beberapa tag master jika diperlukan.</p>
                  {locations.map((location, index) => <JobLocationField key={location.key} index={index} location={location}
                    disabled={pending} onChange={values => changeLocation(location.key, values)}
                    onRemove={locations.length > 1 ? () => setLocations(previous => previous.filter(item => item.key !== location.key)) : null} />)}
                  <button type="button" className="secondary" onClick={addLocation} disabled={pending}><Plus size={16} /> Tambah lokasi kerja</button>
                </>
              )}
          </section>
          <div className="form-columns">
            <label><span id="post-employment-label">Tipe pekerjaan</span>
              <select aria-labelledby="post-employment-label" name="employmentType" defaultValue="" required>
                <option value="">Pilih tipe</option><option>Penuh waktu</option><option>Paruh waktu</option><option>Kontrak</option><option>Magang</option>
              </select>
            </label>
            <label><span id="post-arrangement-label">Cara kerja</span>
              <select aria-labelledby="post-arrangement-label" name="arrangement" defaultValue="" required>
                <option value="">Pilih cara kerja</option><option>Di kantor</option><option>Hibrida</option><option>Remote</option>
              </select>
            </label>
          </div>
          <label>Kisaran gaji<input name="salary" placeholder="Rp5–8 juta per bulan" maxLength={80} required /></label>
          <label>Deskripsi pekerjaan<textarea name="description" rows={4} maxLength={3000} required /></label>
          {error && <p className="error" role="alert">{error}</p>}
          {categories.length === 0 && <p role="status">Kategori belum tersedia. Muat ulang halaman untuk mencoba lagi.</p>}
          <button className="primary" disabled={pending || categories.length === 0 || !locations?.length ||
            locations.some(location => !location.countryCode || !location.provinceCode || !location.cityCode)}>
            {pending ? 'Menerbitkan…' : 'Terbitkan lowongan'}
          </button>
        </form>
      ) : error ? <p role="alert">{error}</p> : companies ? (
        <>
          <p>Pilih perusahaan dengan keanggotaan aktif dan izin menerbitkan lowongan, atau tambahkan perusahaan sendiri.</p>
          <button className="primary" onClick={() => onManageCompany()}>Tambah perusahaan</button>
        </>
      ) : <p role="status">Memuat perusahaan…</p>}
    </dialog>
  );
}
