import React, { useEffect, useRef, useState } from 'react';
import EmploymentTypeOptions from "../features/jobs/EmploymentTypeOptions.jsx";
import {
  ArrowDown, ArrowRight, ArrowUpRight, Bookmark, BriefcaseBusiness, ChevronDown, Globe2, Search, UserRound
} from 'lucide-react';
import AccountDialog from '../features/account/AccountDialog.jsx';
import JobPostDialog from '../features/employer/JobPostDialog.jsx';
import ProfileDialog from '../features/job-seeker/ProfileDialog.jsx';
import CompanyJobsPage from '../features/jobs/CompanyJobsPage.jsx';
import { JobCard, JobPage } from '../features/jobs/JobDetails.jsx';
import Dashboard from '../features/dashboard/Dashboard.jsx';
import CompanyDialog from '../features/employer/CompanyDialog.jsx';
import ArticlePage from '../features/articles/ArticlePage.jsx';
import LocationSearch from '../features/jobs/LocationSearch.jsx';
import { jobPageHref, pageTitleParams, readJobTaxonomy } from '../shared/pageTitles.js';
import { requestJson } from '../shared/http.js';
import ChatDialog from '../features/recruitment/ChatDialog.jsx';
import AdvancedJobFilters, { initialAdvancedFilters } from '../features/jobs/AdvancedJobFilters.jsx';
import SitePage from '../features/site/SitePage.jsx';
import { dashboardPath, dashboardRedirect, defaultCopyright, employerPostingPath, readDashboardSection, sitePages } from '../../server/site-pages.js';
import { PromotionDetail, PromotionEditor, PromotionList } from '../features/promotions/PromotionPages.jsx';
import { directoryPath, promotionEditorPath, promotionManagePath } from '../features/promotions/PromotionFields.jsx';
import PromotionExamples, { promotionExamplesPath } from '../features/promotions/PromotionExamples.jsx';

const initialFilters = {
  q: '', location: '', locationKey: '', type: '', sort: 'newest', ...initialAdvancedFilters
};

function readSaved() {
  try {
    const ids = JSON.parse(localStorage.getItem('karirkita-saved') || '[]');
    return Array.isArray(ids) ? ids : [];
  } catch {
    return [];
  }
}

function Brand() {
  return <img className="brand" src="/media/logo" alt="Lowongan1" width="920" height="189" />;
}

