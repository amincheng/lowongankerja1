import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, BookOpen } from 'lucide-react';
import { requestJson } from '../../shared/http.js';

const dateFormat = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta'
});

function ArticleDate({ date }) {
  return <time dateTime={date}>{dateFormat.format(new Date(date))}</time>;
}

function ArticleList({ articles }) {
  return <div className="article-list">
    {articles.length ? articles.map(article => (
      <article key={article.slug} className="article-card" lang={article.locale}>
        <div className="article-card-content">
          {article.category && <a className="article-category" href={'/artikel?category=' + article.categoryCode}>{article.category}</a>}
          <ArticleDate date={article.publishedAt} />
          <h2><a href={'/artikel/' + article.slug}>{article.title}</a></h2>
          <p>{article.excerpt}</p>
        </div>
        <ArrowUpRight className="article-card-arrow" aria-hidden="true" size={24} />
      </article>
    )) : <p>Belum ada artikel yang cocok dengan pilihan ini.</p>}
  </div>;
}

export default function ArticlePage({ slug }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [categories, setCategories] = useState([]);
  const article = data?.article;
  const [filters] = useState(() => new URLSearchParams(window.location.search));
  const search = filters.get('q') ?? '';
  const category = filters.get('category') ?? '';
  const page = Number(filters.get('page') ?? '1');

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    const endpoint = '/api/articles' + (slug ? '/' + encodeURIComponent(slug) : '?' + filters);
    requestJson(endpoint, { signal: controller.signal })
      .then(setData)
      .catch(error => {
        if (!controller.signal.aborted) setError(error.message);
      });
    if (!slug) {
      requestJson('/api/articles/categories', { signal: controller.signal })
        .then(data => setCategories(data.categories))
        .catch(() => {});
    }
    return () => controller.abort();
  }, [slug, retry, filters]);

  function pageUrl(value) {
    const params = new URLSearchParams(filters);
    params.set('page', String(value));
    return '/artikel?' + params;
  }

  useEffect(() => {
    const previous = document.title;
    document.title = (article?.title ?? 'Artikel Dunia Kerja & HRD') + ' | LowonganKerja1';
    return () => { document.title = previous; };
  }, [article]);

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
          <h1>Artikel Dunia Kerja &amp; HRD</h1>
          <p>Panduan untuk pencari kerja dan tim rekrutmen.</p>
        </div>
      </section>
      <div className="container">
        <form action="/artikel" className="article-filters application">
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
        {data && (page > 1 || data.hasNext) && <nav className="article-pagination" aria-label="Halaman artikel">
          {page > 1 && <a className="secondary" href={pageUrl(page - 1)}>Sebelumnya</a>}
          {data.hasNext && <a className="secondary" href={pageUrl(page + 1)}>Berikutnya</a>}
        </nav>}
      </div>
    </main>;
  }

  return <main className="container article-detail">
    <a className="article-back" href="/artikel"><ArrowLeft size={17} /> Semua artikel</a>
    {article ? (
      <article lang={article.locale}>
        <header className="article-heading">
          {article.category && <a className="article-category" href={'/artikel?category=' + article.categoryCode}>{article.category}</a>}
          <ArticleDate date={article.publishedAt} />
          <h1>{article.title}</h1>
          <p>{article.excerpt}</p>
        </header>
        <div className="article-body">
          {article.body.map((block, index) => block.type === 'heading'
            ? <h2 key={index}>{block.text}</h2>
            : <p key={index}>{block.text}</p>)}
        </div>
      </article>
    ) : loadingOrError}
  </main>;
}
