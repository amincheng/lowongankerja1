import React, { useEffect, useState } from 'react';
import { ArrowRight, MapPin, UserRound } from 'lucide-react';
import { requestJson } from '../../shared/http.js';
import { useLocationList } from '../../shared/LocationRegion.jsx';
import { canUseCompany } from '../../shared/permissions.jsx';

export const promotionEditorPath = '/promosikan-diri';
const publicPath = '/promosi-pencari-kerja/';
const publicApi = '/api/promotions';
const ownApi = '/api/auth/promotion';
const empty = { displayName: '', headline: '', location: '', summary: '' };
const images = ['image/jpeg', 'image/png', 'image/webp'];

function Portrait({ promotion }) {
  return <span className="promotion-portrait">
    {promotion.photoUrl ? <img src={promotion.photoUrl} alt="" loading="lazy" /> : <UserRound size={30} aria-hidden="true" />}
  </span>;
}

function PromotionIdentity({ promotion, linked = false }) {
  return <div className="promotion-identity">
    <Portrait promotion={promotion} />
    <div>
      {linked ? <h3><a href={publicPath + promotion.code}>{promotion.headline}</a></h3> : <h1>{promotion.headline}</h1>}
      <p>{promotion.displayName}</p>
      <p className="promotion-location"><MapPin size={15} aria-hidden="true" />{promotion.location}</p>
    </div>
  </div>;
}

export function PromotionList() {
  const [retry, setRetry] = useState(0);
  const result = useLocationList(publicApi + '?refresh=' + retry, 'promotions');
  return <section className="container promotion-listing" id="promosi-pencari-kerja" aria-labelledby="promotion-list-title">
    <div className="listing-heading">
      <div><h2 id="promotion-list-title">Pencari kerja yang siap dihubungi</h2>
        <p>Kenali kandidat yang sedang mencari peluang baru.</p></div>
      <a className="secondary" href={promotionEditorPath}>Promosikan diri <ArrowRight size={16} /></a>
    </div>
    {!result && <p role="status">Memuat promosi pencari kerja…</p>}
    {result?.error && <div className="empty"><p>Promosi pencari kerja belum dapat dimuat.</p>
      <button type="button" onClick={() => setRetry(value => value + 1)}>Coba lagi</button></div>}
    {result?.items && (result.items.length ? <div className="promotion-list">{result.items.map(promotion =>
      <article className="promotion-card" key={promotion.code}>
        <PromotionIdentity promotion={promotion} linked />
        <p className="promotion-blurb">{promotion.summary}</p>
      </article>
    )}</div> : <p className="empty">Belum ada promosi pencari kerja yang terbit.</p>)}
  </section>;
}

function PromotionForm({ initial }) {
  const [promotion, setPromotion] = useState(initial.promotion);
  const [fields, setFields] = useState(initial.promotion ?? empty);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const published = Boolean(promotion?.publishedAt);

  async function change(path, options, message) {
    setBusy(true);
    setFeedback(null);
    try {
      const { promotion: current } = await requestJson(path, options);
      setPromotion(current);
      setFeedback({ message });
    } catch (error) {
      setFeedback({ error: error.message });
    } finally {
      setBusy(false);
    }
  }

  function save(event) {
    event.preventDefault();
    const publish = published || event.nativeEvent.submitter?.value === 'publish';
    change(ownApi, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...fields, publish })
    }, publish ? 'Promosi Anda tampil di beranda.' : 'Draf disimpan.');
  }

  function upload(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!images.includes(file.type) || file.size > 4 * 1024 * 1024) {
      setFeedback({ error: 'Pilih foto JPEG, PNG, atau WebP dengan ukuran awal maksimal 4 MB.' });
      return;
    }
    change(ownApi + '/photo', { method: 'PUT', headers: { 'Content-Type': file.type }, body: file }, 'Foto disimpan.');
  }

  const input = (name, value) => setFields(previous => ({ ...previous, [name]: value }));

  return <div className="dashboard-panel promotion-editor">
    <div className="promotion-photo-editor">
      <Portrait promotion={promotion ?? empty} />
      <div className="application">
        <label>Foto profil (opsional)<input type="file" accept={images.join(',')} disabled={busy || !initial.photoEnabled} onChange={upload} /></label>
        <p>Foto akan diperkecil hingga di bawah 100 KB. {initial.photoEnabled ? '' : 'Penyimpanan foto belum dikonfigurasi.'}</p>
        {promotion?.photoUrl && <button className="secondary" type="button" disabled={busy}
          onClick={() => change(ownApi + '/photo', { method: 'DELETE' }, 'Foto dihapus.')}>Hapus foto</button>}
      </div>
    </div>
    <form className="application" onSubmit={save}>
      <fieldset className="profile-fields" disabled={busy}>
        <legend>Informasi untuk ditampilkan di beranda</legend>
        <label>Nama tampil<input maxLength={80} value={fields.displayName} onChange={event => input('displayName', event.target.value)} /></label>
        <label>Posisi yang dicari<input maxLength={120} value={fields.headline} onChange={event => input('headline', event.target.value)} /></label>
        <label>Domisili atau lokasi yang diminati<input maxLength={100} value={fields.location} onChange={event => input('location', event.target.value)} /></label>
        <label>Ringkasan skill dan pengalaman<textarea rows={7} maxLength={1200} value={fields.summary} onChange={event => input('summary', event.target.value)} /></label>
        <p>Jangan tulis nomor telepon, alamat email, atau alamat rumah. Pemberi kerja yang berwenang dapat menghubungi Anda lewat chat.</p>
      </fieldset>
      <div className="account-actions">
        {!published && <button className="secondary" type="submit" value="draft" disabled={busy}>Simpan draf</button>}
        <button className="primary" type="submit" value="publish" disabled={busy}>{published ? 'Simpan perubahan' : 'Terbitkan promosi'}</button>
        {published && <button className="secondary" type="button" disabled={busy}
          onClick={() => change(ownApi + '/hide', { method: 'POST' }, 'Promosi disembunyikan dari publik.')}>Sembunyikan promosi</button>}
      </div>
      {published && <p><a className="dashboard-link" href={publicPath + promotion.code}>Lihat promosi yang terbit</a></p>}
      {feedback?.error && <p className="error" role="alert">{feedback.error}</p>}
      {feedback?.message && <p role="status">{feedback.message}</p>}
    </form>
  </div>;
}

