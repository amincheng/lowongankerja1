import { defaultSiteContent } from './site-content-defaults.js';

export const employerPostingPath = '/pasang-iklan-lowongan-kerja';
export const promotionEditorPath = '/pasang-iklan-cari-kerja';
export const promotionManagePath = '/iklan-cari-kerja-saya';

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
