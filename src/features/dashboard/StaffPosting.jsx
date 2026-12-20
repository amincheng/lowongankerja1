import React, { useEffect, useRef, useState } from 'react';
import EmploymentTypeOptions from "../jobs/EmploymentTypeOptions.jsx";
import { Plus, X } from 'lucide-react';
import { requestJson } from '../../shared/http.js';
import { useLocationList } from '../../shared/LocationRegion.jsx';
import SuggestionInput from '../../shared/SuggestionInput.jsx';
import JobLocationField, { emptyWorkLocation } from '../employer/JobLocationField.jsx';
import { RecruitmentFields, recruitmentFormValues } from '../recruitment/fields.jsx';
import EmployerTypeField from '../employer/EmployerTypeField.jsx';
import CompanyLogoUpload, { LogoFileField, uploadLogo } from '../employer/CompanyLogoUpload.jsx';
import JobContentEditor, { jobEditorValues } from '../jobs/JobContentEditor.jsx';
import JobScheduleFields, { wibDisplay } from '../jobs/JobScheduleFields.jsx';
import JobSalaryField from '../jobs/JobSalaryField.jsx';
import JobEditDialog from './JobEditDialog.jsx';
import { jobTitleLimit } from '../../../server/job-title.js';

const endpoint = '/api/auth/management/staff-postings';
const json = body => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

