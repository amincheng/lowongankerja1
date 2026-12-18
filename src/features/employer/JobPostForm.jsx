import React, { useEffect, useRef, useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { requestJson } from '../../shared/http.js';
import { canUseCompany } from '../../shared/permissions.jsx';
import JobLocationField, { emptyWorkLocation, prefillJobLocations } from './JobLocationField.jsx';
import { RecruitmentFields, recruitmentFormValues } from '../recruitment/fields.jsx';
import { useLocationList } from '../../shared/LocationRegion.jsx';
import SuggestionInput from '../../shared/SuggestionInput.jsx';
import { creditLabel, employerPackagesPath } from '../job-packages/EmployerCredits.jsx';
import JobContentEditor, { jobEditorValues } from '../jobs/JobContentEditor.jsx';
import { JobPostingExamplesButton, samplePositionNames } from './JobPostingExamples.jsx';
import { jobOpeningTemplates } from './job-opening-templates.js';
import { jobTitleLimit } from '../../../server/job-title.js';

const arrangements = ['Di kantor', 'Hybrid', 'Remote'];

function OpeningEditor({ suggestion, blocks, disabled, onChange }) {
  const [initialBlocks] = useState(blocks ?? undefined);
  const [lockedText, setLockedText] = useState(null);

  return <JobContentEditor label="Paragraf pembuka" name="openingBlocks" limit={1000}
    disabled={disabled} emphasis links initialBlocks={initialBlocks} initialText={lockedText ?? suggestion}
    onContentChange={values => {
      setLockedText(previous => previous ?? suggestion);
      onChange(values);
    }} />;
}

export default function JobPostForm({ categories, initialCompanyId, onPublished, onManageCompany }) {
  const locationKeys = useRef(0);
  const requestKey = useRef(null);
  const [title, setTitle] = useState('');
  const [employmentType, setEmploymentType] = useState('');
  const [arrangement, setArrangement] = useState('');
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
  const employmentTypes = useLocationList('/api/employment-types', 'items');
  const options = packageData?.items?.options ?? [];
  const availableChoice = options.some(item => item.key === packageChoice) ? packageChoice :
    (!packageChoice && options.some(item => item.key === 'default') ? 'default' : '');
  const subcategories = categories.find(item => item.name === category)?.subcategories ?? [];
  const company = companies?.find(item => String(item.id) === companyId);
  const companyTemplate = company?.openingTemplate ?? '';
  const openingChoice = openingByCompany[companyId] ?? { template: companyTemplate ? 'company' : '', draft: null, revision: 0 };
  const template = openingChoice.template === 'company' ? companyTemplate :
    jobOpeningTemplates.find(([key]) => key === openingChoice.template)?.[2] ?? '';
  const openingValues = {
    nama_perusahaan: company?.name,
    judul_posisi: title.trim(),
    lokasi_kerja: [...new Set((locations ?? []).map(location => location.cityName).filter(Boolean))].join(', ')
  };
  const renderOpening = text => text.replace(/\{(nama_perusahaan|judul_posisi|lokasi_kerja)\}/g,
    (placeholder, field) => openingValues[field] || placeholder);

  function updateOpening(change) {
    setOpeningByCompany(previous => ({ ...previous, [companyId]: { ...openingChoice, ...change } }));
  }

  useEffect(() => {
    const controller = new AbortController();
    requestJson('/api/auth/employer/companies', { signal: controller.signal })
      .then(data => {
        const available = data.companies.filter(company => company.name.trim() && canUseCompany(company, 'publish_jobs'));
        const initial = available.find(company => String(company.id) === initialCompanyId) ??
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
    if (!availableChoice || !companyId || !category || !subcategory || !locations?.length || !employmentType || !arrangement) return;
    const { content, error: contentError } = jobEditorValues(event.currentTarget);
    if (contentError) {
      setError(contentError);
      return;
    }
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const openingBlocks = (content.openingBlocks ?? []).map(block => {
      const inline = block.inline?.map(row => row.map(run => ({ ...run, text: renderOpening(run.text) })));
      const lines = inline ? inline.map(row => row.map(run => run.text).join('').trim()) : block.lines.map(renderOpening);
      return { type: block.type, lines, ...(inline && { inline }) };
    });
    const openingText = openingBlocks.flatMap(block => block.lines).join('\n');
    if (/\{(?:nama_perusahaan|judul_posisi|lokasi_kerja)\}/.test(openingText)) {
      setError('Lengkapi isian otomatis di paragraf pembuka atau sesuaikan teksnya sebelum menerbitkan.');
      return;
    }
    if (openingText.length > 1000) {
      setError('Paragraf pembuka maksimal 1.000 karakter setelah isian otomatis.');
      return;
    }
    requestKey.current ??= globalThis.crypto?.randomUUID?.() ?? null;
    setPending(true);
    setError('');

    try {
      const response = await fetch('/api/auth/employer/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...fields, ...content, openingBlocks, employmentType, arrangement, companyId: Number(companyId),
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

  return (
    <>
      {published ? (
        <section className="dashboard-panel">
          <p className="success" role="status"><Check size={18} />{published.title} sudah diterbitkan.</p>
          <button className="primary" type="button" onClick={onPublished}>Kelola lowongan kerja</button>
        </section>
      ) : companies?.length ? (
        <form className="application account-form dashboard-panel job-posting-form" onSubmit={publish}>
          <label>Nama posisi
            <input name="title" maxLength={jobTitleLimit} placeholder="Contoh Admin Gudang" value={title}
              onChange={event => setTitle(event.target.value)} aria-describedby="job-position-help" required />
          </label>
          <small id="job-position-help">Contoh {samplePositionNames.join(', ')}. Maksimal {jobTitleLimit} karakter.</small>
          <JobPostingExamplesButton />
          <label>Perusahaan
            <select value={companyId} disabled={pending} required onChange={event => {
              setCompanyId(event.target.value);
              setLocations(null);
              setLocationError('');
              setPackageChoice('');
            }}>
              <option value="">Pilih perusahaan</option>
              {companies.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          {companyId && <label>Paket iklan
            <select value={availableChoice} required disabled={pending || !options.length}
              onChange={event => setPackageChoice(event.target.value)}>
              <option value="">Pilih paket iklan</option>
              {options.map(item => <option key={item.key} value={item.key}>{creditLabel(item)}</option>)}
            </select>
          </label>}
          {companyId && packageData?.items && !options.length && <p>Belum ada kuota iklan untuk perusahaan ini.</p>}
          {companyId && packageData?.error && <p role="alert">{packageData.error}</p>}
          <div className="form-columns">
            <SuggestionInput label="Kategori" value={category} required showAllOnOpen disabled={pending}
              options={categories.map(({ name }) => ({ value: name, name }))}
              onChange={value => {
                if (value === category) return;
                setCategory(value);
                setSubcategory('');
              }} />
            <SuggestionInput key={category} label="Subkategori" value={subcategory} required showAllOnOpen
              disabled={pending || !category} placeholder={category ? undefined : 'Pilih kategori dahulu'}
              options={subcategories.map(({ id, name }) => ({ value: String(id), name }))} onChange={setSubcategory} />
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
            <label>Tipe pekerjaan
              <select value={employmentType} required disabled={pending} onChange={event => setEmploymentType(event.target.value)}>
                <option value="">Pilih tipe pekerjaan</option>
                {employmentTypes?.items?.map(item => <option key={item.name}>{item.name}</option>)}
              </select>
            </label>
            <label>Cara kerja
              <select value={arrangement} required disabled={pending} onChange={event => setArrangement(event.target.value)}>
                <option value="">Pilih cara kerja</option>
                {arrangements.map(item => <option key={item}>{item}</option>)}
              </select>
            </label>
          </div>
          {employmentTypes?.error && <p role="alert">{employmentTypes.error}</p>}
          <label>Kisaran gaji<input name="salary" placeholder="Rp5–8 juta per bulan" maxLength={80} required /></label>
          <label>Template paragraf pembuka (opsional)
            <select value={openingChoice.template} disabled={pending || !company} onChange={event => updateOpening({
              template: event.target.value, draft: null, revision: openingChoice.revision + 1
            })}>
              <option value="">Tanpa template</option>
              {companyTemplate && <option value="company">Template profil perusahaan</option>}
              {jobOpeningTemplates.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
            </select>
          </label>
          <small>Template mengisi paragraf pembuka. Isinya bisa disesuaikan sebelum lowongan tayang.</small>
          <OpeningEditor key={companyId + '/' + openingChoice.revision} blocks={openingChoice.draft}
            suggestion={renderOpening(template)} disabled={pending || !company}
            onChange={draft => updateOpening({ draft })} />
          {template && openingChoice.draft != null &&
            <div className="account-actions">
              <button className="secondary" type="button" disabled={pending}
                onClick={() => updateOpening({ draft: null, revision: openingChoice.revision + 1 })}>Pakai ulang template</button>
            </div>}
          <JobContentEditor label="Persyaratan" name="requirementsBlocks" limit={2000} required emphasis links disabled={pending} />
          <JobContentEditor label="Deskripsi pekerjaan" name="descriptionBlocks" limit={3000} emphasis links disabled={pending} />
          <RecruitmentFields catalog={skillCatalog} skillIds={skillIds} onSkillsChange={setSkillIds}
            companyContact={company} suggestSkills />
          {error && <p className="error" role="alert">{error}</p>}
          {categories.length === 0 && <p role="status">Kategori belum tersedia. Muat ulang halaman untuk mencoba lagi.</p>}
          <button className="primary" disabled={pending || !availableChoice || categories.length === 0 || !locations?.length ||
            locations.some(location => !location.countryCode || !location.provinceCode || !location.cityCode)}>
            {pending ? 'Menerbitkan…' : 'Terbitkan lowongan'}
          </button>
        </form>
      ) : error ? <p role="alert">{error}</p> : companies ? (
        <section className="dashboard-panel application">
          <p>Tambahkan perusahaan dengan keanggotaan aktif dan izin menerbitkan lowongan untuk membuka formulir.</p>
          <div className="account-actions">
            <button className="primary" type="button" onClick={() => onManageCompany()}>Tambah perusahaan</button>
            <JobPostingExamplesButton />
          </div>
        </section>
      ) : <p role="status">Memuat perusahaan…</p>}
    </>
  );
}
