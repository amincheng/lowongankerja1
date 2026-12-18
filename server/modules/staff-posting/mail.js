import { activationSender, createMailer, site } from '../email/settings.js';
import { jobCodePath } from '../jobs/public-url.js';
import { promotionEditorPath } from '../../site-pages.js';

export function normalizeEmail(value) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return email.length <= 254 && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(email) ? email : null;
}

export async function sendPromotionReminder(config, to, expiry) {
  const until = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'Asia/Jakarta' }).format(expiry);
  const mailer = await createMailer(config);
  const result = await mailer.sendMail({
    from: { name: config.name, address: config.from }, to: { name: '', address: to },
    subject: 'Iklan Cari Kerja Anda segera berakhir',
    text: 'Iklan Anda tayang sampai ' + until + ' (WIB). Masih mencari kerja? Perpanjang di ' +
      new URL(promotionEditorPath, site).href
  });
  if (!result.accepted?.length) throw new Error('Email pengingat belum diterima oleh SMTP.');
}

export async function sendPostingEmail(config, { job, to, test, password }) {
  const jobUrl = new URL(jobCodePath(job.id), site).href;
  const accountUrl = new URL('/dashboard', site).href;
  const subject = job.title.replace(/\s+/g, ' ');
  const text = [
    test ? 'Ini email uji coba.' : null,
    'Yth. tim ' + job.company + ',',
    'Lowongan “' + job.title + '” sudah terbit di Lowongan1.',
    'Lihat iklan ' + jobUrl,
    'Nama pengguna (email) ' + job.email,
    password ? (test ? 'Kata sandi contoh ' : 'Kata sandi awal ') + password : null,
    'Masuk di ' + accountUrl + ' untuk melihat lowongan dan lamaran dari dashboard pemberi kerja.',
    password ? 'Kata sandi dapat diubah kapan saja melalui Akun → Ganti Kata Sandi.' : null,
    'Lowongan1'
  ].filter(Boolean).join('\n\n');
  const mailer = await createMailer(config);
  const result = await mailer.sendMail({
    from: { name: config.name, address: config.from }, to: { name: '', address: to },
    subject: (test ? '[TES] ' : '') + 'Lowongan sudah terbit: ' + subject, text
  });
  if (!result.accepted?.length) throw new Error('Tidak ada penerima yang diterima oleh SMTP.');
}

export async function sendActivationEmail(config, to, token, fromPromotion = false, requiresAdminApproval = false) {
  const url = new URL((fromPromotion ? promotionEditorPath : '/') + '#aktivasi=' + token, site);
  const mailer = await createMailer(config);
  const result = await mailer.sendMail({
    from: { name: config.name, address: activationSender },
    to: { name: '', address: to },
    subject: 'Aktifkan akun Lowongan1 Anda',
    text: [
      'Buka tautan berikut dan pilih “Aktifkan akun” untuk menyelesaikan pendaftaran di Lowongan1.',
      url.href,
      ...(fromPromotion ? ['Setelah akun aktif, masuk untuk melanjutkan pengisian iklan Cari Kerja.'] : []),
      ...(requiresAdminApproval ? ['Setelah email terverifikasi, akun pemberi kerja menunggu persetujuan pengelola situs.'] : []),
      'Tautan ini berlaku selama 24 jam dan hanya bisa digunakan sekali. Jangan bagikan tautan ini.',
      'Jika Anda tidak mendaftar, abaikan email ini.'
    ].join('\n\n')
  });
  if (!result.accepted?.length) throw new Error('SMTP menolak email aktivasi.');
}
