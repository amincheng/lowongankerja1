import React, { useEffect, useRef, useState } from 'react';
import { BriefcaseBusiness, Check, X } from 'lucide-react';
import { requestJson } from '../../shared/http.js';
import { canUseCompany } from '../../shared/permissions.jsx';

export default function JobPostDialog({ categories, initialCompanyId, onClose, onPublished, returnToDashboard, onManageCompany }) {
  const dialog = useRef(null);
  const [category, setCategory] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [published, setPublished] = useState(null);
  const [companies, setCompanies] = useState(null);
  const [companyId, setCompanyId] = useState('');
  const [locations, setLocations] = useState(null);
  const [locationError, setLocationError] = useState('');
  const [locationIds, setLocationIds] = useState([]);
  const company = companies?.find(item => item.id === Number(companyId));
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
      .then(data => setLocations(data.locations.filter(item => item.active)))
      .catch(error => {
        if (!controller.signal.aborted) setLocationError(error.message);
      });
    return () => controller.abort();
  }, [companyId]);

  async function publish(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setPending(true);
    setError('');

    try {
      const response = await fetch('/api/auth/employer/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...fields, companyId: Number(companyId), locationIds, subcategoryId: Number(subcategory) })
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
            <select aria-labelledby="post-company-label" value={companyId} onChange={event => {
              setCompanyId(event.target.value);
              setLocations(null);
              setLocationIds([]);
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
          <fieldset className="job-location-options">
            <legend>Tag lokasi kerja</legend>
            {!companyId ? <p>Pilih perusahaan untuk menampilkan lokasinya.</p> : locationError ? <p role="alert">{locationError}</p> :
              !locations ? <p role="status">Memuat lokasi perusahaan…</p> : locations.length ? (
                <>
                  <p>Pilih satu atau beberapa tag lokasi. {locationIds.length} dipilih.</p>
                  <div className="job-location-tags">
                    {locations.map(item => (
                      <label key={item.id} className="job-location-tag"><input type="checkbox" checked={locationIds.includes(item.id)}
                        disabled={pending}
                        onChange={event => setLocationIds(previous => event.target.checked ? [...previous, item.id] : previous.filter(id => id !== item.id))} />
                        <span>{item.label} <small>{[item.typeName, item.cityName, item.provinceName].filter(Boolean).join(' · ')}</small></span>
                      </label>
                    ))}
                  </div>
                </>
              ) : <>
                <p>Perusahaan belum memiliki tag lokasi aktif.</p>
                {company && canUseCompany(company, 'edit_company') && <button type="button" className="secondary"
                  onClick={() => onManageCompany(company.id)}>Kelola tag lokasi</button>}
              </>}
          </fieldset>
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
          <button className="primary" disabled={pending || categories.length === 0 || locationIds.length === 0}>{pending ? 'Menerbitkan…' : 'Terbitkan lowongan'}</button>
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
