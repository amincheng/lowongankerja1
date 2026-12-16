export function articleListingPath(category, params) {
  const path = category ? '/artikel/kategori/' + encodeURIComponent(category) : '/artikel';
  const query = params?.toString();
  return query ? path + '?' + query : path;
}

export function articlePagePath(category, filters, page) {
  const params = new URLSearchParams(filters);
  params.delete('category');
  if (page === 1) params.delete('page');
  else params.set('page', String(page));
  return articleListingPath(category, params);
}
