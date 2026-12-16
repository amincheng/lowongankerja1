import React, { useEffect, useRef, useState } from 'react';
import EmploymentTypeOptions from "../jobs/EmploymentTypeOptions.jsx";
import { Plus, X } from 'lucide-react';
import { requestJson } from '../../shared/http.js';
import { useLocationList } from '../../shared/LocationRegion.jsx';
import JobLocationField, { emptyWorkLocation } from '../employer/JobLocationField.jsx';
import { RecruitmentFields, recruitmentFormValues } from '../recruitment/fields.jsx';
import EmployerTypeField from '../employer/EmployerTypeField.jsx';
import CompanyLogoUpload, { LogoFileField, uploadLogo } from '../employer/CompanyLogoUpload.jsx';
import JobContentEditor, { jobEditorValues } from '../jobs/JobContentEditor.jsx';
import JobScheduleFields, { wibDisplay } from '../jobs/JobScheduleFields.jsx';
import JobEditDialog from './JobEditDialog.jsx';
import { jobTitleLimit } from '../../../server/job-title.js';

const endpoint = '/api/auth/management/staff-postings';
const json = body => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

function PostingForm({ categories, logoEnabled, canSearchAllTags, onSaved, onPending }) {
  const requestKey = useRef(null);
  const sequence = useRef(1);
  const [category, setCategory] = useState('');
  const [employerType, setEmployerType] = useState('company');
  const [logo, setLogo] = useState(null);
  const [locations, setLocations] = useState([{ ...emptyWorkLocation, key: 1 }]);
  const [skillIds, setSkillIds] = useState([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const skills = useLocationList('/api/jobs/skills', 'skills');
  const subcategories = categories.find(item => item.name === category)?.subcategories ?? [];

  async function submit(event) {
    event.preventDefault();
    const { content, error: contentError } = jobEditorValues(event.currentTarget);
    if (contentError) {
      setError(contentError);
      return;
    }
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setPending(true);
    onPending(true);
    setError('');
    try {
      requestKey.current ??= crypto.randomUUID();
      const data = await requestJson(endpoint, json({
        ...fields, ...content, requestKey: requestKey.current, subcategoryId: Number(fields.subcategoryId), locations,
        recruitment: recruitmentFormValues(fields, skillIds)
      }));
      let logoError = '';
      if (logo) {
        try {
          const { logoUrl } = await uploadLogo(endpoint + '/' + data.job.id + '/logo', logo);
          data.job.logoUrl = logoUrl;
        } catch (error) {
          logoError = error.message;
        }
      }
      onSaved({ ...data, logoError, logoFile: logoError ? logo : null });
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
      onPending(false);
    }
  }

  return <form className="application" onSubmit={submit}>
    <fieldset className="profile-fields" disabled={pending}>
      <legend>Pemberi kerja</legend>
      <EmployerTypeField value={employerType} onChange={event => setEmployerType(event.target.value)} disabled={pending} />
      <div className="form-columns">
        <label>{employerType === 'individual' ? 'Nama pemberi kerja' : 'Nama perusahaan'}
          <input name="company" maxLength={120} required />
        </label>
        <label>Email akun pemberi kerja<input name="email" type="email" maxLength={254} required /></label>
      </div>
      <label>Bidang usaha (opsional)<input name="industry" maxLength={120} /></label>
      <JobContentEditor label="Profil pemberi kerja" name="companyProfileBlocks" limit={3000} required disabled={pending} />
      <LogoFileField onChange={setLogo} disabled={pending || !logoEnabled} />
      {!logoEnabled && <p>Unggahan logo tersedia setelah R2 dikonfigurasi.</p>}
    </fieldset>
    <fieldset className="profile-fields" disabled={pending}>
      <legend>Detail lowongan</legend>
      <JobContentEditor label="Kata-kata pembukaan" name="openingBlocks" limit={1000} required disabled={pending} />
      <label>Judul posisi (maksimal {jobTitleLimit} karakter)<input name="title" maxLength={jobTitleLimit} required /></label>
      <div className="form-columns">
        <label>Kategori<select name="category" value={category} onChange={event => setCategory(event.target.value)} required>
          <option value="">Pilih kategori</option>
          {categories.map(item => <option key={item.name}>{item.name}</option>)}
        </select></label>
        <label>Subkategori<select key={category} name="subcategoryId" defaultValue="" required>
          <option value="">Pilih subkategori</option>
          {subcategories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
        <label>Tipe kerja<select name="employmentType" defaultValue="" required>
          <EmploymentTypeOptions empty="Pilih tipe kerja" />
        </select></label>
        <label>Cara kerja<select name="arrangement"><option>Di kantor</option><option>Hibrida</option><option>Remote</option></select></label>
      </div>
      <label>Gaji (opsional)<input name="salary" maxLength={80} /></label>
      {locations.map((location, index) => (
        <JobLocationField key={location.key} index={index} location={location} canSelectTags
          canSearchAllTags={canSearchAllTags}
          onChange={values => setLocations(previous => previous.map(item => item.key === location.key ? { ...item, ...values } : item))}
          onRemove={locations.length > 1 ? () => setLocations(previous => previous.filter(item => item.key !== location.key)) : undefined} />
      ))}
      <button className="secondary" type="button" disabled={locations.length >= 20} onClick={() => {
        const key = ++sequence.current;
        setLocations(previous => [...previous, { ...emptyWorkLocation, key }]);
      }}><Plus size={16} /> Tambah lokasi kerja</button>
      <JobContentEditor label="Persyaratan" name="requirementsBlocks" limit={2000} required disabled={pending} />
      <JobContentEditor label="Deskripsi pekerjaan" name="descriptionBlocks" limit={3000} disabled={pending} />
      <label>Petunjuk cara melamar<textarea name="applicationInstructions" rows={3} maxLength={1500} required /></label>
      <JobScheduleFields />
      <RecruitmentFields catalog={skills?.items ?? []} skillIds={skillIds} onSkillsChange={setSkillIds} />
    </fieldset>
    {error && <p className="error" role="alert">{error}</p>}
    <button className="primary" disabled={pending || !categories.length || locations.some(place =>
      !place.countryCode || !place.provinceCode || !place.cityCode)}>{pending ? 'Menerbitkan…' : 'Terbitkan lowongan'}</button>
  </form>;
}

function EmailConfirmation({ job, mailEnabled, onSent, onPending, disabled }) {
  const [to, setTo] = useState(job.email);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const test = to.trim().toLowerCase() !== job.email;

  async function send(event) {
    event.preventDefault();
    setPending(true);
    onPending(true);
    setError('');
    setMessage('');
    try {
      const result = await requestJson(endpoint + '/' + job.id + '/email', json({ to }));
      setMessage(result.message);
      onSent(result.job);
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
      onPending(false);
    }
  }

  return <form className="application" onSubmit={send}>
    <p><strong>{job.title}</strong> · {job.company}</p>
    {job.isPublic && <a href={job.url} className="dashboard-link" target="_blank" rel="noreferrer">Buka iklan</a>}
    <label>Alamat email penerima<input type="email" value={to} onChange={event => setTo(event.target.value)}
      maxLength={254} disabled={pending || disabled} required /></label>
    {test ? <p>Email akan dikirim sebagai tes. Jika ada bagian login, sandi yang ditampilkan hanya contoh.</p> :
      <p>{job.needsSetup && !job.setupReady ? 'Email mencakup tautan iklan, email akun, dan kata sandi sementara.' :
        'Email mencakup tautan iklan dan alamat akun perusahaan.'}</p>}
    {job.notifiedAt && <p>Email pemberitahuan sudah dikirim ke perusahaan.</p>}
    {!job.isPublic && <p role="status">{job.scheduled
      ? 'Iklan mulai tayang ' + wibDisplay(job.listingStartsAt) + '. Tautan bisa dikirim setelah iklan tayang.'
      : 'Aktifkan iklan sebelum mengirim tautannya.'}</p>}
    {!mailEnabled && <p role="status">Pengiriman tersedia setelah SMTP dikonfigurasi.</p>}
    {error && <p className="error" role="alert">{error}</p>}
    {message && <p className="success" role="status">{message}</p>}
    <button className="primary" disabled={pending || disabled || !mailEnabled || !job.isPublic}>
      {pending ? 'Mengirim…' : test ? 'Kirim email tes' : 'Kirim email ke perusahaan'}
    </button>
  </form>;
}

function PostingDialog({ categories, initialJob, configured, logoEnabled, canSearchAllTags, onChange, onClose }) {
  const dialog = useRef(null);
  const [job, setJob] = useState(initialJob);
  const [mailEnabled, setMailEnabled] = useState(configured);
  const [logoAvailable, setLogoAvailable] = useState(logoEnabled);
  const [pending, setPending] = useState(false);
  const [logoUpload, setLogoUpload] = useState(null);
  const canUploadLogo = logoAvailable ?? logoEnabled;
  useEffect(() => { dialog.current.showModal(); }, []);

  return <dialog ref={dialog} onClose={onClose} onCancel={event => { if (pending) event.preventDefault(); }}
    className={job ? undefined : 'job-posting-dialog job-posting-fullscreen'} aria-labelledby="staff-posting-title">
    <div className="dialog-heading">
      <h2 id="staff-posting-title">{job ? 'Konfirmasi pengiriman email' : 'Posting lowongan atas nama perusahaan'}</h2>
      <button className="save-icon" type="button" disabled={pending} aria-label="Tutup" onClick={() => dialog.current.close()}><X size={20} /></button>
    </div>
    {job ? <>
      {(canUploadLogo || logoUpload || job.logoUrl) && (
        <CompanyLogoUpload endpoint={endpoint + '/' + job.id + '/logo'} logoUrl={job.logoUrl}
          initialFile={logoUpload?.file} initialError={logoUpload?.error} disabled={pending || !canUploadLogo} onPending={setPending}
          onSaved={logoUrl => { setJob(previous => ({ ...previous, logoUrl })); onChange(); }} />
      )}
      <EmailConfirmation key={job.id} job={job} mailEnabled={mailEnabled} onPending={setPending} disabled={pending}
        onSent={updated => { setJob(updated); onChange(); }} />
      <button className="secondary more-jobs" type="button" disabled={pending} onClick={() => dialog.current.close()}>
        {job.notifiedAt ? 'Selesai' : 'Tutup dan kirim nanti'}
      </button>
    </> : <PostingForm categories={categories} logoEnabled={canUploadLogo} canSearchAllTags={canSearchAllTags} onPending={setPending} onSaved={data => {
      setJob(data.job);
      setMailEnabled(data.mailEnabled);
      setLogoAvailable(data.logoEnabled);
      if (data.logoError) setLogoUpload({ error: data.logoError, file: data.logoFile });
      onChange();
    }} />}
  </dialog>;
}

export default function StaffPosting({ categories, canSearchAllTags = false }) {
  const [dialog, setDialog] = useState(null);
  const [editId, setEditId] = useState(null);
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState('');
  const data = useLocationList(endpoint + '?revision=' + revision, null);

  return <section className="dashboard-panel">
    <h2>Posting lowongan atas nama perusahaan</h2>
    <button className="primary" type="button" onClick={() => setDialog({ job: null })}><Plus size={16} /> Buat iklan lowongan</button>
    {data?.error && <p role="alert">{data.error}</p>}
    {data?.items?.posts.length > 0 && <ul className="company-list">
      {data.items.posts.map(post => <li key={post.id}>
        <div><strong>{post.title}</strong><p>{post.company} · {post.notifiedAt ? 'Email sudah dikirim' : 'Email belum dikirim'}</p></div>
        <div className="account-actions">
          <button className="secondary" type="button" onClick={() => setEditId(post.id)}>Detail dan edit</button>
          <button className="secondary" type="button" onClick={() => setDialog({ job: post })}>Email iklan</button>
        </div>
      </li>)}
    </ul>}
    {dialog && <PostingDialog categories={categories} initialJob={dialog.job} configured={data?.items?.mailEnabled}
      logoEnabled={data?.items?.logoEnabled} canSearchAllTags={canSearchAllTags}
      onChange={() => setRevision(value => value + 1)} onClose={() => setDialog(null)} />}
    {notice && <p role="status">{notice}</p>}
    {editId && <JobEditDialog id={editId} categories={categories} onClose={() => setEditId(null)} onSaved={() => {
      setRevision(value => value + 1);
      setNotice('Perubahan lowongan disimpan.');
    }} />}
  </section>;
}
