import React, { useState } from 'react';
import { articleDashboardPath as page } from '../../../server/site-pages.js';
import { requestJson } from '../../shared/http.js';
import { wibDate } from '../../shared/wibDate.js';
import { useLocationList } from '../../shared/LocationRegion.jsx';
import JobContentEditor, { jobEditorValues } from '../jobs/JobContentEditor.jsx';
import { ArticleBody } from './ArticlePage.jsx';

const api = '/api/auth/admin/articles';
const coverLimit = 4 * 1024 * 1024;
const imageTypes = ['image/jpeg', 'image/png', 'image/webp'];
const emptyArticle = { title: '', categoryCode: '', body: [], links: null, revision: null };
const jsonPost = { 'Content-Type': 'application/json' };
const publicationTime = article => article.publishedAt ?? article.plannedPublicationAt;
const hasPublished = article => Boolean(article.publishedAt && new Date(article.publishedAt).getTime() <= Date.now());
const articleStatus = article => !article.publishedAt ? 'Draf' : hasPublished(article) ? 'Tayang' : 'Terjadwal';
const articleReadPath = article => hasPublished(article)
  ? '/artikel/' + encodeURIComponent(article.slug) : page + '/' + article.id + '?pratinjau=1';

function wibInput(value) {
  return value ? new Date(new Date(value).getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 16) : '';
}

function ArticleAdminList() {
  const [search, setSearch] = useState('');
  const [q, setQuery] = useState('');
  const [before, setBefore] = useState('');
  const [revision, setRevision] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const result = useLocationList(api + '?' + new URLSearchParams({ q, before, revision }), null);

  async function remove(item) {
    if (deleting || !window.confirm('Hapus artikel “' + item.title + '” dari situs?')) return;
    setDeleting(true);
    setFeedback(null);
    try {
      const { message } = await requestJson(api + '/' + item.id, { method: 'DELETE' });
      setFeedback({ message });
      setRevision(value => value + 1);
    } catch (error) {
      setFeedback({ error: error.message });
    } finally {
      setDeleting(false);
    }
  }
  const items = result?.items?.items;
  return <>
    <div className="account-actions"><a className="primary" href={page + '/baru'}>Tambah artikel</a></div>
    <form className="application" onSubmit={event => { event.preventDefault(); setBefore(''); setQuery(search.trim()); }}>
      <label>Cari judul artikel<input type="search" maxLength={120} value={search}
        onChange={event => setSearch(event.target.value)} /></label>
      <button className="secondary">Cari</button>
    </form>
    {!result && <p role="status">Memuat artikel…</p>}
    {result?.error && <p role="alert">{result.error}</p>}
    {feedback && <p role={feedback.error ? 'alert' : 'status'}>{feedback.error || feedback.message}</p>}
    {items?.length === 0 && <p>Belum ada artikel yang cocok.</p>}
    {items?.length > 0 && <ul className="company-list">{items.map(item => <li key={item.id}>
      <div>
        <strong><a className="article-title-link" href={articleReadPath(item)} target="_blank" rel="noreferrer"
          aria-label={item.title + ' (buka di tab baru)'}>{item.title}</a></strong>
        <p>{articleStatus(item)}{publicationTime(item) && ' · ' + wibDate(publicationTime(item))}</p>
      </div>
      <div className="account-actions">
        <a className="secondary" href={page + '/' + item.id} aria-label={'Edit ' + item.title}>Edit</a>
        {result.items.canDelete && <button className="secondary master-delete" type="button" disabled={deleting}
          aria-label={'Hapus ' + item.title} onClick={() => remove(item)}>Hapus artikel</button>}
      </div>
    </li>)}</ul>}
    {(before || result?.items?.next) && <nav className="account-actions" aria-label="Halaman pengelolaan artikel">
      {before && <button className="secondary" type="button" onClick={() => setBefore('')}>Halaman pertama</button>}
      {result?.items?.next && <button className="secondary" type="button"
        onClick={() => setBefore(String(result.items.next))}>Berikutnya</button>}
    </nav>}
  </>;
}

function readCover(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('File sampul tidak dapat dibaca.'));
    reader.readAsDataURL(file);
  });
}

