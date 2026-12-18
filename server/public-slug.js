export function slugText(value, limit) {
  return value.normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+/, '').slice(0, limit).replace(/-+$/, '');
}

export function promotionPath(headline, id) {
  const title = slugText(headline, 96) || 'iklan';
  return '/cari-kerja/' + title + '-ck-' + String(id).padStart(6, '0');
}
