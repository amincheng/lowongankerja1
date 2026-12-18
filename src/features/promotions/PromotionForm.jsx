import React, { useId, useRef, useState } from 'react';
import { promotionPath } from '../../../server/public-slug.js';
import CandidatePortrait from '../storage/CandidatePortrait.jsx';
import { maxCvBytes } from '../storage/CandidateCvUpload.jsx';
import { useLocationList } from '../../shared/LocationRegion.jsx';
import { requestJson } from '../../shared/http.js';
import { displayWhatsApp, normalizeIndonesianMobile } from '../../../server/indonesian-mobile.js';
import { promotionHeadlineLimit, promotionSummaryLength, promotionWordCount, promotionWordLimit } from '../../../server/promotion-word-limit.js';
import { PromotionExamplesDialog, promotionExampleTitles } from './PromotionExamples.jsx';
import PromotionDomicile, { domicileReady, domicileValue, initialDomicile } from './PromotionDomicile.jsx';
import JobContentEditor from '../jobs/JobContentEditor.jsx';
import SkillPicker from './SkillPicker.jsx';
import {
  availabilityOptions, educationOptions, experienceOptions, genderOptions, jsonOptions, OptionField,
  ownApi, promotionPaymentDuration, promotionStatuses, RegionField, rupiah, TaxonomyFields, Toggle, usePromotionCatalog, wibDate
} from './PromotionFields.jsx';