function ArticleEditor({ initial }) {
  const [saved, setSaved] = useState(initial);
  const [status, setStatus] = useState(initial.publishedAt ? 'published' : 'draft');
  const [publicationDate, setPublicationDate] = useState(() => wibInput(publicationTime(initial)));
  const [links, setLinks] = useState(initial.links);
  const [coverPreview, setCoverPreview] = useState('');
  const [removeCover, setRemoveCover] = useState(false);
  const [category, setCategory] = useState(initial.categoryCode ?? '');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [blocks] = useState(() => initial.body.map(block => ({
    type: block.type, lines: block.lines ?? [block.text], inline: block.inline
  })));
  const categories = useLocationList('/api/articles/categories', 'categories');
  const visibleCover = coverPreview || (!removeCover && saved.coverVersion ?
    api + '/' + saved.id + '/cover?v=' + saved.coverVersion : '');

  async function chooseCover(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!imageTypes.includes(file.type) || file.size > coverLimit) {
      setFeedback({ error: 'Pilih foto JPEG, PNG, atau WebP berukuran maksimal 4 MB.' });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      setCoverPreview(await readCover(file));
      setRemoveCover(false);
    } catch (error) {
      setFeedback({ error: error.message });
    } finally {
      setBusy(false);
    }
  }

  async function suggest(form) {
    const { title } = Object.fromEntries(new FormData(form));
    if (!title.trim() || !category) {
      setFeedback({ error: 'Isi judul dan kategori sebelum membuat tautan.' });
      return;
    }
    const { content } = jobEditorValues(form);
    const intro = content?.articleBody.filter(block => block.type === 'paragraph').slice(0, 3)
      .flatMap(block => block.lines).join(' ').slice(0, 600) ?? '';
    setBusy(true);
    setFeedback(null);
    try {
      const { links: suggestions } = await requestJson(api + '/suggest-links', {
        method: 'POST', headers: jsonPost, body: JSON.stringify({ title, intro, categoryCode: category, slug: saved.slug })
      });
      const existing = links ?? [];
      const added = suggestions.filter(link => !existing.some(item => item.href.trim() === link.href)).slice(0, 15 - existing.length);
      if (added.length) setLinks([...existing, ...added]);
      setFeedback({ message: added.length ? added.length + ' tautan ditambahkan. Anda dapat mengeditnya sebelum menyimpan.' :
        'Tidak ada saran baru yang bisa ditambahkan.' });
    } catch (error) {
      setFeedback({ error: error.message });
    } finally {
      setBusy(false);
    }
  }

  async function save(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const { content, error } = jobEditorValues(form);
    if (error) return setFeedback({ error });
    const { title, coverAlt, coverCredit } = Object.fromEntries(new FormData(form));
    const body = content.articleBody.flatMap(block => ['paragraph', 'heading', 'subheading'].includes(block.type)
      ? block.lines.map((text, index) => ({ type: block.type, text, ...(block.inline && { inline: [block.inline[index]] }) })) : [block]);
    setBusy(true);
    setFeedback(null);
    try {
      const { article } = await requestJson(api + '/' + (saved.id ?? 'baru'), {
        method: 'PUT', headers: jsonPost, body: JSON.stringify({
          title, categoryCode: category, body, links: links?.map(link => ({
            label: link.label.trim(), href: link.href.trim()
          })) ?? null, publish: status === 'published', revision: saved.revision,
          publicationDate: publicationDate === wibInput(publicationTime(saved)) ? undefined : publicationDate,
          cover: coverPreview ? coverPreview.split(',')[1] : null, coverAlt, coverCredit, removeCover
        })
      });
      if (!saved.id) {
        window.location.replace(page + '/' + article.id);
        return;
      }
      setSaved(article);
      setPublicationDate(wibInput(publicationTime(article)));
      setCoverPreview('');
      setRemoveCover(false);
      setFeedback({ message: {
        Draf: 'Draf artikel tersimpan.',
        Tayang: 'Artikel sudah tayang.',
        Terjadwal: 'Artikel dijadwalkan tayang ' + wibDate(article.publishedAt) + '.'
      }[articleStatus(article)] });
    } catch (error) {
      setFeedback({ error: error.message });
    } finally {
      setBusy(false);
    }
  }

  return <>
    <div className="account-actions">
      <a className="dashboard-back" href={page}>← Daftar artikel</a>
      {hasPublished(saved) && <a className="secondary" href={'/artikel/' + saved.slug} target="_blank" rel="noreferrer">Lihat artikel</a>}
    </div>
    <form className="application article-editor" onSubmit={save}>
      <fieldset className="profile-fields" disabled={busy}>
        <label>Judul artikel<input name="title" defaultValue={initial.title} maxLength={200} required /></label>
        <label>Kategori artikel
          <select value={category} onChange={event => setCategory(event.target.value)} required>
            <option value="">Pilih kategori</option>
            {categories?.items?.map(item => <option value={item.code} key={item.code}>{item.name}</option>)}
          </select>
        </label>
        {categories?.error && <p role="alert">{categories.error}</p>}
        <JobContentEditor label="Isi artikel" name="articleBody" limit={60000} required
          initialBlocks={blocks} richText disabled={busy} />
      </fieldset>
      <fieldset className="profile-fields" disabled={busy}>
        <legend>Sampul Foto</legend>
        {visibleCover && <figure className="article-cover"><img src={visibleCover} alt="Pratinjau sampul" /></figure>}
        <label>Upload foto sampul<input type="file" accept={imageTypes.join(',')} onChange={chooseCover} /></label>
        <small>JPEG, PNG, atau WebP maksimal 4 MB. Foto akan diperkecil menjadi WebP di bawah 100 KB.</small>
        {visibleCover && <button className="secondary" type="button" onClick={() => {
          setCoverPreview('');
          setRemoveCover(true);
        }}>Hapus sampul</button>}
        {removeCover && saved.coverVersion && <button className="secondary" type="button" onClick={() => setRemoveCover(false)}>
          Batalkan hapus sampul
        </button>}
        <label>Teks alternatif<input name="coverAlt" maxLength={250} defaultValue={initial.coverAlt ?? ''} /></label>
        <label>Kredit foto<input name="coverCredit" maxLength={250} defaultValue={initial.coverCredit ?? ''} /></label>
      </fieldset>
      <fieldset className="profile-fields" disabled={busy}>
        <legend>Tautan Internal</legend>
        <div className="account-actions">
          <button className="secondary" type="button" disabled={(links?.length ?? 0) >= 15}
            onClick={event => suggest(event.currentTarget.form)}>Buat tautan otomatis</button>
          <button className="secondary" type="button" disabled={(links?.length ?? 0) >= 15}
            onClick={() => setLinks([...(links ?? []), { label: '', href: '' }])}>Tambah tautan</button>
        </div>
        {links?.map((item, index) => <div className="article-link-row" key={index}>
          <label>Teks tautan<input value={item.label} maxLength={220} required
            onChange={event => setLinks(links.map((link, i) => i === index ? { ...link, label: event.target.value } : link))} /></label>
          <label>Alamat tautan<input value={item.href} maxLength={360} required placeholder="/artikel/judul-artikel"
            onChange={event => setLinks(links.map((link, i) => i === index ? { ...link, href: event.target.value } : link))} /></label>
          <button className="secondary" type="button" aria-label={'Hapus tautan ' + (index + 1)}
            onClick={() => setLinks(links.filter((_link, i) => i !== index))}>Hapus</button>
        </div>)}
      </fieldset>
      <div className="form-columns">
        <label>Tanggal dan jam tayang (WIB)
          <input type="datetime-local" value={publicationDate} onChange={event => setPublicationDate(event.target.value)}
            disabled={busy} aria-describedby="article-publication-date-help" />
        </label>
        <label>Status<select value={status} onChange={event => setStatus(event.target.value)} disabled={busy}>
          <option value="draft">Draf</option>
          <option value="published">Terbitkan</option>
        </select></label>
      </div>
      <small id="article-publication-date-help">Kosongkan tanggal untuk tayang segera setelah memilih Terbitkan.</small>
      <div className="account-actions">
        <button className="primary" disabled={busy}>{busy ? 'Memproses…' : 'Simpan artikel'}</button>
      </div>
      {feedback && <p role={feedback.error ? 'alert' : 'status'} className={feedback.error ? 'error' : undefined}>
        {feedback.error || feedback.message}
      </p>}
    </form>
  </>;
}

