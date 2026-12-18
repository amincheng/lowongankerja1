import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, BookOpen } from 'lucide-react';
import { articleExcerpt, safeArticleHref } from '../../../server/article-content.js';
import { requestJson } from '../../shared/http.js';
import { jobPageHref } from '../../shared/pageTitles.js';
import { articleListingPath, articlePagePath } from './navigation.js';

export function ArticleText({ text }) {
  return text.split(/(\blowongan\s+kerja\b)/gi).map((part, index) => index % 2
    ? <a key={index} href="https://www.lowongan1.com">{part}</a>
    : part);
}

const localeQuery = locale => locale === 'id' ? '' : '?lang=' + encodeURIComponent(locale);

function ArticleCover({ article, thumbnail = false }) {
  if (!article.hasCover) return null;
  return <figure className={thumbnail ? 'article-thumbnail' : 'article-cover'}>
    <img src={'/api/articles/' + article.slug + '/cover' + localeQuery(article.locale)}
      alt={article.coverAlt ?? ''} loading={thumbnail ? 'lazy' : undefined} />
    {!thumbnail && article.coverCredit && <figcaption>{article.coverCredit}</figcaption>}
  </figure>;
}

function ArticleLine({ text, runs, autoLink = true }) {
  if (!runs?.length) return autoLink ? <ArticleText text={text} /> : text;
  return runs.map((run, index) => {
    let content = run.text;
    if (run.bold) content = <strong>{content}</strong>;
    if (run.italic) content = <em>{content}</em>;
    const href = safeArticleHref(run.href);
    if (href) content = <a href={href}>{content}</a>;
    return <React.Fragment key={index}>{content}</React.Fragment>;
  });
}

function ArticleBlock({ block }) {
  if (block.type === 'bullet' || block.type === 'numbered') {
    const List = block.type === 'numbered' ? 'ol' : 'ul';
    return <List>{block.lines.map((line, index) => <li key={index}>
      <ArticleLine text={line} runs={block.inline?.[index]} />
    </li>)}</List>;
  }
  const Element = block.type === 'heading' ? 'h2' : block.type === 'subheading' ? 'h3' : 'p';
  return <Element>
    <ArticleLine text={block.text} runs={block.inline?.[0]} autoLink={block.type !== 'heading'} />
  </Element>;
}

export function ArticleBody({ article }) {
  return <div className="article-body">
    {article.body.map((block, index) => <ArticleBlock key={index} block={block} />)}
    {article.links?.length > 0 && <section>
      <h2>Baca Juga</h2>
      <ul>{article.links.map(link => <li key={link.href}><a href={link.href}>{link.label}</a></li>)}</ul>
    </section>}
    {article.related && <p>Baca juga{' '}
      <a href={'/artikel/' + article.related.slug + localeQuery(article.locale)}>{article.related.title}</a>
    </p>}
    {article.jobCategory && <p>
      <a href={jobPageHref(article.jobCategory)}>Lihat lowongan di bidang {article.jobCategory.name}</a>
    </p>}
  </div>;
}

function ArticleList({ articles }) {
  return <div className="article-list">
    {articles.length ? articles.map(article => (
      <article key={article.slug} className="article-card" lang={article.locale}>
        <ArticleCover article={article} thumbnail />
        <div className="article-card-content">
          {article.category && <a className="article-category" href={articleListingPath(article.categoryCode)}>{article.category}</a>}
          <h2><a href={'/artikel/' + article.slug + localeQuery(article.locale)}>{article.title}</a></h2>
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
          const selectedCategory = params.get('category');
          params.delete('category');
          if (!params.get('q')) params.delete('q');
          if (filters.has('lang')) params.set('lang', filters.get('lang'));
          window.location.assign(articleListingPath(selectedCategory, params));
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
        {data && <ArticlePagination page={page} totalPages={data.totalPages}
          pageUrl={value => articlePagePath(category, filters, value)} />}
      </div>
    </main>;
  }

  return <main className="container article-detail">
    <a className="article-back" href="/artikel"><ArrowLeft size={17} /> Semua artikel</a>
    {article ? (
      <article lang={article.locale}>
        <header className="article-heading">
          {article.category && <a className="article-category" href={articleListingPath(article.categoryCode)}>{article.category}</a>}
          <h1>{article.title}</h1>
          {article.excerpt && article.excerpt !== articleExcerpt(article.body) && <p><ArticleText text={article.excerpt} /></p>}
        </header>
        <ArticleCover article={article} />
        <ArticleBody article={article} />
      </article>
    ) : loadingOrError}
  </main>;
}
