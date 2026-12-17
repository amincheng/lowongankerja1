// Match the subject of the article, not incidental examples in the body.
const fields = [
  [/\b(gudang|logistik|persediaan barang|pengiriman|kurir|stok|inventaris|rantai pasok)\b/i, 'Operasional, Logistik & Rantai Pasok (Supply Chain)'],
  [/\b(hotel|restoran|barista|kasir|ritel|toko|kedai|kafe|pramusaji|dapur)\b/i, 'Ritel, F&B & Perhotelan (Hospitality)'],
  [/\b(desain|desainer|fotografer|ilustrator|editor video|videografer|penyunting video|takarir)\b/i, 'Desain, Kreatif & Media'],
  [/\b(pemasaran|marketing|media sosial|copywriter)\b/i, 'Pemasaran & Komunikasi (Marketing)'],
  [/\b(perangkat lunak|programmer|penguji aplikasi|developer|software|pengembang web|teknisi jaringan)\b/i, 'Teknologi Informasi & Software (IT)'],
  [/\b(akuntansi|akuntan|pembukuan|perpajakan|staf keuangan)\b/i, 'Akuntansi, Keuangan & Perpajakan'],
  [/\b(tutor|pengajar|guru|instruktur|tentor)\b/i, 'Pendidikan & Pelatihan'],
  [/\b(penjualan|sales|pramuniaga)\b/i, 'Penjualan & Pengembangan Bisnis (Sales & BD)'],
  [/\b(layanan pelanggan|customer service|meja layanan|pusat panggilan|keluhan pelanggan|pesanan pelanggan|call center)\b/i, 'Layanan Pelanggan (Customer Service)'],
  [/\b(administrasi|admin|sekretaris|resepsionis|notulis|arsiparis)\b/i, 'Administrasi & Perkantoran'],
  [/\b(sopir|pengemudi|mekanik|bengkel)\b/i, 'Transportasi & Otomotif'],
  [/\b(pabrik|operator produksi|manufaktur)\b/i, 'Manufaktur, Produksi & Teknik (Engineering)'],
  [/\b(salon|kapster|terapis spa)\b/i, 'Perawatan Diri, Kecantikan & Kebugaran (Beauty & Wellness)'],
  [/\b(perawat|apoteker|tenaga medis|klinik|rumah sakit)\b/i, 'Kesehatan & Medis'],
  [/\b(petugas kebersihan|satpam|petugas keamanan)\b/i, 'Keamanan & Kebersihan (Security & Cleaning Service)'],
  [/\b(kru acara|panitia acara|dekorator|pembawa acara)\b/i, 'Seni, Hiburan & Event (Arts, Entertainment & Events)'],
  [/\b(hr|hrd|rekruter|rekrutmen|personalia|payroll|onboarding)\b/i, 'Sumber Daya Manusia (HR & Rekrutmen)']
];

export function jobCategoryName(article) {
  if (article.locale !== 'id') return null;
  const intro = article.body?.find(block => block.type === 'paragraph')?.text;
  for (const text of [article.title, article.excerpt, intro]) {
    if (!text) continue;
    const match = fields.find(([pattern]) => pattern.test(text));
    if (match) return match[1];
  }
  return ['rekrutmen', 'operasional-hr', 'employer-branding', 'teknologi-hr', 'kinerja-talent'].includes(article.categoryCode)
    ? 'Sumber Daya Manusia (HR & Rekrutmen)' : null;
}

const common = new Set('yang untuk dengan dari pada saat ketika kerja agar tanpa sebuah sebagai lewat dalam tentang setelah sebelum menjadi antara melalui lebih cara'.split(' '));
function keywords(title) {
  return new Set(title.toLowerCase().match(/[\p{L}\p{N}]+/gu)?.filter(word => word.length > 2 && !common.has(word)));
}

// Candidates arrive in reading order, starting just after the current slug.
export function relatedArticle(article, candidates) {
  const words = keywords(article.title);
  let best = null;
  let highest = -1;
  for (const candidate of candidates) {
    if (candidate.slug === article.slug) continue;
    let score = 0;
    for (const word of keywords(candidate.title)) if (words.has(word)) score++;
    if (score > highest) {
      highest = score;
      best = candidate;
    }
  }
  return best;
}

export function suggestArticleLinks(article, candidates, categories) {
  const links = [];
  const articleWords = keywords(article.title);
  const related = candidates.filter(item => item.slug !== article.slug)
    .map(item => ({ ...item, score: [...keywords(item.title)].filter(word => articleWords.has(word)).length }))
    .sort((a, b) => b.score - a.score);
  const relevant = related.filter(item => item.score > 0);
  for (const item of (relevant.length ? relevant : related.slice(0, 1)).slice(0, 3)) {
    links.push({ label: item.title, href: '/artikel/' + item.slug });
  }

  const category = categories.find(item => item.name === jobCategoryName(article));
  if (!category) return links;
  const path = '/lowongan/kategori/' + category.slug;
  links.push({ label: 'Lihat lowongan di bidang ' + category.name, href: path });
  const subject = keywords([article.title, article.excerpt, article.body?.[0]?.text].join(' '));
  const subcategory = category.subcategories
    .map(item => ({ ...item, score: [...keywords(item.name)].filter(word => subject.has(word)).length }))
    .sort((a, b) => b.score - a.score)[0];
  if (subcategory?.score > 0) {
    links.push({ label: 'Lihat lowongan ' + subcategory.name, href: path + '/' + subcategory.slug });
  }
  return links;
}
