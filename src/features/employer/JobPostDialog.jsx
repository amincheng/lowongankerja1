import React, { useEffect, useRef, useState } from 'react';
import EmploymentTypeOptions from "../jobs/EmploymentTypeOptions.jsx";
import { BriefcaseBusiness, Check, Plus, X } from 'lucide-react';
import { requestJson } from '../../shared/http.js';
import { canUseCompany } from '../../shared/permissions.jsx';
import JobLocationField, { emptyWorkLocation, prefillJobLocations } from './JobLocationField.jsx';
import { RecruitmentFields, recruitmentFormValues } from '../recruitment/fields.jsx';
import { useLocationList } from '../../shared/LocationRegion.jsx';
import { creditLabel, employerPackagesPath } from '../job-packages/EmployerCredits.jsx';
import JobContentEditor, { jobEditorValues } from '../jobs/JobContentEditor.jsx';
import JobScheduleFields, { wibDisplay } from '../jobs/JobScheduleFields.jsx';
import { jobOpeningTemplates } from './job-opening-templates.js';
import { jobTitleLimit } from '../../../server/job-title.js';

export default function JobPostDialog({ categories, initialCompanyId, onClose, onPublished, returnToDashboard, onManageCompany }) {
  const dialog = useRef(null);
  const locationKeys = useRef(0);
  const requestKey = useRef(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [published, setPublished] = useState(null);
  const [companies, setCompanies] = useState(null);
  const [companyId, setCompanyId] = useState('');
  const [openingByCompany, setOpeningByCompany] = useState({});
  const [locations, setLocations] = useState(null);
  const [locationError, setLocationError] = useState('');
  const [skillIds, setSkillIds] = useState([]);
  const [skillCatalog, setSkillCatalog] = useState([]);
  const [packageChoice, setPackageChoice] = useState('');
  const [packageRevision, setPackageRevision] = useState(0);
  const packageData = useLocationList(companyId ?
    employerPackagesPath + '/companies/' + companyId + '?revision=' + packageRevision : '', null);
  const options = packageData?.items?.options ?? [];
  const availableChoice = options.some(item => item.key === packageChoice) ? packageChoice :
    (!packageChoice && options.some(item => item.key === 'default') ? 'default' : '');
  const subcategories = categories.find(item => item.name === category)?.subcategories ?? [];
  const company = companies?.find(item => String(item.id) === companyId);
  const companyTemplate = company?.openingTemplate ?? '';
  const openingChoice = openingByCompany[companyId] ?? { template: companyTemplate ? 'company' : '', draft: null };
  const template = openingChoice.template === 'company' ? companyTemplate :
    jobOpeningTemplates.find(([key]) => key === openingChoice.template)?.[2] ?? '';
  const openingValues = {
    nama_perusahaan: company?.name,
    judul_posisi: title.trim(),
    lokasi_kerja: [...new Set((locations ?? []).map(location => location.cityName).filter(Boolean))].join(', ')
  };
  const renderOpening = text => text.replace(/\{(nama_perusahaan|judul_posisi|lokasi_kerja)\}/g,
    (placeholder, field) => openingValues[field] || placeholder);
  const opening = openingChoice.draft ?? renderOpening(template);

  function updateOpening(change) {
    setOpeningByCompany(previous => ({ ...previous, [companyId]: { ...openingChoice, ...change } }));
  }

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
    requestJson('/api/auth/employer/recruitment/skills', { signal: controller.signal })
      .then(data => setSkillCatalog(data.skills))
      .catch(error => { if (!controller.signal.aborted) setError(error.message); });
    return () => controller.abort();
  }, [initialCompanyId]);

  useEffect(() => {
    if (!companyId) return;
    const controller = new AbortController();
    requestJson('/api/auth/employer/companies/' + companyId + '/locations', { signal: controller.signal })
      .then(data => {
        const profileRegion = companies?.find(item => String(item.id) === companyId)?.profileRegion;
        const prefilled = prefillJobLocations(data.locations);
        const fallback = profileRegion?.countryCode === 'ID' ? { ...emptyWorkLocation, ...profileRegion } : emptyWorkLocation;
        setLocations((prefilled.length ? prefilled : [fallback])
          .map(location => ({ ...location, key: ++locationKeys.current })));
      })
      .catch(error => {
        if (!controller.signal.aborted) setLocationError(error.message);
      });
    return () => controller.abort();
  }, [companyId, companies]);

  function addLocation() {
    const location = { ...emptyWorkLocation, key: ++locationKeys.current };
    setLocations(previous => [...previous, location]);
  }

  function changeLocation(key, values) {
    setLocations(previous => previous.map(location => location.key === key ? { ...location, ...values } : location));
  }

  async function publish(event) {
    event.preventDefault();
    if (!availableChoice || !locations?.length) return;
    const { content, error: contentError } = jobEditorValues(event.currentTarget);
    if (contentError) {
      setError(contentError);
      return;
    }
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const openingLines = renderOpening(openingChoice.draft ?? template).split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    if (openingLines.some(line => /\{(?:nama_perusahaan|judul_posisi|lokasi_kerja)\}/.test(line))) {
      setError('Lengkapi isian otomatis di paragraf pembuka atau sesuaikan teksnya sebelum menerbitkan.');
      return;
    }
    if (openingLines.join('\n').length > 1000) {
      setError('Paragraf pembuka maksimal 1.000 karakter setelah isian otomatis.');
      return;
    }
    const openingBlocks = openingLines.length ? [{ type: 'paragraph', lines: openingLines }] : [];
    requestKey.current ??= globalThis.crypto?.randomUUID?.() ?? null;
    setPending(true);
    setError('');

    try {
      const response = await fetch('/api/auth/employer/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...fields, ...content, openingBlocks, companyId: Number(companyId),
          locations: locations.map(({ countryCode, provinceCode, cityCode, districtCode, address }) =>
            ({ countryCode, provinceCode, cityCode, districtCode, address })),
          subcategoryId: Number(subcategory), packageChoice: availableChoice, requestKey: requestKey.current,
          recruitment: recruitmentFormValues(fields, skillIds)
        })
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || 'Lowongan gagal diterbitkan.');
        if (response.status === 409) setPackageRevision(value => value + 1);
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
    <dialog ref={dialog} onClose={close} className={published ? undefined : 'job-posting-dialog job-posting-fullscreen'} aria-labelledby="post-title">
      <div className="dialog-heading">
        <span className="company-logo"><BriefcaseBusiness size={24} /></span>
        <button className="save-icon" onClick={() => dialog.current.close()} aria-label="Tutup formulir lowongan"><X size={20} /></button>
      </div>
      <h2 id="post-title">Pasang lowongan</h2>
      {published ? (
        <>
          <p className="success" role="status"><Check size={18} />{published.title}{published.scheduled
            ? ' dijadwalkan tayang ' + wibDisplay(published.listingStartsAt) + '.'
            : ' sudah diterbitkan.'}</p>
          <button className="primary" onClick={() => dialog.current.close()}>{returnToDashboard ? 'Kembali ke dashboard' : 'Lihat daftar lowongan'}</button>
        </>
      ) : companies?.length ? (
        <form className="application account-form" onSubmit={publish}>
          <label>Judul lowongan (maksimal {jobTitleLimit} karakter)
            <input name="title" maxLength={jobTitleLimit} value={title} onChange={event => setTitle(event.target.value)} required />
          </label>
          <label><span id="post-company-label">Perusahaan</span>
            <select aria-labelledby="post-company-label" value={companyId} disabled={pending} onChange={event => {
              setCompanyId(event.target.value);
              setLocations(null);
              setLocationError('');
              setPackageChoice('');
            }} required>
              <option value="">Pilih perusahaan</option>
              {companies.map(company => <option key={company.id} value={company.id}>
                {company.name}
              </option>)}
            </select>
          </label>
          {companyId && <label>Paket iklan
            <select value={availableChoice} disabled={pending || !options.length} required onChange={event => setPackageChoice(event.target.value)}>
              <option value="">Pilih paket perusahaan</option>
              {options.map(item => <option key={item.key} value={item.key}>{creditLabel(item)}</option>)}
            </select>
          </label>}
          {companyId && packageData?.items && !options.length && <p>Belum ada kuota iklan untuk perusahaan ini.</p>}
          {companyId && packageData?.error && <p role="alert">{packageData.error}</p>}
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
                  <p>Tambahkan satu atau beberapa kota penempatan. Isian awal mengikuti lokasi perusahaan.</p>
                  {locations.map((location, index) => <JobLocationField key={location.key} index={index} location={location}
                    disabled={pending} onChange={values => changeLocation(location.key, values)}
                    onRemove={locations.length > 1 ? () => setLocations(previous => previous.filter(item => item.key !== location.key)) : null} />)}
                  <button type="button" className="secondary" onClick={addLocation} disabled={pending}><Plus size={16} /> Tambah kota penempatan</button>
                </>
              )}
          </section>
          <div className="form-columns">
            <label><span id="post-employment-label">Tipe pekerjaan</span>
              <select aria-labelledby="post-employment-label" name="employmentType" defaultValue="" required>
                <EmploymentTypeOptions empty="Pilih tipe kerja" />
              </select>
            </label>
            <label><span id="post-arrangement-label">Cara kerja</span>
              <select aria-labelledby="post-arrangement-label" name="arrangement" defaultValue="" required>
                <option value="">Pilih cara kerja</option><option>Di kantor</option><option>Hibrida</option><option>Remote</option>
              </select>
            </label>
          </div>
          <label>Kisaran gaji<input name="salary" placeholder="Rp5–8 juta per bulan" maxLength={80} required /></label>
          <label>Template paragraf pembuka
            <select value={openingChoice.template} disabled={pending || !company}
              onChange={event => updateOpening({ template: event.target.value, draft: null })}>
              <option value="">Tulis sendiri</option>
              {companyTemplate && <option value="company">Template profil perusahaan</option>}
              {jobOpeningTemplates.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
          <small>Pilihan template mengisi ulang paragraf pembuka. Anda bisa menyesuaikan teksnya sebelum tayang.</small>
          <label>Paragraf pembuka (opsional)
            <textarea rows={4} maxLength={1000} value={opening} disabled={pending || !company}
              onChange={event => updateOpening({ draft: event.target.value })} />
          </label>
          {template && openingChoice.draft != null &&
            <div className="account-actions">
              <button className="secondary" type="button" disabled={pending}
                onClick={() => updateOpening({ draft: null })}>Pakai ulang template</button>
            </div>}
          <JobContentEditor label="Persyaratan" name="requirementsBlocks" limit={2000} required disabled={pending} />
          <JobContentEditor label="Deskripsi pekerjaan" name="descriptionBlocks" limit={3000} disabled={pending} />
          <JobScheduleFields listingDays={options.find(item => item.key === availableChoice)?.listingDays} />
          <RecruitmentFields catalog={skillCatalog} skillIds={skillIds} onSkillsChange={setSkillIds} />
          {error && <p className="error" role="alert">{error}</p>}
          {categories.length === 0 && <p role="status">Kategori belum tersedia. Muat ulang halaman untuk mencoba lagi.</p>}
          <button className="primary" disabled={pending || !availableChoice || categories.length === 0 || !locations?.length ||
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
