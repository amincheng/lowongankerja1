export function jobCode(id) {
  return 'LK-' + String(id).padStart(6, '0');
}

export function jobCodePath(id) {
  return '/lowongan/' + jobCode(id).toLowerCase();
}
