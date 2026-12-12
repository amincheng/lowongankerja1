import nodemailer from 'nodemailer';
import { jobCodePath } from '../jobs/public-url.js';

export function normalizeEmail(value) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return email.length <= 254 && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(email) ? email : null;
}

const from = normalizeEmail(process.env.SMTP_FROM);
const site = URL.parse(process.env.PUBLIC_SITE_URL ?? '');
const smtp = URL.parse(process.env.SMTP_URL ?? '');
const mailer = createMailer();

function createMailer() {
  if (!from || site?.protocol !== 'https:' || site.username || site.password ||
      !smtp?.hostname || !['smtp:', 'smtps:'].includes(smtp.protocol)) return null;
  try {
    return nodemailer.createTransport({
      host: smtp.hostname,
      port: Number(smtp.port) || (smtp.protocol === 'smtps:' ? 465 : 587),
      secure: smtp.protocol === 'smtps:',
      requireTLS: smtp.protocol === 'smtp:',
      auth: smtp.username ? { user: decodeURIComponent(smtp.username), pass: decodeURIComponent(smtp.password) } : undefined,
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 12000
    });
  } catch {
    return null;
  }
}

export const mailEnabled = Boolean(mailer);

export async function sendPostingEmail({ job, to, test, password }) {
  const jobUrl = new URL(jobCodePath(job.id), site).href;
  const accountUrl = new URL(password ? '/?setup-employer=1' : '/', site).href;
  const subject = job.title.replace(/\s+/g, ' ');
  const text = [
    test ? 'Ini email uji coba.' : null,
    'Yth. tim ' + job.company + ',',
    'Lowongan “' + job.title + '” sudah terbit di LowonganKerja1.',
    'Lihat iklan ' + jobUrl,
    'Email akun ' + job.email,
    password ? 'Kata sandi sementara ' + password : null,
    password ? 'Buat kata sandi baru melalui ' + accountUrl + ' dalam 24 jam.' :
      'Masuk di ' + accountUrl + ' untuk melihat lowongan dan lamaran dari dashboard pemberi kerja.',
    'LowonganKerja1'
  ].filter(Boolean).join('\n\n');
  const result = await mailer.sendMail({
    from: { name: 'LowonganKerja1', address: from }, to: { name: '', address: to },
    subject: (test ? '[TES] ' : '') + 'Lowongan sudah terbit: ' + subject, text
  });
  if (!result.accepted?.length) throw new Error('Tidak ada penerima yang diterima oleh SMTP.');
}
