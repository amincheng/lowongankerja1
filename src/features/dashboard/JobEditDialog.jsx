import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { requestJson } from '../../shared/http.js';
import { useLocationList } from '../../shared/LocationRegion.jsx';
import JobContentEditor, { jobEditorValues } from '../jobs/JobContentEditor.jsx';
import EmploymentTypeOptions from '../jobs/EmploymentTypeOptions.jsx';
import JobScheduleFields, { wibInput } from '../jobs/JobScheduleFields.jsx';
import { RecruitmentFields, recruitmentFormValues } from '../recruitment/fields.jsx';
import JobLocationField, { emptyWorkLocation } from '../employer/JobLocationField.jsx';
import JobSalaryField from '../jobs/JobSalaryField.jsx';
import { jobTitleLimit } from '../../../server/job-title.js';

const root = '/api/auth/management/job-editor/';
const dateFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' });
const arrangements = ['Di kantor', 'Hybrid', 'Remote'];
const subcategoryLabels = ['Subkategori utama', 'Subkategori kedua (opsional)', 'Subkategori ketiga (opsional)'];

function EditForm({ job, categories, skills, onSaved, onPending }) {
  const [category, setCategory] = useState(job.category);
  const [subcategoryIds, setSubcategoryIds] = useState(() => job.subcategoryIds ?? [job.subcategoryId].filter(Boolean));
  const [locations, setLocations] = useState(() => job.locations.length ? job.locations :
    (job.suggestedLocations?.length ? job.suggestedLocations : [emptyWorkLocation])
      .map((location, index) => ({ ...location, key: 'suggested-' + index })));
  const [locationsChanged, setLocationsChanged] = useState(false);
  const [skillIds, setSkillIds] = useState(job.recruitment.skillIds);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const locationSequence = useRef(0);
  const startsAt = wibInput(job.listingStartsAt);
  const endsAt = wibInput(job.listingExpiresAt);
  const staffPosting = job.opening !== null;
  const subcategories = categories.find(item => item.name === category)?.subcategories ?? [];
  const canEditAdditional = job.canEditAdditionalSubcategories;
  const taxonomyLocked = !canEditAdditional && subcategoryIds.length > 1;
  const subcategoryCount = canEditAdditional ? Math.min(3, Math.max(1, subcategories.length)) : 1;

  function changeLocations(update) {
    setLocations(update);
    setLocationsChanged(true);
  }

  function selectSubcategory(index, value) {
    setSubcategoryIds(previous => {
      if (!value) return index === 0 ? [] : previous.filter((_id, position) => position !== index);
      const selected = [...previous];
      selected[index] = Number(value);
      return selected;
    });
  }

  async function save(event) {
    event.preventDefault();
    const { content, error: contentError } = jobEditorValues(event.currentTarget);
    if (contentError) return setError(contentError);
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const schedule = {};
    if (fields.startsAt !== startsAt) schedule.startsAt = fields.startsAt;
    if (fields.endsAt !== endsAt) schedule.endsAt = fields.endsAt;
    setError('');
    setPending(true);
    onPending(true);
    try {
      await requestJson(root + job.id, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...fields, ...content, category, revision: job.revision,
          ...(canEditAdditional ? { subcategoryIds } : { subcategoryId: subcategoryIds[0] ?? null }),
          recruitment: recruitmentFormValues(fields, skillIds, job.recruitment),
          ...(Object.keys(schedule).length ? { schedule } : {}),
          ...(locationsChanged ? {
            locations: locations.map(({ countryCode, provinceCode, cityCode, districtCode, address, tagIds }) =>
              ({ countryCode, provinceCode, cityCode, districtCode, address, tagIds }))
          } : {})
        })
      });
      onSaved();
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
      onPending(false);
    }
  }

  return <form className="application account-form" onSubmit={save}>
    <dl className="job-edit-company">
      <dt>Perusahaan atau pemberi kerja pemilik iklan</dt>
      <dd>{job.company || 'Nama pemberi kerja belum tercatat'}</dd>
      {job.companyId && <dd className="job-edit-company-id">ID profil {job.companyId}</dd>}
    </dl>
    <p>Diinput {dateFormat.format(new Date(job.postedAt))} WIB</p>
    <a className="dashboard-link" href={job.url} target="_blank" rel="noreferrer">Buka halaman iklan</a>
    <fieldset className="profile-fields" disabled={pending}>
      <legend>Detail Lowongan</legend>
      <label>Judul posisi (maksimal {jobTitleLimit} karakter)
        <input name="title" maxLength={jobTitleLimit} defaultValue={job.title} required />
      </label>
      <div className="form-columns">
        <label>Kategori<select name="category" value={category} disabled={taxonomyLocked}
          onChange={event => { setCategory(event.target.value); setSubcategoryIds([]); }} required>
          {!categories.some(item => item.name === category) && <option>{category}</option>}
          {categories.map(item => <option key={item.name}>{item.name}</option>)}
        </select></label>
        {Array.from({ length: Math.max(subcategoryIds.length, subcategoryCount) }, (_, index) => {
          const selected = subcategoryIds[index];
          return <label key={index}>{subcategoryLabels[index]}
            <select value={selected ?? ''} disabled={taxonomyLocked || (index > 0 && !subcategoryIds[index - 1])}
              onChange={event => selectSubcategory(index, event.target.value)} required={index === 0 && subcategories.length > 0}>
              <option value="">{index === 0 ? 'Pilih subkategori' : 'Tanpa subkategori tambahan'}</option>
              {selected && !subcategories.some(item => item.id === selected) && <option value={selected}>Subkategori tersimpan #{selected}</option>}
              {subcategories.filter(item => item.id === selected || !subcategoryIds.includes(item.id))
                .map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>;
        })}
        <label>Tipe kerja<select name="employmentType" defaultValue={job.employmentType} required>
          <EmploymentTypeOptions empty="Pilih tipe kerja" selected={job.employmentType} />
        </select></label>
        <label>Cara kerja<select name="arrangement" defaultValue={job.arrangement}>
          {arrangements.map(type => <option key={type}>{type}</option>)}
        </select></label>
      </div>
      {taxonomyLocked && <p>Super Admin dapat mengubah pilihan subkategori pada iklan ini.</p>}
      <JobSalaryField initial={job.salary ?? ''} />
    </fieldset>
    <fieldset className="profile-fields" disabled={pending}>
      <legend>Lokasi Penempatan dan Tag Lokasi</legend>
      {!job.locations.length && job.location && <p>Lokasi pada iklan saat ini: {job.location}</p>}
      {locations.map((location, index) => <JobLocationField key={location.id ?? location.key} index={index} location={location} canSelectTags
        canSearchAllTags={job.canSearchAllTags}
        disabled={pending} required={locationsChanged || job.locations.length > 0}
        onChange={values => changeLocations(previous => previous.map((item, i) => i === index ? { ...item, ...values } : item))}
        onRemove={locations.length > 1 ? () => changeLocations(previous => previous.filter((_item, i) => i !== index)) : undefined} />)}
      <div className="account-actions">
        <button className="secondary" type="button" disabled={locations.length >= 20} onClick={() => {
          const location = { ...emptyWorkLocation, key: 'new-' + ++locationSequence.current };
          changeLocations(previous => [...previous, location]);
        }}>Tambah lokasi kerja</button>
      </div>
    </fieldset>
    <fieldset className="profile-fields" disabled={pending}>
      <legend>Isi dan Publikasi Lowongan</legend>
      <JobContentEditor emphasis links label="Paragraf pembuka" name="openingBlocks" limit={1000} disabled={pending}
        initialBlocks={job.contentBlocks?.opening} initialText={job.opening} />
      {staffPosting && <JobContentEditor emphasis links label="Profil pemberi kerja pada iklan" name="companyProfileBlocks" limit={3000} disabled={pending}
        initialBlocks={job.contentBlocks?.companyProfile} initialText={job.companyProfile} />}
      <JobContentEditor emphasis links label="Persyaratan" name="requirementsBlocks" limit={2000} disabled={pending}
        initialBlocks={job.contentBlocks?.requirements} initialText={job.requirementsText} />
      <JobContentEditor emphasis links label="Deskripsi pekerjaan" name="descriptionBlocks" limit={3000} disabled={pending}
        initialBlocks={job.contentBlocks?.description} initialText={job.description} />
      {job.applicationInstructions !== null && <label>Petunjuk cara melamar
        <textarea name="applicationInstructions" rows={3} maxLength={1500} defaultValue={job.applicationInstructions} />
        <small>Petunjuk ini tampil di halaman publik saat lowongan tayang.</small>
      </label>}
      <JobScheduleFields startsAt={startsAt} endsAt={endsAt} />
      <RecruitmentFields catalog={skills} skillIds={skillIds} onSkillsChange={setSkillIds} initial={job.recruitment} />
    </fieldset>
    {error && <p className="error" role="alert">{error}</p>}
    <button className="primary" disabled={pending}>{pending ? 'Menyimpan…' : 'Simpan perubahan lowongan'}</button>
  </form>;
}

export default function JobEditDialog({ id, categories, onSaved, onClose }) {
  const dialog = useRef(null);
  const [pending, setPending] = useState(false);
  const job = useLocationList(root + id, null);
  const skills = useLocationList('/api/jobs/skills', 'skills');
  const error = job?.error || skills?.error;
  useEffect(() => { dialog.current.showModal(); }, []);
  return <dialog ref={dialog} className="job-posting-dialog job-posting-fullscreen" aria-labelledby="job-editor-heading" onClose={onClose}
    onCancel={event => { if (pending) event.preventDefault(); }}>
    <div className="dialog-heading">
      <h2 id="job-editor-heading">Detail dan Edit Lowongan</h2>
      <button className="save-icon" type="button" aria-label="Tutup" disabled={pending} onClick={() => dialog.current.close()}><X size={20} /></button>
    </div>
    {job?.items && skills?.items ? <EditForm job={job.items} skills={skills.items} categories={categories} onPending={setPending}
      onSaved={() => { onSaved(); dialog.current.close(); }} /> : error ? <p role="alert">{error}</p> : <p role="status">Memuat detail lowongan…</p>}
  </dialog>;
}
