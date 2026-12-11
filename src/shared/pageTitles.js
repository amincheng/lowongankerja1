export function pageTitleParams(category, subcategory) {
  const params = new URLSearchParams();
  if (category) params.set('kategori', category);
  if (category && subcategory) params.set('subkategori', subcategory);
  return params;
}

export function jobPageHref(category, subcategory = '') {
  const params = pageTitleParams(category, subcategory).toString();
  return params ? '/?' + params : '/';
}