function ArticlePreview({ article }) {
  return <article className="article-detail" lang="id">
    <header className="article-heading">
      <h1>{article.title}</h1>
      <p>{articleStatus(article)}</p>
    </header>
    {article.coverVersion && <figure className="article-cover">
      <img src={api + '/' + article.id + '/cover?v=' + article.coverVersion} alt={article.coverAlt ?? ''} />
      {article.coverCredit && <figcaption>{article.coverCredit}</figcaption>}
    </figure>}
    <ArticleBody article={article} />
  </article>;
}

export default function ArticleAdmin({ id }) {
  const result = useLocationList(id && id !== 'baru' ? api + '/' + encodeURIComponent(id) : '', 'article');
  const preview = Boolean(id && id !== 'baru' && new URLSearchParams(window.location.search).get('pratinjau') === '1');
  let content;
  if (!id) content = <ArticleAdminList />;
  else if (id === 'baru' || (!preview && result?.items)) content = <ArticleEditor key={id} initial={result?.items ?? emptyArticle} />;
  else if (result?.items) content = <ArticlePreview article={result.items} />;
  else content = <p role={result?.error ? 'alert' : 'status'}>{result?.error || 'Memuat artikel…'}</p>;
  return <section className="dashboard-panel">
    <h2>{!id ? 'Kelola Artikel' : id === 'baru' ? 'Tambah Artikel' : preview ? 'Pratinjau Artikel' : 'Edit Artikel'}</h2>
    {content}
  </section>;
}
