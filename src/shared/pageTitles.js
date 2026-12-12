export function pageTitleParams(category, subcategory) {
  const params = new URLSearchParams();
  if (category) params.set('kategori', category);
  if (category && subcategory) params.set('subkategori', subcategory);
  return params;
}

export function jobPageHref(category, subcategory) {
  if (!category?.slug) return '/';
  return '/lowongan/kategori/' + category.slug + (subcategory?.slug ? '/' + subcategory.slug : '');
}

export function readJobTaxonomy() {
  const route = window.location.pathname.match(/^\/lowongan\/kategori\/([^/]+)(?:\/([^/]+))?\/?$/);
  if (route) return { categorySlug: route[1], subcategorySlug: route[2] };
  const params = new URLSearchParams(window.location.search);
  return { categoryName: params.get('kategori'), subcategoryId: params.get('subkategori') };
}
