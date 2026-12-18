import React, { useId, useState } from 'react';
import { promotionPath } from '../../../server/public-slug.js';
import { requestJson } from '../../shared/http.js';
import { useLocationList } from '../../shared/LocationRegion.jsx';
import StatusUpdate from '../../shared/StatusUpdate.jsx';
import JobContentEditor, { jobEditorValues } from '../jobs/JobContentEditor.jsx';
import { promotionHeadlineLimit, promotionSummaryLength, promotionWordCount, promotionWordLimit } from '../../../server/promotion-word-limit.js';
import { availabilityOptions, educationOptions, experienceOptions, genderOptions,
  jsonOptions, optionLabel, promotionPaymentDuration, promotionStatuses, rupiah, TaxonomyFields, wibDate } from './PromotionFields.jsx';

const base = '/api/auth/admin/promotions';

const statusLabel = ad => promotionStatuses[ad.status] ?? 'Tidak tayang';
const visibilityOptions = ad => ad.moderatedAt ?
  [['restore', 'Pulihkan status sebelumnya']] : [['hide', 'Disembunyikan']];

function ReviewContent({ code, revision, ...actions }) {
  const result = useLocationList(base + '/' + code + '/review?revision=' + revision, 'ad');
  const taxonomy = useLocationList('/api/categories?scope=cari-kerja', null);
  const ad = result?.items;
  const loadError = result?.error || taxonomy?.error;
  if (!ad || !taxonomy?.items) return <p role={loadError ? 'alert' : 'status'}>{loadError || 'Memuat isi iklan…'}</p>;
  return <ReviewEditor key={ad.version} ad={ad} code={code} categories={taxonomy.items} {...actions} />;
}

