import { defaultSiteContent } from './site-content-defaults.js';

export const sitePages = [
  {
    path: '/tentang-kami',
    title: 'Tentang Kami',
    description: 'Kenali LowonganKerja1, platform yang membantu pencari kerja di Indonesia menemukan peluang dan membantu pemberi kerja menjangkau kandidat.'
  },
  {
    path: '/kebijakan-privasi',
    title: 'Kebijakan Privasi',
    description: 'Ketahui bagaimana LowonganKerja1 menggunakan data akun, profil, lamaran, dan chat, serta cara mengelola pilihan privasi Anda.'
  },
  {
    path: '/syarat-ketentuan',
    title: 'Syarat & Ketentuan',
    description: 'Baca aturan penggunaan LowonganKerja1 untuk akun, iklan lowongan, lamaran, chat rekrutmen, dan paket pemasangan iklan.'
  }
].map(page => ({ ...page, ...defaultSiteContent[page.path], revision: 0 }));

export const defaultCopyright = { text: '© 2026 LowonganKerja1. Hak Cipta Dilindungi.', revision: 0 };

export const sitePageTitle = page => page.title + ' | LowonganKerja1';
