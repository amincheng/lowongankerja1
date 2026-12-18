import { defaultSiteContent } from './site-content-defaults.js';

export const employerPostingPath = '/pasang-iklan-lowongan-kerja';
export const promotionEditorPath = '/pasang-iklan-cari-kerja';
export const promotionManagePath = '/iklan-cari-kerja-saya';
const dashboardSections = {
  overview: '',
  postings: 'posting-lowongan',
  moderation: 'daftar-lowongan',
  jobs: 'kelola-lowongan-kerja',
  premium: 'iklan-premium',
  'premium-requests': 'permintaan-premium',
  employers: 'daftar-pemberi-kerja',
  seekers: 'daftar-pencari-kerja',
  accounts: 'akun-pengguna',
  companies: 'daftar-perusahaan',
  applications: 'kelola-lamaran-kerja',
  candidates: 'cari-kandidat',
  chats: 'percakapan-terbaru',
  chat: 'kelola-percakapan',
  access: 'permintaan-akses-cari-kerja',
  promotions: 'moderasi-cari-kerja',
  articles: 'kelola-artikel',
  team: 'tim-dan-izin',
  categories: 'kategori-lowongan',
  subcategories: 'subkategori-lowongan',
  'employment-types': 'tipe-kerja',
  skills: 'daftar-keahlian',
  'article-categories': 'kategori-artikel',
  locations: 'wilayah',
  'location-tags': 'tag-lokasi',
  'tag-types': 'jenis-tag-lokasi',
  'skill-suggestions': 'usulan-keahlian',
  'region-groups': 'grup-wilayah',
  'search-synonyms': 'sinonim-pencarian',
  packages: 'paket-iklan-dan-kuota',
  'page-titles': 'judul-halaman',
  'site-copy': 'isi-halaman-dan-hak-cipta',
  email: 'pengaturan-email',
  storage: 'penyimpanan-r2',
  'promotion-settings': 'pengaturan-iklan-cari-kerja',
  backup: 'cadangan-basis-data',
  history: 'riwayat-pembaruan-dan-basis-data'
};
const dashboardKeys = new Map(Object.entries(dashboardSections).map(([key, slug]) => [slug, key]));
dashboardKeys.set('pasang-lowongan', 'postings');
const accountDetails = new Map([
  ['job_seeker', 'pencari-kerja'], ['employer', 'pemberi-kerja'],
  ['support', 'tim-pendukung'], ['super_admin', 'super-admin']
]);
const accountDetailKeys = new Map([...accountDetails].map(([key, slug]) => [slug, key]));

export function dashboardPath(section) {
  const [key, detail] = section.split('/');
  const slug = Object.hasOwn(dashboardSections, key) ? dashboardSections[key] : key;
  if (!slug) return '/dashboard';
  const detailSlug = key === 'accounts' ? accountDetails.get(detail) ?? detail :
    key === 'subcategories' && detail === 'all' ? 'semua' : detail;
  return '/dashboard/' + slug + (detailSlug ? '/' + detailSlug : '');
}

export function readDashboardSection(path) {
  const route = path.match(/^\/dashboard(?:\/([^/]+)(?:\/([^/]+))?)?\/?$/i);
  if (!route) return null;
  const [, slug, detail] = route;
  if (!slug) return 'overview';
  const key = dashboardKeys.get(slug.toLowerCase()) ?? slug.toLowerCase();
  const detailKey = key === 'accounts' ? accountDetailKeys.get(detail) ?? detail :
    key === 'subcategories' && detail === 'semua' ? 'all' : detail;
  return detailKey ? key + '/' + detailKey : key;
}

export function dashboardRedirect(path) {
  const section = readDashboardSection(path);
  if (!section || !Object.hasOwn(dashboardSections, section.split('/')[0])) return null;
  const destination = dashboardPath(section);
  return destination === path ? null : destination;
}

export const articleDashboardSection = 'articles';
export const articleDashboardPath = dashboardPath(articleDashboardSection);

export const sitePages = [
  {
    path: '/tentang-kami',
    title: 'Tentang Kami',
    description: 'Kenali Lowongan1, platform yang membantu pencari kerja di Indonesia menemukan peluang dan membantu pemberi kerja menjangkau kandidat.'
  },
  {
    path: '/kebijakan-privasi',
    title: 'Kebijakan Privasi',
    description: 'Ketahui bagaimana Lowongan1 menggunakan data akun, profil, lamaran, dan chat, serta cara mengelola pilihan privasi Anda.'
  },
  {
    path: '/syarat-ketentuan',
    title: 'Syarat & Ketentuan',
    description: 'Baca aturan penggunaan Lowongan1 untuk akun, iklan lowongan, lamaran, chat rekrutmen, dan paket pemasangan iklan.'
  }
].map(page => ({ ...page, ...defaultSiteContent[page.path], revision: 0 }));

export const defaultCopyright = { text: '© 2026 Lowongan1. Hak Cipta Dilindungi.', revision: 0 };

export const sitePageTitle = page => page.title + ' | Lowongan1';
