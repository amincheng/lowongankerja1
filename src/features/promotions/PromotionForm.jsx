import React, { useId, useState } from 'react';
import CandidatePortrait from '../storage/CandidatePortrait.jsx';
import { maxCvBytes } from '../storage/CandidateCvUpload.jsx';
import { useLocationList } from '../../shared/LocationRegion.jsx';
import { requestJson } from '../../shared/http.js';
import { displayWhatsApp, normalizeIndonesianMobile } from '../../../server/indonesian-mobile.js';
import { promotionHeadlineLimit, promotionSummaryLength, promotionWordCount, promotionWordLimit } from '../../../server/promotion-word-limit.js';
import { promotionExamplesPath, promotionExampleTitles } from './PromotionExamples.jsx';
import PromotionDomicile, { domicileReady, domicileValue, initialDomicile } from './PromotionDomicile.jsx';
import {
  availabilityOptions, directoryPath, educationOptions, experienceOptions, genderOptions, jsonOptions, OptionField,
  ownApi, promotionPaymentDuration, promotionStatuses, RegionField, rupiah, TaxonomyFields, Toggle, usePromotionCatalog, wibDate
} from './PromotionFields.jsx';

const imageTypes = ['image/jpeg', 'image/png', 'image/webp'];
const cvApi = ownApi + '/cv';
const initialFields = {
  displayName: '', headline: '', summary: '', category: '', subcategoryId: null, domicile: null, preferredCities: [],
  relocate: false, liveIn: false, employmentTypes: [], experience: '', education: null, salaryMin: null, salaryMax: null,
  negotiable: false, skillIds: [], availability: '', age: null, gender: null, whatsapp: '', whatsappVisible: false,
  chatAllowed: true, contactEmail: '', emailAllowed: false, shareCv: false
};
export default function PromotionForm({ initial, onChanged }) {
  const hintsId = useId();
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
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [code, setCode] = useState('');
  const [requested, setRequested] = useState(false);
  const [cvRevision, setCvRevision] = useState(0);
  const [skill, setSkill] = useState('');
  const catalog = usePromotionCatalog();
  const cv = useLocationList(cvApi + '?refresh=' + cvRevision, null);
  const published = promotion?.status === 'active';
  const headlineLimitExceeded = fields.headline.length > promotionHeadlineLimit;
  const wordCount = promotionWordCount(fields.summary);
  const wordLimitExceeded = wordCount > promotionWordLimit;
  const contentLimitExceeded = headlineLimitExceeded || wordLimitExceeded;
  const enteredNumber = normalizeIndonesianMobile(fields.whatsapp) ?? fields.whatsapp.trim();
  const matchingNumber = Boolean(promotion && promotion.whatsapp === enteredNumber);
  const verified = matchingNumber && promotion.whatsappVerified;
  const awaitingPayment = promotion?.status === 'awaiting_payment';
  const paidExpired = promotion?.paidAt && promotion.status === 'expired';
  const quotaFull = initial.freeUsed >= initial.freeLimit;
  const adUrl = (path = '', ad = promotion?.code) => ownApi + path + (ad ? '?ad=' + ad : '');

  function updated(saved) {
    setPromotion(saved);
    onChanged?.(saved);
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
      category: fields.category ?? '', whatsapp: enteredNumber,
      contactEmail: fields.emailAllowed ? fields.contactEmail.trim() : null,
      shareCv: Boolean(fields.shareCv && cv?.items?.document), publish
    };
  }

  async function save(publish) {
    if (headlineLimitExceeded) throw new Error('Judul iklan Cari Kerja maksimal 80 karakter.');
    if (wordLimitExceeded) throw new Error('Ringkasan diri dan pengalaman maksimal 500 kata.');
    const { promotion: saved } = await requestJson(adUrl(), jsonOptions('PUT', body(publish)));
    updated(saved);
    if (saved.whatsapp !== enteredNumber) update('whatsapp', displayWhatsApp(saved.whatsapp ?? ''));
    return saved;
  }

  function sendCode() {
    if (!fields.whatsapp.trim()) {
      setFeedback({ error: 'Isi nomor WhatsApp terlebih dahulu.' });
      return;
    }
    perform(async () => {
      const saved = matchingNumber ? promotion : await save(false);
      if (saved.whatsappVerified) return 'Nomor WhatsApp ini sudah terverifikasi pada iklan Anda.';
      await requestJson(adUrl('/whatsapp/send', saved.code), jsonOptions('POST', { whatsapp: saved.whatsapp }));
      setRequested(true);
      setCode('');
      return 'Kode verifikasi dikirim ke WhatsApp.';
    });
  }

  function checkCode() {
    perform(async () => {
      const { promotion: saved } = await requestJson(adUrl('/whatsapp/check'), jsonOptions('POST', { code: code.trim() }));
      updated(saved);
      setRequested(false);
      setCode('');
      return 'WhatsApp terverifikasi. Anda dapat menerbitkan iklan setelah data wajib lengkap.';
    });
  }

  function change(path, options, message) {
    perform(async () => {
      const { promotion: saved } = await requestJson(adUrl(path), options);
      updated(saved);
      return message;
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
    const publish = event.nativeEvent.submitter?.value === 'publish';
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
    perform(async () => {
      const saved = await save(publish);
      if (saved.status === 'awaiting_payment') return 'Iklan menunggu konfirmasi pembayaran.';
      return publish ? 'Iklan Cari Kerja tayang.' : 'Draf disimpan.';
    });
  }

  const whatsappField = <label>Nomor WhatsApp
    <input type="tel" maxLength={35} autoComplete="tel"
      placeholder={fields.domicile.countryCode === 'ID' ? 'Contoh 081234567890' : 'Contoh +60123456789'} value={fields.whatsapp}
      onChange={event => { update('whatsapp', event.target.value); setRequested(false); }}
      onBlur={() => update('whatsapp', displayWhatsApp(fields.whatsapp.trim()))} />
  </label>;

  return <div className="dashboard-panel promotion-editor">
    <div className="promotion-editor-heading">
      <strong>{promotionStatuses[promotion?.status ?? 'draft']}</strong>
      {promotion?.expiresAt && <span>Akhir tayang iklan berbayar {wibDate(promotion.expiresAt)}</span>}
    </div>
    <p>Kuota iklan gratis aktif per akun {initial.freeUsed} dari {initial.freeLimit}. Anda bisa mengedit iklan yang sudah tayang.</p>
    {quotaFull && !published && !promotion?.paidAt && !awaitingPayment && <p>{initial.paymentAvailable
      ? 'Iklan tambahan berbayar ' + rupiah(initial.priceRupiah) + '. Lengkapi iklan untuk mendapatkan kode dan petunjuk transfer.'
      : 'Pembayaran iklan tambahan belum tersedia. Edit iklan yang sudah tayang untuk memperbaruinya.'}</p>}
    {awaitingPayment && <section className="profile-fields">
      <h3>Pembayaran iklan tambahan</h3>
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
        <legend>Data wajib</legend>
        <a className="dashboard-link" href={promotionExamplesPath} target="_blank" rel="noopener">Lihat 10 contoh iklan Cari Kerja</a>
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
            <summary>Lihat 20 contoh judul</summary>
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
        <RegionField label="Kota penempatan yang diminati" scope="city" multiple
          hint="Pilih satu per satu, misalnya Bandung dan Cimahi. Anda juga bisa memilih opsi luar kota atau tinggal dalam di bawah."
          onChange={city => {
            if (fields.preferredCities.length < 12 && !fields.preferredCities.some(item => item.key === city.key)) {
              update('preferredCities', [...fields.preferredCities, city]);
            }
          }} />
        {fields.preferredCities.length > 0 && <ul className="promotion-chips">{fields.preferredCities.map(city =>
          <li key={city.key}><button type="button" onClick={() =>
            update('preferredCities', fields.preferredCities.filter(item => item.key !== city.key))}>
            {city.name} <span aria-label="Hapus">×</span></button></li>)}</ul>}
        <Toggle checked={fields.relocate} onChange={value => update('relocate', value)}>Bersedia ditempatkan di luar kota</Toggle>
        <Toggle checked={fields.liveIn} onChange={value => update('liveIn', value)}>Bersedia menginap / tinggal dalam</Toggle>
        <fieldset className="promotion-options">
          <legend>Jenis kerja yang dicari</legend>
          <small>Boleh pilih lebih dari satu, misalnya Paruh waktu dan Harian / Lepas.</small>
          {catalog.employmentTypes.map(({ name }) => <Toggle key={name} checked={fields.employmentTypes.includes(name)}
            onChange={checked => toggleType(name, checked)}>{name}</Toggle>)}
        </fieldset>
        <div className="form-columns">
          <OptionField label="Lama pengalaman" options={experienceOptions} value={fields.experience} onChange={value => update('experience', value)} />
          <OptionField label="Pendidikan terakhir" options={educationOptions} value={fields.education} onChange={value => number('education', value)} />
        </div>
        <small>Untuk lama pengalaman, gunakan pekerjaan yang relevan. Magang di kasir selama enam bulan masuk pilihan Kurang dari 1 tahun.</small>
        <div className="promotion-field">
          <label>Ringkasan diri dan pengalaman
            <textarea rows={11} maxLength={promotionSummaryLength} value={fields.summary}
              aria-describedby={hintsId + '-summary ' + hintsId + '-words'} aria-invalid={wordLimitExceeded}
              placeholder="Ceritakan pekerjaan yang pernah Anda lakukan, tugas utama, dan keterampilan yang dikuasai."
              onChange={event => update('summary', event.target.value)} />
          </label>
          <small id={hintsId + '-summary'}>Contoh “Saya bekerja sebagai kasir minimarket selama dua tahun. Setiap hari saya melayani pembayaran tunai dan QRIS, mencatat retur, dan mencocokkan uang dengan laporan kas. Saya terbiasa bekerja dengan jadwal bergilir dan siap mulai minggu depan di Bandung.”</small>
          <small id={hintsId + '-words'} className={wordLimitExceeded ? 'error' : undefined}>
            {wordCount} dari {promotionWordLimit} kata.
          </small>
        </div>
      </fieldset>

      <fieldset className="profile-fields" disabled={busy}>
        <legend>Data opsional</legend>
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
        <div className="promotion-skill">
          <OptionField label="Keahlian" options={catalog.skills.filter(item => !fields.skillIds.includes(item.id)).map(item => [item.id, item.name])}
            value={skill} onChange={setSkill} />
          <button type="button" className="secondary" disabled={!skill || fields.skillIds.length >= 20}
            onClick={() => { update('skillIds', [...fields.skillIds, Number(skill)]); setSkill(''); }}>Tambah keahlian</button>
        </div>
        <small>Pilih keahlian yang relevan, misalnya Microsoft Excel atau SIM A, lalu klik Tambah keahlian.</small>
        {fields.skillIds.length > 0 && <ul className="promotion-chips">{fields.skillIds.map(id => <li key={id}>
          <button type="button" onClick={() => update('skillIds', fields.skillIds.filter(value => value !== id))}>
            {catalog.skills.find(item => item.id === id)?.name ?? 'Keahlian tidak tersedia'} <span aria-label="Hapus">×</span>
          </button></li>)}</ul>}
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
          <Toggle checked={fields.shareCv} onChange={value => update('shareCv', value)}>Bagikan CV ini dengan perekrut yang Anda setujui untuk melihat detail</Toggle>
        </> : cv?.items && !cv.items.enabled ? <p>Penyimpanan dokumen belum dikonfigurasi.</p> : null}
        {cv?.error && <p className="error">{cv.error}</p>}
      </fieldset>

      <fieldset className="profile-fields" disabled={busy}>
        <legend>Kontak dan privasi</legend>
        <Toggle checked={fields.chatAllowed} onChange={value => update('chatAllowed', value)}>Chat lewat Lowongan1</Toggle>
        <Toggle checked={fields.emailAllowed} onChange={value => update('emailAllowed', value)}>Lewat email</Toggle>
        {fields.emailAllowed && <label>Email kontak
          <input type="email" autoComplete="email" maxLength={254} value={fields.contactEmail}
            onChange={event => update('contactEmail', event.target.value)} />
        </label>}
        <Toggle checked={fields.whatsappVisible} onChange={value => update('whatsappVisible', value)}>Lewat WhatsApp</Toggle>
        {fields.whatsappVisible && whatsappField}
        <small>Email tampil bagi perekrut yang Anda setujui untuk melihat detail. Nomor WhatsApp memerlukan persetujuan tersendiri.</small>
        <fieldset className="profile-fields promotion-verification">
          <legend>Verifikasi sebelum iklan tayang</legend>
          {!fields.whatsappVisible && whatsappField}
          <small>Nomor Indonesia tampil dalam format 08. Untuk nomor luar negeri, gunakan tanda + dan kode negara.
            Verifikasi diperlukan sebelum iklan tayang. Perekrut dapat meminta nomor jika Anda mengaktifkan kontak lewat WhatsApp.</small>
          {verified ? <p>Nomor WhatsApp terverifikasi.</p> : initial.whatsappEnabled ?
            <button className="secondary" type="button" onClick={sendCode}>{requested ? 'Kirim ulang kode' : 'Kirim kode WhatsApp'}</button> :
            <p>Verifikasi WhatsApp belum dikonfigurasi. Anda bisa menyimpan draf.</p>}
          {!verified && requested && <div className="promotion-skill">
            <label>Kode WhatsApp<input inputMode="numeric" autoComplete="one-time-code" value={code} maxLength={10}
              onChange={event => setCode(event.target.value)} /></label>
            <button className="secondary" type="button" disabled={!code.trim()} onClick={checkCode}>Verifikasi kode</button>
          </div>}
        </fieldset>
      </fieldset>

      <div className="account-actions">
        {!published && !awaitingPayment && !paidExpired && <button className="secondary" type="submit" value="draft" disabled={busy || contentLimitExceeded}>Simpan draf</button>}
        <button className="primary" type="submit" value="publish" disabled={busy || contentLimitExceeded || !verified || paidExpired || promotion?.status === 'hidden'}>
          {published || awaitingPayment ? 'Simpan perubahan' : quotaFull && !promotion?.paidAt && initial.paymentAvailable
            ? 'Lanjut ke pembayaran' : 'Terbitkan iklan'}
        </button>
        {published && <button className="secondary" type="button" disabled={busy}
          onClick={() => change('/hired', { method: 'POST' }, 'Status diubah menjadi Sudah dapat kerja.')}>Sudah dapat kerja</button>}
        {published && <button className="secondary" type="button" disabled={busy}
          onClick={() => change('/hide', { method: 'POST' }, 'Iklan disembunyikan.')}>Sembunyikan iklan</button>}

      </div>
      {published && <a className="dashboard-link" href={directoryPath + '/' + promotion.code}>Lihat iklan yang terbit</a>}
      {feedback?.error && <p className="error" role="alert">{feedback.error}</p>}
      {feedback?.message && <p role="status">{feedback.message}</p>}
    </form>
  </div>;
}
