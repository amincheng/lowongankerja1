import React, { useEffect } from 'react';
import { ChevronRight } from 'lucide-react';
import { sitePageTitle } from '../../../server/site-pages.js';
import SiteText from './SiteText.jsx';

export default function SitePage({ page }) {
  useEffect(() => {
    document.title = sitePageTitle(page);
  }, [page]);

  return <main className="site-page">
    <header className="site-page-heading">
      <div className="container">
        <nav className="site-breadcrumb" aria-label="Lokasi halaman">
          <a href="/">Beranda</a><ChevronRight size={15} aria-hidden="true" />
          <span aria-current="page">{page.title}</span>
        </nav>
        <h1>{page.title}</h1>
        <p>{page.intro}</p>
      </div>
    </header>
    <div className="container site-page-layout">
      <nav className="site-page-index" aria-label="Daftar isi">
        <h2>Di halaman ini</h2>
        <ul>{page.sections.map(section => <li key={section.id}><a href={'#' + section.id}>{section.title}</a></li>)}</ul>
      </nav>
      <article className="site-page-article" aria-label={page.title}>
        {page.sections.map(section => <section key={section.id} id={section.id}>
          <h2>{section.title}</h2>
          <SiteText body={section.body} />
        </section>)}
      </article>
    </div>
  </main>;
}