export default function App() {
  const [pathname, setPathname] = useState(() => window.location.pathname);
  const articleRoute = pathname.match(/^\/artikel(?:\/([^/]+))?\/?$/);
  const articleCategoryRoute = pathname.match(/^\/artikel\/kategori\/([^/]+)\/?$/);
  const companyReference = pathname.match(/^\/lowongan\/perusahaan\/([^/]+)\/?$/i)?.[1];
  const jobDetailRoute = pathname.match(/^\/lowongan\/([^/]+)\/?$/i);
  const path = pathname.toLowerCase().replace(/\/$/, '');
  const dashboardSection = readDashboardSection(path);
  const dashboardOpen = dashboardSection !== null;
  const isPostPage = path === employerPostingPath;
  const isPromotionEditor = path === promotionEditorPath;
  const ownedPromotionCode = path.startsWith(promotionManagePath + '/') ? path.slice(promotionManagePath.length + 1) : undefined;
  const isPromotionManager = path === promotionManagePath || Boolean(ownedPromotionCode);
  const isPromotionDirectory = path === directoryPath;
  const isPromotionExamples = path === promotionExamplesPath;
  const promotionCode = !isPromotionEditor && !isPromotionExamples && path.match(/^\/(?:cari-kerja|promosi-pencari-kerja)\/([^/]+)$/)?.[1];
  const [siteSettings, setSiteSettings] = useState({ pages: sitePages, copyright: defaultCopyright });
  const sitePage = siteSettings.pages.find(page => page.path === path);
  const isArticlesPage = Boolean(articleRoute || articleCategoryRoute);
  const isListingPage = !dashboardOpen && !isPostPage && !isArticlesPage && !companyReference &&
    !jobDetailRoute && !sitePage && !promotionCode && !isPromotionEditor && !isPromotionManager && !isPromotionDirectory && !isPromotionExamples;
  const employerSetup = new URLSearchParams(window.location.search).get('setup-employer') === '1';
  const [filters, setFilters] = useState(initialFilters);
  const [taxonomy, setTaxonomy] = useState(readJobTaxonomy);
  const [query, setQuery] = useState('');
  const [location, setLocation] = useState('');
  const [locationKey, setLocationKey] = useState('');
  const [searchSubmitted, setSearchSubmitted] = useState(false);
  const [completedSearch, setCompletedSearch] = useState(null);
  const [browseAll, setBrowseAll] = useState(() => window.location.hash === '#lowongan');
  const [jobs, setJobs] = useState([]);
  const [saved, setSaved] = useState(readSaved);
  const [view, setView] = useState(() => window.location.hash === '#tersimpan' ? 'saved' : 'all');
  const [chatDialog, setChatDialog] = useState(null);
  const [accountOpen, setAccountOpen] = useState(employerSetup || window.location.hash.startsWith('#aktivasi='));
  const [loginEmail, setLoginEmail] = useState('');
  const [registerEmployer, setRegisterEmployer] = useState(false);
  const [postOpen, setPostOpen] = useState(false);
  const [postCompanyId, setPostCompanyId] = useState(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [companyDialog, setCompanyDialog] = useState(null);
  const [dashboardRevision, setDashboardRevision] = useState(0);
  const [categoryCatalog, setCategoryCatalog] = useState(null);
  const [categoryRevision, setCategoryRevision] = useState(0);
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const results = useRef(null);
  const scrollToResults = useRef(false);
  const categories = categoryCatalog ?? [];
  const activeCategory = taxonomy.categorySlug ? categories.find(item => item.slug === taxonomy.categorySlug) :
    categories.find(item => item.name === taxonomy.categoryName);
  const activeSubcategory = taxonomy.subcategorySlug ? activeCategory?.subcategories.find(item => item.slug === taxonomy.subcategorySlug) :
    activeCategory?.subcategories.find(item => String(item.id) === taxonomy.subcategoryId);
  const category = activeCategory?.name ?? '';
  const subcategory = activeSubcategory ? String(activeSubcategory.id) : '';
  const taxonomyUnresolved = Boolean(
    ((taxonomy.categorySlug || taxonomy.categoryName) && !category) ||
    ((taxonomy.subcategorySlug || taxonomy.subcategoryId) && !subcategory)
  );
  const taxonomyMissing = view === 'all' && taxonomyUnresolved && categoryCatalog !== null;
  const advancedValues = Object.keys(initialAdvancedFilters).map(key => filters[key]);
  const hasFilters = filters.q || filters.location || filters.locationKey || category || filters.type || advancedValues.some(Boolean);
  const showFeatured = view === 'all' && !browseAll && !searchSubmitted && !hasFilters && !taxonomyUnresolved;
  const searchKey = JSON.stringify([searchSubmitted, filters.q, filters.location, filters.locationKey, category, subcategory]);
  const canRefineSearch = view === 'all' && !taxonomyUnresolved && (searchSubmitted || Boolean(category)) &&
    completedSearch === searchKey && !error;

  useEffect(() => {
    if (dashboardOpen) {
      window.scrollTo(0, 0);
    } else if (scrollToResults.current) {
      scrollToResults.current = false;
      results.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [dashboardOpen]);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/categories', { signal: controller.signal })
      .then(response => response.ok ? response.json() : [])
      .then(data => { if (!controller.signal.aborted) setCategoryCatalog(data); })
      .catch(() => { if (!controller.signal.aborted) setCategoryCatalog([]); });
    return () => controller.abort();
  }, [categoryRevision]);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/auth/session', { signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then(data => setUser(data?.user ?? null))
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setCheckingSession(false);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    requestJson('/api/site-content', { signal: controller.signal })
      .then(settings => { if (!controller.signal.aborted) setSiteSettings(settings); })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (isPostPage) document.title = 'Pasang Iklan Lowongan Kerja | Lowongan1';
  }, [isPostPage]);

  useEffect(() => {
    if (dashboardOpen) document.title = 'Dashboard | Lowongan1';
  }, [dashboardOpen]);

  useEffect(() => {
    if (isPostPage && !checkingSession && user?.role === 'employer') {
      setAccountOpen(false);
      setPostOpen(true);
    }
  }, [isPostPage, checkingSession, user?.role]);

  function updateSiteCopy(key, changes) {
    setSiteSettings(current => ({
      pages: current.pages.map(page => page.path === key ? { ...page, ...changes } : page),
      copyright: key === 'copyright' ? changes : current.copyright
    }));
  }

  useEffect(() => {
    if (!isListingPage || (view === 'all' && taxonomyUnresolved)) return;
    const controller = new AbortController();
    const params = new URLSearchParams(view === 'all' ? { ...filters, category, subcategory } : { sort: filters.sort });
    if (showFeatured) params.set('featured', '1');
    setLoading(true);
    setError(false);
    fetch('/api/jobs?' + params, { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then(data => {
        if (!controller.signal.aborted) {
          setJobs(data);
          if (view === 'all') setCompletedSearch(searchKey);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) { setError(true); setLoading(false); }
      });
    return () => controller.abort();
  }, [filters, view, retry, isListingPage, category, subcategory, taxonomyUnresolved, showFeatured, searchKey]);

  useEffect(() => {
    if (['#lowongan', '#tersimpan'].includes(window.location.hash)) results.current?.scrollIntoView();
  }, []);

  useEffect(() => {
    const destination = dashboardRedirect(pathname);
    if (!destination) return;
    window.history.replaceState(window.history.state, '', destination + window.location.search + window.location.hash);
    setPathname(destination);
  }, [pathname]);

  useEffect(() => {
    function onPopState() {
      setPathname(window.location.pathname);
      setTaxonomy(readJobTaxonomy());
      setView(window.location.hash === '#tersimpan' ? 'saved' : 'all');
      if (window.location.hash === '#lowongan') setBrowseAll(true);
      setAccountOpen(false);
      setCompanyDialog(null);
      setProfileOpen(false);
      setChatDialog(null);
      setPostOpen(false);
    }
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!isListingPage || taxonomyUnresolved) return;
    const controller = new AbortController();
    const params = pageTitleParams(category, subcategory);
    requestJson('/api/page-titles?' + params, { signal: controller.signal })
      .then(({ title }) => { if (!controller.signal.aborted) document.title = title; })
      .catch(() => {});
    return () => controller.abort();
  }, [category, subcategory, taxonomyUnresolved, isListingPage]);

  function updateFilters(values) {
    setFilters(previous => ({ ...previous, ...values }));
  }

  function navigate(href) {
    if (window.location.pathname + window.location.search + window.location.hash !== href) {
      window.history.pushState(null, '', href);
      setPathname(window.location.pathname);
      setTaxonomy(readJobTaxonomy());
    }
  }

  function updateTaxonomyUrl(category, subcategory) {
    navigate(jobPageHref(category, subcategory));
  }

  function navigateDashboard(section) {
    navigate(dashboardPath(section));
  }

  function selectTaxonomy(event, category, subcategory) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    updateTaxonomyUrl(category, subcategory);
    goToResults('all');
  }

  function toggleSave(id) {
    const next = saved.includes(id) ? saved.filter(value => value !== id) : [...saved, id];
    setSaved(next);
    try {
      localStorage.setItem('karirkita-saved', JSON.stringify(next));
    } catch {
      // The current session can still use its saved jobs.
    }
  }

  function goToResults(nextView) {
    const href = nextView === 'saved' ? '/#tersimpan' : '/#lowongan';
    if (dashboardOpen) {
      scrollToResults.current = true;
      setView(nextView);
      if (nextView === 'all') setBrowseAll(true);
      navigate(href);
      return;
    }
    if (!isListingPage) {
      window.location.assign(href);
      return;
    }
    setView(nextView);
    results.current?.scrollIntoView({ behavior: 'smooth' });
  }

  function browseJobs() {
    setBrowseAll(true);
    goToResults('all');
  }

  function openPost(companyId = null) {
    setAccountOpen(false);
    setPostCompanyId(companyId);
    setPostOpen(true);
  }

  function openEmployerRegistration() {
    setRegisterEmployer(true);
    setAccountOpen(true);
  }

  function openCompany(id = null) {
    setPostOpen(false);
    setCompanyDialog({ id });
  }

  function openProfile() {
    setAccountOpen(false);
    setProfileOpen(true);
  }

  function refreshDashboard() {
    setDashboardRevision(previous => previous + 1);
  }

  function updateUser(value) {
    setUser(value);
    if (value === null) {
      setChatDialog(null);
      setCompanyDialog(null);
      setProfileOpen(false);
      setPostOpen(false);
    }
  }

  function openChat(threadId = null) {
    setChatDialog({ threadId });
  }

  function search(event) {
    event.preventDefault();
    setSearchSubmitted(true);
    updateFilters({ q: query, location: locationKey ? '' : location, locationKey });
    goToResults('all');
  }

  function clearSearch() {
    setQuery('');
    setLocation('');
    setLocationKey('');
    setSearchSubmitted(false);
    setBrowseAll(false);
    updateTaxonomyUrl();
    setFilters(initialFilters);
  }

  const visibleJobs = view === 'saved' ? jobs.filter(job => saved.includes(job.id)) : jobs;

  return (
    <>
      <header className="header">
        <div className="container header-inner">
          <a href="/" className="home" aria-label="Lowongan1, beranda"><Brand /></a>
          <nav aria-label="Navigasi utama">
            <a className="header-post-link" href={promotionEditorPath}
              aria-current={isPromotionEditor && !dashboardOpen ? 'page' : undefined}>Pasang Iklan Cari Kerja</a>
            <button className={isListingPage && !dashboardOpen && view === 'all' ? 'current' : ''} onClick={browseJobs}>Jelajahi Lowongan</button>
            <a className="header-post-link" href={employerPostingPath} aria-current={isPostPage && !dashboardOpen ? 'page' : undefined}>Pasang Iklan Lowongan Kerja</a>
            <a href="/artikel" aria-current={isArticlesPage && !dashboardOpen ? 'page' : undefined}>Artikel</a>
          </nav>
          <button className={'saved-button' + (view === 'saved' ? ' current' : '')} onClick={() => goToResults('saved')}>
            <Bookmark size={17} /> <span>Tersimpan</span>{saved.length > 0 && <span className="saved-count">{saved.length}</span>}
          </button>
          <button className="account-button" onClick={() => setAccountOpen(true)} disabled={checkingSession}>
            <UserRound size={17} /><span>{user ? 'Akun' : 'Masuk'}</span>
          </button>
        </div>
      </header>
      {dashboardOpen ? user ? <Dashboard key={user.email} user={user} section={dashboardSection} onNavigate={navigateDashboard}
        categories={categories} revision={dashboardRevision} savedCount={saved.length}
        siteSettings={siteSettings} onSiteCopySaved={updateSiteCopy}
        onCatalogChanged={() => setCategoryRevision(previous => previous + 1)}
        onBrowse={() => goToResults('all')} onSaved={() => goToResults('saved')} onProfile={openProfile}
        onCompany={openCompany} onPost={openPost} onChat={openChat} /> :
        <main className="container dashboard">
          <h1>Dashboard</h1>
          {checkingSession ? <p role="status">Memeriksa akun…</p> : <>
            <p>Masuk untuk membuka dashboard.</p>
            <button className="primary" type="button" onClick={() => setAccountOpen(true)}>Masuk ke dashboard</button>
          </>}
        </main> : isPostPage ?
          <main className="container promotion-page">
            <h1>Pasang Iklan Lowongan Kerja</h1>
            {checkingSession ? <p role="status">Memeriksa akun…</p> : user?.role === 'employer' ?
              <button className="primary" type="button" onClick={() => openPost()}>Buka formulir lowongan</button> : user ?
              <>
                <p>Masuk dengan akun pemberi kerja untuk membuka formulir lowongan.</p>
                <button className="secondary" type="button" onClick={() => setAccountOpen(true)}>Ganti akun</button>
              </> : <>
                <p>Masuk atau daftar sebagai pemberi kerja untuk memasang iklan lowongan.</p>
                <div className="account-actions">
                  <button className="primary" type="button" onClick={() => setAccountOpen(true)}>Masuk sebagai pemberi kerja</button>
                  <button className="secondary" type="button" onClick={openEmployerRegistration}>Daftar sebagai pemberi kerja</button>
                </div>
              </>}
          </main> : sitePage ?
          <SitePage page={sitePage} /> : isPromotionEditor || isPromotionManager ?
          <PromotionEditor key={path} user={user} checkingSession={checkingSession} manage={isPromotionManager}
            code={ownedPromotionCode} onSignIn={(email = '') => {
            setLoginEmail(email);
            setAccountOpen(true);
          }} /> : isPromotionExamples ? <PromotionExamples /> : isPromotionDirectory ?
          <PromotionList directory user={user} checkingSession={checkingSession} /> : promotionCode ?
          <PromotionDetail code={promotionCode} user={user} checkingSession={checkingSession} onSignIn={() => setAccountOpen(true)}
            onRegister={openEmployerRegistration} onChat={openChat} /> : isArticlesPage ?
          <ArticlePage slug={articleRoute?.[1]} categoryCode={articleCategoryRoute?.[1]} /> : companyReference ?
          <CompanyJobsPage key={companyReference} reference={companyReference} saved={saved} onSave={toggleSave} /> : jobDetailRoute ?
          <JobPage reference={jobDetailRoute[1]} user={user} checkingSession={checkingSession}
            onSignIn={() => setAccountOpen(true)} onChat={openChat} /> : <main>
        <section className="hero">
          <div className="hero-pattern" aria-hidden="true" />
          <div className="container hero-inner">
            <h1>Temukan pekerjaan<br />yang <em>klik</em> denganmu<span>.</span></h1>
            <p>Cari peluang kerja berdasarkan posisi, lokasi, atau cara kerja yang kamu inginkan.</p>
            <form className="search" onSubmit={search}>
              <label><Search size={20} /><input aria-label="Posisi atau perusahaan" placeholder="Posisi atau perusahaan" value={query} maxLength={120} onChange={event => setQuery(event.target.value)} /></label>
              <LocationSearch label="Kota atau wilayah" value={location} selectedKey={locationKey}
                onChange={value => { setLocation(value); setLocationKey(''); }}
                onSelect={(key, label) => { setLocation(label); setLocationKey(key); }} />
              <button className="primary" type="submit">Cari lowongan <ArrowRight size={18} /></button>
            </form>
            <div className="quick-search">
              <span>Pencarian populer</span>
              {['Frontend', 'Desain', 'Remote'].map(term => (
                <button key={term} onClick={() => {
                  setSearchSubmitted(true);
                  setQuery(term === 'Remote' ? '' : term);
                  setLocation(term === 'Remote' ? term : '');
                  setLocationKey(term === 'Remote' ? 'remote' : '');
                  updateTaxonomyUrl();
                  setFilters({ ...initialFilters, q: term === 'Remote' ? '' : term, locationKey: term === 'Remote' ? 'remote' : '' });
                  goToResults('all');
                }}>{term}<ArrowUpRight size={12} /></button>
              ))}
            </div>
          </div>
        </section>
        <section className="container listing" ref={results} id="lowongan" aria-labelledby="listing-title">
          <div className="listing-heading">
            <div>
              <h2 id="listing-title">{view === 'saved' ? 'Lowongan tersimpan' : taxonomyMissing ? 'Kategori lowongan tidak ditemukan' :
                activeSubcategory?.name || activeCategory?.name || (showFeatured ? 'Lowongan kerja terbaru' : 'Jelajahi lowongan')}</h2>
              {!taxonomyMissing && <p aria-live="polite">{loading ? 'Memuat lowongan…' : error ? 'Lowongan belum bisa dimuat.' :
                visibleJobs.length + ' lowongan' + (view === 'saved' ? ' tersimpan' : showFeatured ? ' ditampilkan' : ' ditemukan')}</p>}
            </div>
            {!showFeatured && !taxonomyMissing && <label className="select sort"><ArrowDown size={15} /><select aria-label="Urutkan lowongan" value={filters.sort} onChange={event => updateFilters({ sort: event.target.value })}><option value="newest">Terbaru</option><option value="oldest">Terlama</option></select><ChevronDown size={14} /></label>}
          </div>
          {view === 'all' && !taxonomyMissing && activeCategory?.subcategories.length > 0 && (
            <nav className="subcategory-directory" aria-labelledby="subcategory-directory-title">
              <h3 id="subcategory-directory-title">Subkategori lowongan</h3>
              <div className="categories subcategories">
                {activeCategory.subcategories.map(item => (
                  <a key={item.id} href={jobPageHref(activeCategory, item)}
                    className={String(item.id) === subcategory ? 'selected' : ''}
                    aria-current={String(item.id) === subcategory ? 'page' : undefined}
                    onClick={event => selectTaxonomy(event, activeCategory, item)}>{item.name}</a>
                ))}
                {activeSubcategory && <a href={jobPageHref(activeCategory)}
                  onClick={event => selectTaxonomy(event, activeCategory)}>Semua subkategori</a>}
              </div>
            </nav>
          )}
          {canRefineSearch && (
            <div className="filter-bar">
              <label className="select"><select aria-label="Tipe pekerjaan" value={filters.type} onChange={event => updateFilters({ type: event.target.value })}><EmploymentTypeOptions empty="Semua tipe" selected={filters.type} /></select><ChevronDown size={14} /></label>
            </div>
          )}
          {canRefineSearch && (
            <AdvancedJobFilters key={JSON.stringify(advancedValues)} filters={filters} onApply={updateFilters} />
          )}
          <div className="job-list" aria-busy={loading}>
            {taxonomyMissing ? <div className="empty"><button onClick={clearSearch}>Lihat semua lowongan</button></div> :
              loading ? <div className="empty"><BriefcaseBusiness size={26} /><p>Memuat daftar lowongan…</p></div> :
              error ? <div className="empty"><p>Pastikan server dan database berjalan.</p><button onClick={() => setRetry(previous => previous + 1)}>Coba lagi</button></div> :
              visibleJobs.length === 0 ? <div className="empty"><Search size={26} /><p>{view === 'saved' ? 'Belum ada lowongan tersimpan.' : 'Belum ada lowongan yang cocok.'}</p>{view === 'all' && hasFilters && <button onClick={clearSearch}>Atur ulang pencarian</button>}</div> :
                visibleJobs.map(job => <JobCard job={job} key={job.id} saved={saved.includes(job.id)} onSave={() => toggleSave(job.id)} />)}
          </div>
          {showFeatured && !loading && !error && visibleJobs.length > 0 && (
            <button className="secondary more-jobs" onClick={browseJobs}>Lihat semua lowongan <ArrowRight size={16} /></button>
          )}
        </section>
        {!path && view === 'all' && <PromotionList user={user} checkingSession={checkingSession} />}
        {view === 'all' && categories.length > 0 && (
          <section className="container category-directory" aria-labelledby="category-directory-title">
            <h2 id="category-directory-title">Kategori Lowongan Kerja</h2>
            <nav className="categories" aria-label="Kategori lowongan">
              {[null, ...categories].map(item => (
                <a key={item?.name ?? ''} href={jobPageHref(item)}
                  className={!taxonomyMissing && (item?.name ?? '') === category ? 'selected' : ''}
                  aria-current={!taxonomyMissing && (item?.name ?? '') === category && !subcategory ? 'page' : undefined}
                  onClick={event => selectTaxonomy(event, item)}>{item?.name ?? 'Semua'}</a>
              ))}
            </nav>
          </section>
        )}
      </main>}
      <footer className="footer">
        <div className="container footer-inner">
          <a className="home" href="/" aria-label="Lowongan1, beranda"><Brand /></a>
          <nav className="footer-links" aria-label="Informasi Lowongan1">
            {siteSettings.pages.map(page => <a key={page.path} href={page.path} aria-current={!dashboardOpen && sitePage === page ? 'page' : undefined}>
              {page.title}
            </a>)}
          </nav>
          <span><Globe2 size={16} aria-hidden="true" /> Bahasa Indonesia</span>
        </div>
        <p className="container footer-copyright">{siteSettings.copyright.text}</p>
      </footer>
      {accountOpen && <AccountDialog user={user} initialSetup={employerSetup} initialEmployerRegistration={registerEmployer}
        initialLoginEmail={loginEmail} onUserChange={updateUser}
        onClose={() => { setLoginEmail(''); setRegisterEmployer(false); setAccountOpen(false); }}
        onAddJob={() => openPost()} onOpenProfile={openProfile} onDashboard={() => {
        setAccountOpen(false);
        if (!dashboardOpen) navigateDashboard('overview');
      }} />}
      {profileOpen && <ProfileDialog onClose={() => {
        setProfileOpen(false);
        if (dashboardOpen) refreshDashboard();
      }} />}
      {companyDialog && <CompanyDialog companyId={companyDialog.id} onClose={() => setCompanyDialog(null)} onSaved={refreshDashboard} />}
      {chatDialog && user && <ChatDialog initialThread={chatDialog.threadId}
        admin={user.role === 'super_admin'} onClose={() => setChatDialog(null)} />}
      {postOpen && <JobPostDialog categories={categories} initialCompanyId={postCompanyId} returnToDashboard={dashboardOpen}
        onManageCompany={openCompany}
        onClose={() => setPostOpen(false)} onPublished={() => {
        setRetry(previous => previous + 1);
        if (dashboardOpen) {
          refreshDashboard();
        } else {
          if (isListingPage) clearSearch();
          goToResults('all');
        }
      }} />}
    </>
  );
}