const imageTypes = ['image/jpeg', 'image/png', 'image/webp'];
const cvApi = ownApi + '/cv';
const approvalMessage = 'Iklan Cari Kerja akan tayang setelah mendapatkan persetujuan dari admin Lowongan1.';
const initialFields = {
  displayName: '', headline: '', summary: '', category: '', subcategoryId: null, domicile: null, preferredCities: [],
  relocate: false, liveIn: false, employmentTypes: [], experience: '', education: null, salaryMin: null, salaryMax: null,
  negotiable: false, skillIds: [], availability: '', age: null, gender: null, whatsapp: '', whatsappVisible: false,
  chatAllowed: true, contactEmail: '', emailAllowed: false, shareCv: false
};
export default function PromotionForm({ initial }) {
  const hintsId = useId();
  const newDraft = useRef(null);
  const [promotion, setPromotion] = useState(initial.promotion);
  const [fields, setFields] = useState(() => {
    const { details, ...rest } = initial.promotion ?? {};
    const hasDraft = rest.displayName || rest.headline || rest.summary || rest.location ||
      Object.keys(details ?? {}).length > 0;
    const saved = hasDraft ? { ...rest, ...details } : initial.suggestions;
    return { ...initialFields, ...saved, domicile: initialDomicile(saved?.domicile, initial.suggestions?.countryCode),
      whatsapp: displayWhatsApp(saved?.whatsapp || initial.suggestions?.whatsapp || ''),
      contactEmail: rest.contactEmail || initial.accountEmail || '', emailAllowed: Boolean(rest.contactEmail) };
  });
  const [savedFields, setSavedFields] = useState(fields);
  const [initialSummary] = useState(() => ({ text: fields.summary, blocks: fields.summaryBlocks }));
  const [busy, setBusy] = useState(false);
  const [showExamples, setShowExamples] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [statusChoice, setStatusChoice] = useState('');
  const [cvRevision, setCvRevision] = useState(0);
  const catalog = usePromotionCatalog();
  const cv = useLocationList(cvApi + '?refresh=' + cvRevision, null);
  const published = promotion?.status === 'active';
  const waitingForReview = promotion?.status === 'pending_review';
  const needsResubmission = ['changes_requested', 'rejected'].includes(promotion?.status);
  const hasChanges = waitingForReview && JSON.stringify(fields) !== JSON.stringify(savedFields);
  const headlineLimitExceeded = fields.headline.length > promotionHeadlineLimit;
  const wordCount = promotionWordCount(fields.summary);
  const wordLimitExceeded = wordCount > promotionWordLimit;
  const summaryLengthExceeded = fields.summary.length > promotionSummaryLength;
  const contentLimitExceeded = headlineLimitExceeded || wordLimitExceeded || summaryLengthExceeded;
  const enteredNumber = normalizeIndonesianMobile(fields.whatsapp) ?? fields.whatsapp.trim();
  const awaitingPayment = promotion?.status === 'awaiting_payment';
  const paidExpired = promotion?.paidAt && promotion.status === 'expired';
  const quotaFull = initial.freeUsed >= initial.freeLimit;
  const adUrl = (path = '', ad = promotion?.code) => ownApi + path + (ad ? '?ad=' + ad : '');

  async function ensureAdCode() {
    if (promotion?.code) return promotion.code;
    newDraft.current ??= { code: crypto.randomUUID(), created: false };
    if (!newDraft.current.created) {
      await requestJson(ownApi + '/ads', jsonOptions('POST', { code: newDraft.current.code }));
      newDraft.current.created = true;
    }
    return newDraft.current.code;
  }

  function updated(saved) {
    if (saved.status !== promotion?.status) setStatusChoice('');
    setPromotion(saved);
  }

  function update(name, value) {
    setFields(previous => ({ ...previous, [name]: value }));
  }

  function toggleType(name, checked) {
    update('employmentTypes', checked ? [...fields.employmentTypes, name] : fields.employmentTypes.filter(type => type !== name));
  }

  async function perform(action) {
    setBusy(true);
    setFeedback(null);
    try {
      setFeedback({ message: await action() });
    } catch (error) {
      setFeedback({ error: error.message });
    } finally {
      setBusy(false);
    }
  }

  function body(publish) {
    return {
      ...fields, domicile: domicileValue(fields.domicile), preferredCities: fields.preferredCities.map(city => city.key),
      category: fields.category ?? '', whatsapp: fields.whatsappVisible ? enteredNumber : '',
      contactEmail: fields.emailAllowed ? fields.contactEmail.trim() : null,
      shareCv: Boolean(fields.shareCv && cv?.items?.document), publish
    };
  }

  async function save(publish) {
    if (headlineLimitExceeded) throw new Error('Judul iklan Cari Kerja maksimal 80 karakter.');
    if (wordLimitExceeded) throw new Error('Ringkasan diri dan pengalaman maksimal 500 kata.');
    if (summaryLengthExceeded) throw new Error('Ringkasan diri dan pengalaman terlalu panjang.');
    const { promotion: saved } = await requestJson(adUrl('', await ensureAdCode()), jsonOptions('PUT', body(publish)));
    setSavedFields(fields);
    setStatusChoice('');
    updated(saved);
    return saved;
  }

  function change(path, options, message) {
    perform(async () => {
      const { promotion: saved } = await requestJson(adUrl(path, await ensureAdCode()), options);
      updated(saved);
      return saved.status === 'pending_review' ? message + ' Iklan menunggu moderasi ulang.' : message;
    });
  }

  function uploadPhoto(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!imageTypes.includes(file.type) || file.size > 4 * 1024 * 1024) {
      setFeedback({ error: 'Pilih foto JPEG, PNG, atau WebP dengan ukuran awal maksimal 4 MB.' });
      return;
    }
    change('/photo', { method: 'PUT', headers: { 'Content-Type': file.type }, body: file }, 'Foto disimpan.');
  }

  function uploadCv(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf') || file.size > maxCvBytes) {
      setFeedback({ error: 'Pilih CV PDF dengan ukuran maksimal 2 MB.' });
      return;
    }
    if (!promotion?.displayName && !fields.displayName.trim()) {
      setFeedback({ error: 'Isi nama tampil sebelum mengunggah CV.' });
      return;
    }
    perform(async () => {
      if (!promotion?.displayName) await save(false);
      await requestJson(cvApi, {
        method: 'PUT', headers: { 'Content-Type': 'application/pdf', 'X-File-Name': encodeURIComponent(file.name) }, body: file
      });
      update('shareCv', false);
      setCvRevision(value => value + 1);
      return 'CV diunggah ke profil. Aktifkan bagikan CV dan simpan iklan bila Anda ingin perekrut dapat mengunduhnya.';
    });
  }

  const number = (name, value) => update(name, value === '' ? null : Number(value));

  function submit(event) {
    event.preventDefault();
    if (statusChoice === 'hide' || statusChoice === 'hired') {
      if (JSON.stringify(fields) !== JSON.stringify(savedFields) &&
          !window.confirm('Ubah status tanpa menyimpan perubahan isi iklan?')) return;
      const hired = statusChoice === 'hired';
      change('/' + statusChoice, { method: 'POST' }, hired ? 'Status diubah menjadi Sudah dapat kerja.' : 'Iklan ditarik dan disimpan sebagai draf.');
      return;
    }
    if (!statusChoice || (waitingForReview && !hasChanges) || !event.currentTarget.reportValidity()) return;
    const publish = statusChoice === 'publish';
    if (publish && !domicileReady(fields.domicile)) {
      setFeedback({ error: fields.domicile.countryCode === 'ID'
        ? 'Pilih provinsi, kabupaten/kota, dan kecamatan domisili.'
        : 'Pilih negara dan isi nama kota domisili.' });
      return;
    }
    if (fields.emailAllowed && !fields.contactEmail.trim()) {
      setFeedback({ error: 'Isi alamat email untuk kontak, atau hapus centang Lewat email.' });
      return;
    }
    if (fields.whatsappVisible && !enteredNumber) {
      setFeedback({ error: 'Isi nomor WhatsApp untuk kontak, atau hapus centang Lewat WhatsApp.' });
      return;
    }
    if (publish && !fields.chatAllowed && !fields.emailAllowed && !fields.whatsappVisible) {
      setFeedback({ error: 'Aktifkan minimal satu cara untuk dihubungi.' });
      return;
    }
    perform(async () => {
      const saved = await save(publish);
      if (saved.status === 'awaiting_payment') return 'Pembayaran perlu dikonfirmasi sebelum iklan ditinjau. ' + approvalMessage;
      return publish ? approvalMessage : 'Draf disimpan.';
    });
  }

  const whatsappField = <label>Nomor WhatsApp
    <input type="tel" maxLength={35} autoComplete="tel"
      placeholder={fields.domicile.countryCode === 'ID' ? 'Contoh 081234567890' : 'Contoh +60123456789'} value={fields.whatsapp}
      onChange={event => update('whatsapp', event.target.value)}
      onBlur={() => update('whatsapp', displayWhatsApp(fields.whatsapp.trim()))} />
  </label>;

  return <div className="dashboard-panel promotion-editor">
    {promotion && <div className="promotion-editor-heading">
      <strong>{promotionStatuses[promotion.status]}</strong>
      {promotion?.expiresAt && <span>Akhir tayang iklan berbayar {wibDate(promotion.expiresAt)}</span>}
    </div>}
    {promotion?.reviewMessage && <section className="profile-fields">
      <strong>Pesan admin {promotion.reviewedAt && '· ' + wibDate(promotion.reviewedAt)}</strong>
      <p className="promotion-summary">{promotion.reviewMessage}</p>
      {needsResubmission && <p>Perbaiki iklan sesuai catatan sebelum mengajukannya kembali.</p>}
    </section>}
    {published && <p>Setelah perubahan disimpan, iklan berhenti tayang sementara sampai disetujui pengelola.</p>}
    {waitingForReview && !feedback?.message && <p>{approvalMessage}</p>}
    {quotaFull && !published && !waitingForReview && !promotion?.paidAt && !awaitingPayment && <p>{initial.paymentAvailable
      ? 'Iklan tambahan berbayar ' + rupiah(initial.priceRupiah) + '. Lengkapi iklan untuk mendapatkan kode dan petunjuk transfer.'
      : 'Pembayaran iklan tambahan belum tersedia. Buka Iklan Cari Kerja Saya untuk mengelola iklan sebelumnya.'}</p>}
    {awaitingPayment && <section className="profile-fields">
      <h3>Pembayaran Iklan Tambahan</h3>
      {promotion.paymentWhatsappPhone ? <>
        <p>Transfer {rupiah(promotion.paymentAmount)} ke nomor e-wallet <strong>{displayWhatsApp(promotion.paymentPhone)}</strong>
          {' '}melalui GoPay, OVO, atau ShopeePay.</p>
        <p>Kirim kode iklan <strong>{promotion.code}</strong> dan bukti pembayaran ke WhatsApp Super Admin
          {' '}<strong>{displayWhatsApp(promotion.paymentWhatsappPhone)}</strong>.</p>
        <a className="secondary" href={'https://wa.me/' + promotion.paymentWhatsappPhone.slice(1) + '?text=' +
          encodeURIComponent('Halo, saya ingin mengonfirmasi pembayaran iklan Cari Kerja ' + promotion.code +
            ' sebesar ' + rupiah(promotion.paymentAmount) + '.')} target="_blank" rel="noopener noreferrer">Konfirmasi via WhatsApp</a>
      </> : <p>Nomor WhatsApp konfirmasi belum tersedia. Simpan kode iklan <strong>{promotion.code}</strong> dan tunggu hingga nomor tersedia sebelum transfer.</p>}
      <p>Iklan tayang selama {promotionPaymentDuration(promotion)} setelah pengelola mengonfirmasi pembayaran.</p>
    </section>}
    {paidExpired && <p>Masa iklan berbayar sudah habis. Buat iklan baru untuk kembali tayang.</p>}
    {catalog.error && <p className="error" role="alert">{catalog.error}</p>}
    <form className="application" onSubmit={submit}>
      <fieldset className="profile-fields" disabled={busy}>
        <legend>Data Wajib</legend>
        <button className="secondary promotion-examples-trigger" type="button" aria-haspopup="dialog"
          onClick={() => setShowExamples(true)}>Lihat 10 contoh iklan Cari Kerja</button>
        <div className="promotion-field">
          <label>Judul iklan / posisi yang dicari
            <input maxLength={promotionHeadlineLimit} value={fields.headline} aria-invalid={headlineLimitExceeded}
              aria-describedby={hintsId + '-headline-length ' + hintsId + '-headline'}
              onChange={event => update('headline', event.target.value)} />
          </label>
          <small id={hintsId + '-headline-length'} className={headlineLimitExceeded ? 'error' : undefined}>
            {fields.headline.length} dari {promotionHeadlineLimit} karakter.
          </small>
          <div id={hintsId + '-headline'} className="promotion-title-examples">
            <small>Contoh judul</small>
            <ul>{promotionExampleTitles.slice(0, 3).map(title => <li key={title}>{title}</li>)}</ul>
          </div>
          <details className="promotion-title-examples">
            <summary>Lihat 20 Contoh Judul</summary>
            <ol>{promotionExampleTitles.map(title => <li key={title}>
              <button type="button" className="promotion-example-title" onClick={() => update('headline', title)}>{title}</button>
            </li>)}</ol>
          </details>
        </div>
        <TaxonomyFields categories={catalog.categories} category={fields.category} subcategory={fields.subcategoryId}
          onCategory={category => setFields(previous => ({ ...previous, category, subcategoryId: null }))}
          onSubcategory={value => number('subcategoryId', value)} />
        <small>Pilih bidang lalu posisi yang paling sesuai. Misalnya Ritel, F&amp;B &amp; Perhotelan → Kasir &amp; Pramuniaga Toko.</small>
        <label>Nama lengkap atau nama panggilan
          <input maxLength={100} value={fields.displayName} placeholder="Contoh Siti R."
            onChange={event => update('displayName', event.target.value)} />
        </label>
        <PromotionDomicile region={fields.domicile} onChange={value => update('domicile', value)} />
        {promotion?.location && !promotion.details?.domicile && <p>Lokasi tersimpan sebelumnya {promotion.location}</p>}
        <RegionField label="Lokasi penempatan yang diminati" scope="candidate" multiple
          hint="Pilih hingga 12 lokasi. Bisa berupa kota atau kabupaten, provinsi, atau grup wilayah seperti Jabodetabek."
          onChange={location => {
            if (fields.preferredCities.length < 12 && !fields.preferredCities.some(item => item.key === location.key)) {
              update('preferredCities', [...fields.preferredCities, location]);
            }
          }} />
        {fields.preferredCities.length > 0 && <ul className="promotion-chips">{fields.preferredCities.map(location =>
          <li key={location.key}><button type="button" onClick={() =>
            update('preferredCities', fields.preferredCities.filter(item => item.key !== location.key))}>
            {location.name} <span aria-label="Hapus">×</span></button></li>)}</ul>}
        <Toggle checked={fields.relocate} onChange={value => update('relocate', value)}>Bersedia ditempatkan di luar kota</Toggle>
        <Toggle checked={fields.liveIn} onChange={value => update('liveIn', value)}>Bersedia menginap / tinggal dalam</Toggle>
        <fieldset className="promotion-options">
          <legend>Jenis Kerja yang Dicari</legend>
          <small>Boleh pilih lebih dari satu, misalnya Paruh waktu dan Harian / Lepas.</small>
          {catalog.employmentTypes.map(({ name }) => <Toggle key={name} checked={fields.employmentTypes.includes(name)}
            onChange={checked => toggleType(name, checked)}>{name}</Toggle>)}
        </fieldset>
        <div className="form-columns">
          <OptionField label="Lama pengalaman" options={experienceOptions} value={fields.experience} onChange={value => update('experience', value)} />
          <OptionField label="Pendidikan terakhir" options={educationOptions} value={fields.education} onChange={value => number('education', value)} />
        </div>
        <small>Untuk lama pengalaman, gunakan pekerjaan yang relevan. Magang di kasir selama enam bulan masuk pilihan Kurang dari 1 tahun.</small>
        <div className="promotion-field promotion-summary-editor">
          <JobContentEditor label="Ringkasan diri dan pengalaman" name="summaryBlocks" limit={promotionSummaryLength}
            required disabled={busy} initialBlocks={initialSummary.blocks} initialText={initialSummary.text} showCharacterCount={false}
            describedBy={hintsId + '-summary ' + hintsId + '-words'} invalid={wordLimitExceeded}
            onContentChange={(summaryBlocks, summary) => setFields(previous => ({ ...previous, summary, summaryBlocks }))} />
          <small id={hintsId + '-summary'}>Contoh “Saya bekerja sebagai kasir minimarket selama dua tahun. Setiap hari saya melayani pembayaran tunai dan QRIS, mencatat retur, dan mencocokkan uang dengan laporan kas. Saya terbiasa bekerja dengan jadwal bergilir dan siap mulai minggu depan di Bandung.”</small>
          <small id={hintsId + '-words'} className={wordLimitExceeded ? 'error' : undefined}>
            {wordCount} dari {promotionWordLimit} kata.
          </small>
          {summaryLengthExceeded && !wordLimitExceeded && <small className="error" role="status">
            Ringkasan terlalu panjang. Pendekkan isi ringkasan untuk melanjutkan.
          </small>}
        </div>
      </fieldset>

      <fieldset className="profile-fields" disabled={busy}>
        <legend>Data Opsional</legend>
        <div className="promotion-photo-editor">
          <CandidatePortrait photoUrl={promotion?.photoUrl} />
          <div>
            <label>Foto profil<input type="file" accept={imageTypes.join(',')} disabled={!initial.photoEnabled} onChange={uploadPhoto} /></label>
            <p>{initial.photoEnabled ? 'Foto diperkecil hingga di bawah 100 KB.' : 'Penyimpanan foto belum dikonfigurasi.'}</p>
            {initial.hasProfilePhoto && initial.photoEnabled && <button className="secondary" type="button" disabled={busy}
              onClick={() => change('/photo/from-profile', { method: 'POST' }, 'Foto profil dipakai pada iklan.')}>
              Pakai foto profil
            </button>}
            {promotion?.photoUrl && <button className="secondary" type="button"
              onClick={() => change('/photo', { method: 'DELETE' }, 'Foto dihapus.')}>Hapus foto</button>}
          </div>
        </div>
        <div className="form-columns">
          {[['salaryMin', 'Ekspektasi gaji minimum (Rp)', '3500000'], ['salaryMax', 'Ekspektasi gaji maksimum (Rp)', '4500000']]
            .map(([name, label, example]) => <label key={name}>{label}
              <input type="number" min="0" max="1000000000" value={fields[name] ?? ''} placeholder={example}
                aria-describedby={hintsId + '-salary'} onChange={event => number(name, event.target.value)} />
            </label>)}
        </div>
        <small id={hintsId + '-salary'}>Tulis angka tanpa titik atau “Rp”. Misalnya 3500000 sampai 4500000.</small>
        <Toggle checked={fields.negotiable} onChange={value => update('negotiable', value)}>Gaji dapat dinegosiasikan / sesuai UMR</Toggle>
        <SkillPicker label="Keahlian" placeholder="Contoh Microsoft Excel, SIM A, atau accounting"
          catalog={catalog.skills} skillIds={fields.skillIds} onSkillsChange={ids => update('skillIds', ids)} />
        <small>Ketik nama keahlian, lalu pilih dari saran. Anda dapat menambahkan beberapa keahlian.</small>
        <div className="form-columns">
          <label>Usia<input type="number" min="15" max="100" value={fields.age ?? ''}
            onChange={event => number('age', event.target.value)} /></label>
          <OptionField label="Jenis kelamin" options={genderOptions} value={fields.gender}
            onChange={value => update('gender', value || null)} />
          <OptionField label="Ketersediaan mulai kerja" options={availabilityOptions} value={fields.availability}
            onChange={value => update('availability', value)} />
        </div>
        <div className="promotion-field">
          <label>CV PDF<input type="file" accept="application/pdf,.pdf" aria-describedby={hintsId + '-cv'}
            disabled={!cv?.items?.enabled} onChange={uploadCv} /></label>
          <small id={hintsId + '-cv'}>Contoh nama berkas CV-Siti.pdf. Ukuran maksimal 2 MB.</small>
        </div>
        {cv?.items?.document ? <>
          <p>CV aktif di profil {cv.items.document.filename}</p>
          <Toggle checked={fields.shareCv} onChange={value => update('shareCv', value)}>Bagikan CV ini dengan perekrut yang Anda setujui untuk melihat profil lengkap</Toggle>
        </> : cv?.items && !cv.items.enabled ? <p>Penyimpanan dokumen belum dikonfigurasi.</p> : null}
        {cv?.error && <p className="error">{cv.error}</p>}
      </fieldset>

      <fieldset className="profile-fields" disabled={busy}>
        <legend>Kontak dan Privasi</legend>
        <Toggle checked={fields.chatAllowed} onChange={value => update('chatAllowed', value)}>Chat lewat Lowongan1</Toggle>
        <Toggle checked={fields.emailAllowed} onChange={value => update('emailAllowed', value)}>Lewat email</Toggle>
        {fields.emailAllowed && <label>Email kontak
          <input type="email" autoComplete="email" maxLength={254} value={fields.contactEmail}
            onChange={event => update('contactEmail', event.target.value)} />
        </label>}
        <Toggle checked={fields.whatsappVisible} onChange={value => update('whatsappVisible', value)}>Lewat WhatsApp</Toggle>
        {fields.whatsappVisible && whatsappField}
        <small>Isi iklan dapat dilihat pengunjung saat tayang. Email dan WhatsApp yang diaktifkan hanya bisa dibuka oleh pemberi kerja yang masuk dengan akun aktif.</small>
      </fieldset>

      <div className="account-actions">
        <label>Status
          <select value={statusChoice} onChange={event => setStatusChoice(event.target.value)} disabled={busy}>
            <option value="">{promotionStatuses[promotion?.status] ?? 'Draf baru'}</option>
            {!published && !waitingForReview && !awaitingPayment && !paidExpired && <option value="draft">Draf · Simpan isian</option>}
            {(!waitingForReview || hasChanges) && !paidExpired && promotion?.status !== 'hidden' &&
              <option value="publish">{awaitingPayment ? 'Menunggu pembayaran · Simpan perubahan' :
                published || waitingForReview ? 'Menunggu persetujuan · Ajukan perubahan' :
                quotaFull && !promotion?.paidAt && initial.paymentAvailable ? 'Menunggu pembayaran · Ajukan iklan tambahan' :
                'Menunggu persetujuan · Ajukan iklan'}</option>}
            {(published || waitingForReview) && <>
              <option value="hide">Draf · Tarik iklan</option>
              <option value="hired">Sudah dapat kerja</option>
            </>}
          </select>
        </label>
        <button className="primary" type="submit" formNoValidate disabled={busy || !statusChoice ||
          (['draft', 'publish'].includes(statusChoice) && contentLimitExceeded) ||
          (statusChoice === 'publish' && waitingForReview && !hasChanges)}>Simpan</button>
      </div>
      {published && <a className="dashboard-link" href={promotionPath(promotion.headline, promotion.id)}>Lihat iklan yang terbit</a>}
      {feedback?.error && <p className="error" role="alert">{feedback.error}</p>}
      {feedback?.message && <p role="status">{feedback.message}</p>}
    </form>
    {showExamples && <PromotionExamplesDialog onClose={() => setShowExamples(false)} />}
  </div>;
}
