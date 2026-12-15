export function normalizeIndonesianMobile(value) {
  if (typeof value !== 'string' || value.length > 35 || !/^[+\d\s().-]+$/.test(value)) return null;
  const digits = value.replace(/[\s().-]/g, '');
  const national = digits.replace(/^\+?62/, '0');
  return /^08\d{8,11}$/.test(national) ? '+62' + national.slice(1) : null;
}

export function displayWhatsApp(value) {
  const indonesian = normalizeIndonesianMobile(value);
  return indonesian ? '0' + indonesian.slice(3) : value;
}