function PostingForm({ categories, logoEnabled, canSearchAllTags, onSaved, onPending }) {
  const requestKey = useRef(null);
  const sequence = useRef(1);
  const [category, setCategory] = useState('');
  const [subcategory, setSubcategory] = useState('');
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
      <legend>Pemberi Kerja</legend>
      <EmployerTypeField value={employerType} onChange={event => setEmployerType(event.target.value)} disabled={pending} />
      <div className="form-columns">
        <label>{employerType === 'individual' ? 'Nama pemberi kerja' : 'Nama perusahaan'}
          <input name="company" maxLength={120} required />
        </label>
        <label>Email Akun Pemberi Kerja<input name="email" type="email" maxLength={254} required /></label>
        <label>Alamat Website Perusahaan (Opsional)
          <input name="companyWebsite" type="url" maxLength={500} placeholder="https://perusahaan.co.id" />
        </label>
        <label>Nomor WhatsApp Perusahaan (Opsional)
          <input name="companyWhatsapp" type="tel" maxLength={35} placeholder="081234567890 atau +6281234567890" />
        </label>
      </div>
      <small>Untuk profil yang sudah ada, isian ini melengkapi kontak perusahaan yang masih kosong.</small>
      <label>Bidang Usaha (Opsional)<input name="industry" maxLength={120} /></label>
      <JobContentEditor label="Profil pemberi kerja" name="companyProfileBlocks" limit={3000} required links disabled={pending} />
      <LogoFileField onChange={setLogo} disabled={pending || !logoEnabled} />
      {!logoEnabled && <p>Unggahan logo tersedia setelah R2 dikonfigurasi.</p>}
    </fieldset>
    <fieldset className="profile-fields" disabled={pending}>
      <legend>Detail Lowongan</legend>
      <JobContentEditor label="Kata-kata pembukaan" name="openingBlocks" limit={1000} required links disabled={pending} />
      <label>Judul Posisi (maksimal {jobTitleLimit} karakter)<input name="title" maxLength={jobTitleLimit} required /></label>
      <div className="form-columns">
        <SuggestionInput label="Kategori" name="category" value={category} required showAllOnOpen disabled={pending}
          options={categories.map(({ name }) => ({ value: name, name }))}
          onChange={value => {
            if (value === category) return;
            setCategory(value);
            setSubcategory('');
          }} />
        <SuggestionInput key={category} label="Subkategori" name="subcategoryId" value={subcategory} required showAllOnOpen
          disabled={pending || !category} placeholder={category ? undefined : 'Pilih kategori dahulu'}
          options={subcategories.map(({ id, name }) => ({ value: String(id), name }))} onChange={setSubcategory} />
        <label>Tipe Kerja<select name="employmentType" defaultValue="" required>
          <EmploymentTypeOptions empty="Pilih tipe kerja" />
        </select></label>
        <label>Cara Kerja<select name="arrangement"><option>Di kantor</option><option>Hybrid</option><option>Remote</option></select></label>
      </div>
      <JobSalaryField />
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
      <JobContentEditor label="Persyaratan" name="requirementsBlocks" limit={2000} required links disabled={pending} />
      <JobContentEditor label="Deskripsi pekerjaan" name="descriptionBlocks" limit={3000} links disabled={pending} />
      <label>Petunjuk Cara Melamar
        <textarea name="applicationInstructions" rows={3} maxLength={1500} required />
        <small>Petunjuk ini tampil di halaman publik setelah lowongan tayang.</small>
      </label>
      <JobScheduleFields />
      <RecruitmentFields catalog={skills?.items ?? []} skillIds={skillIds} onSkillsChange={setSkillIds} suggestSkills />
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
    {job.isPublic && <a href={job.url} className="dashboard-link" target="_blank" rel="noreferrer">Buka Iklan</a>}
    <label>Alamat Email Penerima<input type="email" value={to} onChange={event => setTo(event.target.value)}
      maxLength={254} disabled={pending || disabled} required /></label>
    {test && <p>Subjek diberi tanda [TES]. {job.needsSetup
      ? 'Sandi asli pada email pertama diganti dengan sandi contoh.'
      : 'Isi email sama dengan yang akan diterima perusahaan.'}</p>}
    {!test && <p>{job.needsSetup ? 'Email berisi tautan iklan, email akun, dan kata sandi awal tanpa masa kedaluwarsa.' :
      'Email berisi tautan iklan dan alamat akun. Pemberi kerja masuk dengan kata sandinya sendiri.'}</p>}
    {job.notifiedAt && <p>Terakhir dikirim ke perusahaan {wibDisplay(job.notifiedAt)}.</p>}
    {job.testSentAt && <p>Terakhir dikirim sebagai tes {wibDisplay(job.testSentAt)}.</p>}
    {!job.isPublic && <p role="status">{job.scheduled
      ? 'Iklan mulai tayang ' + wibDisplay(job.listingStartsAt) + '. Tautan bisa dikirim setelah iklan tayang.'
      : 'Aktifkan iklan sebelum mengirim tautannya.'}</p>}
    {!mailEnabled && <p role="status">Pengiriman tersedia setelah SMTP dikonfigurasi.</p>}
    {error && <p className="error" role="alert">{error}</p>}
    {message && <p className="success" role="status">{message}</p>}
    <button className="primary" disabled={pending || disabled || !mailEnabled || !job.isPublic}>
      {pending ? 'Mengirim…' : test ? (job.testSentAt ? 'Kirim Ulang Email Tes' : 'Kirim Email Tes') :
        (job.notifiedAt ? 'Kirim Ulang Email ke Perusahaan' : 'Kirim Email ke Perusahaan')}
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
      <h2 id="staff-posting-title">{job ? 'Konfirmasi Pengiriman Email' : 'Posting Lowongan atas Nama Perusahaan'}</h2>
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
        {job.notifiedAt ? 'Selesai' : 'Tutup dan Kirim Nanti'}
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
  const [before, setBefore] = useState(null);
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState('');
  const params = new URLSearchParams({ revision });
  if (before) params.set('before', before);
  const data = useLocationList(endpoint + '?' + params, null);

  return <section className="dashboard-panel">
    <h2>Posting Lowongan atas Nama Perusahaan</h2>
    <button className="primary" type="button" onClick={() => setDialog({ job: null })}><Plus size={16} /> Buat Iklan Lowongan</button>
    {data?.error && <p role="alert">{data.error}</p>}
    {data?.items?.posts.length > 0 && <ul className="company-list">
      {data.items.posts.map(post => <li key={post.id}>
        <div><strong>{post.title}</strong><p>{post.company} · {post.notifiedAt ? 'Email sudah dikirim' : 'Email belum dikirim'}</p></div>
        <div className="account-actions">
          <button className="secondary" type="button" onClick={() => setEditId(post.id)}>Detail dan Edit</button>
          <button className="secondary" type="button" onClick={() => setDialog({ job: post })}>Email Iklan</button>
        </div>
      </li>)}
    </ul>}
    {(before || data?.items?.next) && <nav className="account-actions" aria-label="Halaman posting lowongan">
      {before && <button className="secondary" type="button" onClick={() => setBefore(null)}>Lowongan Terbaru</button>}
      {data?.items?.next && <button className="secondary" type="button"
        onClick={() => setBefore(data.items.next)}>Lowongan Lebih Lama</button>}
    </nav>}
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