function ReviewEditor({ ad, code, categories, busy, listing, onModerate, onReview, onCancel, onReload }) {
  const wordsId = useId();
  const [category, setCategory] = useState(ad.category ?? '');
  const [subcategoryId, setSubcategoryId] = useState(ad.subcategoryId ?? '');
  const [summary, setSummary] = useState(ad.summary);
  const [dirty, setDirty] = useState(false);
  const [statusChoice, setStatusChoice] = useState('save');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const wordCount = promotionWordCount(summary);
  const tooManyWords = wordCount > promotionWordLimit;
  const fields = ad.details ?? {};
  const values = [
    ['Domisili', ad.location],
    ['Lokasi penempatan', fields.preferredCities?.map(location => location.name).join(' · ')],
    ['Penempatan tambahan', [fields.relocate && 'Luar kota', fields.liveIn && 'Tinggal dalam'].filter(Boolean).join(' · ')],
    ['Jenis kerja', fields.employmentTypes?.join(' · ')],
    ['Lama pengalaman', optionLabel(experienceOptions, fields.experience)],
    ['Pendidikan', optionLabel(educationOptions, fields.education)],
    ['Ekspektasi gaji', [[fields.salaryMin, fields.salaryMax].filter(value => value != null).map(rupiah).join(' – '),
      fields.negotiable && 'Negosiasi'].filter(Boolean).join(' · ')],
    ['Keahlian', ad.skills.join(' · ')],
    ['Usia', fields.age],
    ['Jenis kelamin', optionLabel(genderOptions, fields.gender)],
    ['Ketersediaan', optionLabel(availabilityOptions, fields.availability)],
    ['Pilihan kontak', [ad.chatAllowed && 'Chat Lowongan1', ad.whatsappVisible && 'WhatsApp',
      ad.contactEmail, ad.shareCv && 'Bagikan CV'].filter(Boolean).join(' · ')]
  ].filter(([, value]) => value);

  function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const action = statusChoice;
    if (action === 'hide' || action === 'restore') {
      discard(() => onModerate(listing, action));
      return;
    }
    if ((action === 'save' && !dirty) || (action !== 'save' && !ad.approvable)) return;
    if (action === 'reject' || action === 'request_changes') {
      if (!message.trim()) {
        setError('Isi pesan atau alasan untuk pemasang iklan.');
        form.elements.message.focus();
        return;
      }
      if (dirty && !window.confirm('Koreksi yang belum disimpan akan dibuang. Lanjutkan keputusan?')) return;
      setError('');
      onReview(code, ad.version, action, undefined, message);
      return;
    }
    if (!form.reportValidity()) return;
    const { content, error: contentError } = jobEditorValues(form);
    const { displayName, headline } = Object.fromEntries(new FormData(form));
    if (contentError || tooManyWords || !category || !subcategoryId) {
      setError(contentError || (tooManyWords ? 'Ringkasan maksimal 500 kata.' : 'Pilih kategori dan subkategori.'));
      return;
    }
    setError('');
    onReview(code, ad.version, action, { displayName, headline, category, subcategoryId: Number(subcategoryId),
      summaryBlocks: content.summaryBlocks }, action === 'approve' ? message : '');
  }

  function discard(action) {
    if ((!dirty && !message.trim()) || window.confirm('Buang isian yang belum disimpan?')) action();
  }

  return <section className="dashboard-panel">
    <h3>Edit Iklan untuk Moderasi</h3>
    {ad.photoVersion && <img className="promotion-portrait" src={base + '/' + code + '/review/photo/' + ad.version}
      alt="Foto pada iklan yang ditinjau" />}
    <dl className="promotion-details">{values.map(([label, value]) =>
      <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    {!ad.approvable && <p>{ad.ready ? 'Iklan belum memenuhi syarat tayang. Periksa status iklan atau pembayarannya.' :
      'Pencari kerja masih perlu mengirimkan perubahan untuk moderasi.'}</p>}
    {ad.reviewMessage && <p>Pesan admin sebelumnya · {ad.reviewMessage}</p>}
    <form className="application" onSubmit={submit} onInput={event => {
      if (!['message', 'reviewStatus'].includes(event.target.name)) setDirty(true);
    }}>
      <fieldset className="profile-fields" disabled={busy}>
        <label>Nama tampil <input name="displayName" defaultValue={ad.displayName} maxLength={100} required /></label>
        <label>Judul iklan <input name="headline" defaultValue={ad.headline} maxLength={promotionHeadlineLimit} required /></label>
        <TaxonomyFields categories={categories} category={category} subcategory={subcategoryId}
          onCategory={value => { setCategory(value); setSubcategoryId(''); setDirty(true); }}
          onSubcategory={value => { setSubcategoryId(value); setDirty(true); }} />
        <JobContentEditor label="Ringkasan diri dan pengalaman" name="summaryBlocks" limit={promotionSummaryLength}
          initialBlocks={ad.summaryBlocks} initialText={ad.summary} required disabled={busy} showCharacterCount={false}
          describedBy={wordsId} invalid={tooManyWords} onContentChange={(_blocks, text) => { setSummary(text); setDirty(true); }} />
        <small id={wordsId} className={tooManyWords ? 'error' : undefined}>{wordCount} dari {promotionWordLimit} kata.</small>
        <label>Pesan atau alasan untuk pemasang iklan
          <textarea name="message" rows={4} maxLength={1000} value={message}
            onChange={event => setMessage(event.target.value)} aria-describedby={wordsId + '-message'} />
        </label>
        <small id={wordsId + '-message'}>Alasan wajib diisi untuk status Perlu perbaikan atau Ditolak.</small>
        <label>Status
          <select name="reviewStatus" value={statusChoice} onChange={event => setStatusChoice(event.target.value)}>
            <option value="save">{statusLabel(listing)} · Pertahankan status</option>
            {ad.approvable && <>
              <option value="approve">Tayang</option>
              <option value="request_changes">Perlu perbaikan</option>
              <option value="reject">Ditolak</option>
            </>}
            {visibilityOptions(listing).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="account-actions">
          <button className="primary" type="submit" formNoValidate
            disabled={(statusChoice === 'save' && !dirty) || (['save', 'approve'].includes(statusChoice) && tooManyWords)}>
            Simpan
          </button>
          <button className="secondary" type="button" onClick={() => discard(onReload)}>Muat ulang data iklan</button>
          <button className="secondary" type="button" onClick={() => discard(onCancel)}>Kembali ke daftar</button>
        </div>
      </fieldset>
    </form>
  </section>;
}

export default function PromotionAdmin() {
  const [page, setPage] = useState([]);
  const [revision, setRevision] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [paymentsOnly, setPaymentsOnly] = useState(false);
  const [reviewsOnly, setReviewsOnly] = useState(false);
  const [review, setReview] = useState(null);
  const [contentReview, setContentReview] = useState(null);
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  const params = new URLSearchParams({ refresh: revision, q: search, payments: paymentsOnly ? '1' : '0',
    reviews: reviewsOnly ? '1' : '0',
    ...(page.length && { before: page.at(-1) }) });
  const result = useLocationList(base + '?' + params, null);

  async function moderate(ad, action) {
    setPending(true);
    setError('');
    setMessage('');
    try {
      await requestJson(base + '/' + ad.code, jsonOptions('PUT', { hidden: action === 'hide' }));
      setContentReview(null);
      setMessage('Status iklan diperbarui.');
      setRevision(value => value + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  }

  async function saveReview(code, version, action, changes, message) {
    setPending(true);
    setError('');
    setMessage('');
    try {
      const data = await requestJson(base + '/' + code + '/review', jsonOptions('POST', { version, action, changes, message }));
      setMessage(data.message);
      if (action !== 'save') setContentReview(null);
      setRevision(value => value + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  }

  async function approve(event, ad) {
    event.preventDefault();
    const reference = new FormData(event.currentTarget).get('reference');
    setPending(true);
    setError('');
    try {
      await requestJson(base + '/' + ad.code + '/payment', jsonOptions('POST', { reference, confirmed: true }));
      setReview(null);
      setRevision(value => value + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  }

  return <section className="dashboard-panel">
    <h2>Moderasi Cari Kerja</h2>
    <form className="application" onSubmit={event => {
      event.preventDefault();
      setSearch(new FormData(event.currentTarget).get('search').trim());
      setPage([]);
      setReview(null);
      setContentReview(null);
    }}>
      <label>Cari kode iklan, judul, atau email
        <input type="search" name="search" maxLength={120} />
      </label>
      <button className="secondary">Cari iklan</button>
    </form>
    <label><input type="checkbox" checked={paymentsOnly} onChange={event => {
      setPaymentsOnly(event.target.checked);
      setPage([]);
      setReview(null);
    }} /> Hanya yang menunggu konfirmasi pembayaran</label>
    <p><label><input type="checkbox" checked={reviewsOnly} onChange={event => {
      setReviewsOnly(event.target.checked);
      setPage([]);
      setContentReview(null);
    }} /> Hanya yang menunggu persetujuan</label></p>
    {(error || result?.error) && <p className="error" role="alert">{error || result.error}</p>}
    {message && <p role="status">{message}</p>}
    {!result && <p role="status">Memuat iklan…</p>}
    {result?.items?.items.length === 0 && <p>Belum ada iklan.</p>}
    {result?.items?.items.length > 0 && <div className="promotion-admin-list">{result.items.items.map(ad =>
      <article key={ad.id}>
        <div><strong>{ad.active ? <a href={promotionPath(ad.headline, ad.id)}>{ad.headline}</a> : ad.headline}</strong>
          <p>{ad.email} · {statusLabel(ad)}</p>
          <p>Kode iklan <code>{ad.code}</code></p>
          <p>Input {wibDate(ad.createdAt)}</p>
          <p>Mulai tayang {ad.startsAt ? wibDate(ad.startsAt) : '—'}</p>
          <p>Akhir tayang {ad.expiresAt ? wibDate(ad.expiresAt) : '—'}</p>
          {ad.requestedAt && <p>{rupiah(ad.paymentAmount)} · {promotionPaymentDuration(ad)}
            {ad.paidAt && ' · Dikonfirmasi ' + wibDate(ad.paidAt) + ' · ' + ad.paymentReference}</p>}
          {contentReview === ad.code && <ReviewContent code={ad.code} revision={revision} busy={pending}
            listing={ad} onModerate={moderate} onReview={saveReview} onCancel={() => setContentReview(null)} onReload={() => setRevision(value => value + 1)} />}
          {review === ad.code && <form className="application" onSubmit={event => approve(event, ad)}>
            <label>Referensi transaksi<input name="reference" minLength={3} maxLength={120} required disabled={pending} /></label>
            <label><input type="checkbox" required disabled={pending} /> Transfer {rupiah(ad.paymentAmount)} sudah diterima untuk kode iklan ini.</label>
            <div className="account-actions">
              <button className="primary" disabled={pending}>Konfirmasi pembayaran</button>
              <button className="secondary" type="button" disabled={pending} onClick={() => setReview(null)}>Batal</button>
            </div>
          </form>}
        </div>
        <div className="account-actions">
          {ad.reviewRequired && contentReview !== ad.code && <button className="secondary" type="button" disabled={pending}
            onClick={() => { setContentReview(ad.code); setError(''); setMessage(''); }}>Edit untuk moderasi</button>}
          {ad.requestedAt && !ad.paidAt && !ad.moderatedAt && <button className="secondary" type="button" disabled={pending}
            onClick={() => setReview(ad.code)}>Periksa pembayaran</button>}
          {!ad.reviewRequired && <StatusUpdate key={ad.status} item={ad.headline} current={statusLabel(ad)}
            options={visibilityOptions(ad)} busy={pending} onSave={action => moderate(ad, action)} />}
        </div>
      </article>)}</div>}
    {(page.length > 0 || result?.items?.next) && <div className="account-actions">
      <button className="secondary" type="button" disabled={!page.length} onClick={() => setPage(page.slice(0, -1))}>Sebelumnya</button>
      <button className="secondary" type="button" disabled={!result?.items?.next}
        onClick={() => setPage([...page, result.items.next])}>Berikutnya</button>
    </div>}
  </section>;
}