export function PromotionEditor({ user, checkingSession, onSignIn }) {
  const enabled = user?.role === 'job_seeker';
  const data = useLocationList(enabled ? ownApi : '', null);
  useEffect(() => { document.title = 'Promosikan Diri | LowonganKerja1'; }, []);
  return <main className="container promotion-page">
    <h1>Promosikan diri</h1>
    <p>Perkenalkan skill dan pengalaman Anda kepada pemberi kerja. Setelah diterbitkan, promosi dan foto pilihan Anda dapat dilihat pengunjung beranda.</p>
    {checkingSession ? <p role="status">Memeriksa akun…</p> : !user ?
      <button className="primary" type="button" onClick={onSignIn}>Masuk sebagai pencari kerja</button> : !enabled ?
      <p>Gunakan akun pencari kerja untuk membuat promosi diri.</p> : data?.items ?
      <PromotionForm initial={data.items} /> : <p role={data?.error ? 'alert' : 'status'}>{data?.error || 'Memuat promosi…'}</p>}
  </main>;
}

function PromotionContact({ promotion, user, onSignIn, onChat, checkingSession }) {
  const [companyId, setCompanyId] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const employer = user?.role === 'employer';
  const companies = useLocationList(employer ? '/api/auth/employer/companies' : '', 'companies');
  const eligible = companies?.items?.filter(company => company.name && canUseCompany(company, 'manage_recruitment')) ?? [];
  const selected = companyId || (eligible.length === 1 ? String(eligible[0].id) : '');
  if (checkingSession) return null;
  if (!user) return <button className="primary" type="button" onClick={onSignIn}>Masuk sebagai pemberi kerja untuk menghubungi</button>;
  if (!employer) return null;

  async function contact(event) {
    event.preventDefault();
    setPending(true);
    setError('');
    try {
      const { id } = await requestJson('/api/auth/recruitment/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ companyId: Number(selected), promotionCode: promotion.code })
      });
      onChat(id);
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  }

  return <form className="application" onSubmit={contact}>
    <label>Hubungi sebagai perusahaan
      <select value={selected} onChange={event => setCompanyId(event.target.value)} required disabled={pending || !eligible.length}>
        <option value="">Pilih perusahaan</option>
        {eligible.map(company => <option value={company.id} key={company.id}>{company.name}</option>)}
      </select>
    </label>
    {companies?.items && !eligible.length && <p>Akun Anda memerlukan keanggotaan perusahaan aktif dengan izin rekrutmen.</p>}
    {(error || companies?.error) && <p role="alert">{error || companies.error}</p>}
    <button className="primary" disabled={pending || !selected}>Hubungi lewat chat</button>
  </form>;
}

export function PromotionDetail({ code, user, onSignIn, onChat, checkingSession }) {
  const result = useLocationList(publicApi + '/' + encodeURIComponent(code), 'promotion');
  const promotion = result?.items;
  useEffect(() => {
    document.title = (promotion?.headline ?? 'Promosi Pencari Kerja') + ' | LowonganKerja1';
  }, [promotion]);
  return <main className="container promotion-page">
    <a className="dashboard-back" href="/#promosi-pencari-kerja">← Kembali ke daftar promosi</a>
    {promotion ? <article className="dashboard-panel promotion-profile">
      <PromotionIdentity promotion={promotion} />
      <p className="promotion-summary">{promotion.summary}</p>
      <PromotionContact promotion={promotion} user={user} onSignIn={onSignIn} onChat={onChat} checkingSession={checkingSession} />
    </article> : <p role={result?.error ? 'alert' : 'status'}>{result?.error || 'Memuat promosi…'}</p>}
  </main>;
}
