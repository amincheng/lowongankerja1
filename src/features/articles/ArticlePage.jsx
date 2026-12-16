import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, BookOpen } from 'lucide-react';
import { requestJson } from '../../shared/http.js';
import { jobPageHref } from '../../shared/pageTitles.js';

export function ArticleText({ text }) {
  return text.split(/(\blowongan\s+kerja\b)/gi).map((part, index) => index % 2
    ? <a key={index} href="https://www.lowongan1.com">{part}</a>
    : part);
}

function categoryPath(code) {
  return code ? '/artikel/kategori/' + encodeURIComponent(code) : '/artikel';
}

function ArticleList({ articles }) {
  return <div className="article-list">
    {articles.length ? articles.map(article => (
      <article key={article.slug} className="article-card" lang={article.locale}>
        <div className="article-card-content">
          {article.category && <a className="article-category" href={categoryPath(article.categoryCode)}>{article.category}</a>}
          <h2><a href={'/artikel/' + article.slug}>{article.title}</a></h2>
          <p>{article.preview ?? article.excerpt}</p>
        </div>
        <ArrowUpRight className="article-card-arrow" aria-hidden="true" size={24} />
      </article>
    )) : <p>Belum ada artikel yang cocok dengan pilihan ini.</p>}
  </div>;
}

function ArticlePagination({ page, totalPages, pageUrl }) {
  if (!totalPages || (totalPages === 1 && page === 1)) return null;
  const current = Math.min(page, totalPages);
  const start = totalPages <= 7 ? 2 : Math.max(2, Math.min(current - 2, totalPages - 5));
  const end = Math.min(totalPages - 1, start + 4);
  const middle = Array.from({ length: Math.max(0, end - start + 1) }, (_, index) => start + index);
  const pages = [
    1, ...(start > 2 ? ['before'] : []), ...middle,
    ...(end < totalPages - 1 ? ['after'] : []), ...(totalPages > 1 ? [totalPages] : [])
  ];

  return <nav className="article-pagination" aria-label="Halaman artikel">
    {page > 1 && <a className="secondary" rel="prev" href={pageUrl(Math.min(page - 1, totalPages))}>Sebelumnya</a>}
    {pages.map(value => typeof value !== 'number'
      ? <span key={value} aria-hidden="true">…</span>
      : value === page
        ? <span className="secondary article-page-number" aria-current="page" aria-label={'Halaman ' + value} key={value}>{value}</span>
        : <a className="secondary article-page-number" href={pageUrl(value)} aria-label={'Halaman ' + value} key={value}>{value}</a>)}
    {page < totalPages && <a className="secondary" rel="next" href={pageUrl(page + 1)}>Berikutnya</a>}
  </nav>;
}

export default function ArticlePage({ slug, categoryCode }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [categories, setCategories] = useState([]);
  const article = data?.article;
  const [filters] = useState(() => new URLSearchParams(window.location.search));
  const search = filters.get('q') ?? '';
  const category = categoryCode ?? filters.get('category') ?? '';
  const categoryName = categories.find(item => item.code === category)?.name;
  const page = Number(filters.get('page') ?? '1');

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    const params = new URLSearchParams(filters);
    if (category) params.set('category', category);
    const endpoint = '/api/articles' + (slug ? '/' + encodeURIComponent(slug) : '') + '?' + params;
    requestJson(endpoint, { signal: controller.signal })
      .then(setData)
      .catch(error => {
        if (!controller.signal.aborted) setError(error.message);
      });
    if (!slug) {
      const lang = filters.get('lang');
      requestJson('/api/articles/categories' + (lang ? '?' + new URLSearchParams({ lang }) : ''), { signal: controller.signal })
        .then(data => setCategories(data.categories))
        .catch(() => {});
    }
    return () => controller.abort();
  }, [slug, retry, filters, category]);

  function pageUrl(value) {
    const params = new URLSearchParams(filters);
    params.delete('category');
    if (value === 1) params.delete('page');
    else params.set('page', String(value));
    return categoryPath(category) + (params.size ? '?' + params : '');
  }

  useEffect(() => {
    if ((slug && !article) || (category && !slug && !categoryName)) return;
    const previous = document.title;
    document.title = (article?.title ?? (categoryName ? 'Artikel tentang ' + categoryName : 'Artikel Dunia Kerja & HRD')) + ' | Lowongan1';
    return () => { document.title = previous; };
  }, [article, slug, category, categoryName]);

  const loadingOrError = error ? (
    <div className="article-feedback">
      <p role="alert">{error}</p>
      <button className="secondary" onClick={() => setRetry(value => value + 1)}>Coba lagi</button>
    </div>
  ) : <p role="status">Memuat artikel…</p>;

  if (!slug) {
    return <main className="articles-page">
      <section className="article-hero">
        <div className="container article-hero-inner">
          <BookOpen size={31} aria-hidden="true" />
          <h1>{categoryName ? 'Artikel tentang ' + categoryName : 'Artikel Dunia Kerja & HRD'}</h1>
          <p>Panduan untuk pencari kerja dan tim rekrutmen.</p>
        </div>
      </section>
      <div className="container">
        <form action="/artikel" className="article-filters application" onSubmit={event => {
          event.preventDefault();
          const params = new URLSearchParams(new FormData(event.currentTarget));
          const path = categoryPath(params.get('category'));
          params.delete('category');
          if (!params.get('q')) params.delete('q');
          if (filters.has('lang')) params.set('lang', filters.get('lang'));
          window.location.assign(path + (params.size ? '?' + params : ''));
        }}>
          <label>Cari artikel<input type="search" name="q" maxLength={120} defaultValue={search} /></label>
          <label><span id="article-category-label">Kategori artikel</span>
            <select name="category" aria-labelledby="article-category-label" defaultValue={category} key={categories.length}>
              <option value="">Semua kategori</option>
              {categories.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
            </select>
          </label>
          <button className="primary">Cari artikel</button>
        </form>
        {data ? <ArticleList articles={data.articles} /> : loadingOrError}
        {data && <ArticlePagination page={page} totalPages={data.totalPages} pageUrl={pageUrl} />}
      </div>
    </main>;
  }

  return <main className="container article-detail">
    <a className="article-back" href="/artikel"><ArrowLeft size={17} /> Semua artikel</a>
    {article ? (
      <article lang={article.locale}>
        <header className="article-heading">
          {article.category && <a className="article-category" href={categoryPath(article.categoryCode)}>{article.category}</a>}
          <h1>{article.title}</h1>
          <p><ArticleText text={article.excerpt} /></p>
        </header>
        <div className="article-body">
          {article.body.map((block, index) => block.type === 'heading'
            ? <h2 key={index}><ArticleText text={block.text} /></h2>
            : <p key={index}><ArticleText text={block.text} /></p>)}
          {article.related && <p>Baca juga{' '}
            <a href={'/artikel/' + article.related.slug + (article.locale === 'id' ? '' : '?lang=' + article.locale)}>
              {article.related.title}
            </a>
          </p>}
          {article.jobCategory && <p>
            <a href={jobPageHref(article.jobCategory)}>Lihat lowongan di bidang {article.jobCategory.name}</a>
          </p>}
        </div>
      </article>
    ) : loadingOrError}
  </main>;
}
