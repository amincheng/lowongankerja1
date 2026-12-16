const formatter = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' });
export const wibDate = value => value ? formatter.format(new Date(value)) + ' WIB' : '—';
