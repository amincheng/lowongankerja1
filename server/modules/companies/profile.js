import { safeArticleHref } from '../../article-content.js';
import { validEmail } from '../recruitment/rules.js';
import { pool } from '../../database/pool.js';
import { domicileCountryName } from '../../country-codes.js';
import { normalizeIndonesianMobile } from '../../indonesian-mobile.js';
import { isDistrictCode, regionCodes } from '../locations/tags.js';

export const validEmployerType = value => ['company', 'individual'].includes(value);

const companyFields = { name: 120, industry: 120, location: 250, website: 500 };

export function companyContactValues(website = '', whatsapp = '') {
  if (typeof website !== 'string' || website.length > 500) {
    return { error: 'Alamat situs perusahaan maksimal 500 karakter.' };
  }
  const address = website.trim();
  const url = address ? safeArticleHref(address) : '';
  if (address && (!url || url.startsWith('/'))) {
    return { error: 'Alamat situs perusahaan harus menggunakan HTTP atau HTTPS.' };
  }
  if (typeof whatsapp !== 'string' || whatsapp.length > 35) {
    return { error: 'Isi nomor WhatsApp perusahaan yang valid.' };
  }
  const phone = whatsapp.trim();
  const number = (normalizeIndonesianMobile(phone) ?? phone).replace(/^\+/, '');
  if (phone && !/^[1-9]\d{7,14}$/.test(number)) {
    return { error: 'Gunakan nomor WhatsApp dengan kode negara, misalnya 6281234567890.' };
  }
  return { website: address, whatsapp: number };
}

export function companyValues(data, nameRequired, descriptionLimit = 2000) {
  const fields = Object.entries({ ...companyFields, description: descriptionLimit });
  if (data.employerType !== undefined && !validEmployerType(data.employerType)) {
    return { error: 'Pilih jenis pemberi kerja yang valid.' };
  }
  if (fields.some(([key, limit]) => typeof data[key] !== 'string' || data[key].length > limit || data[key].includes('\0')) ||
      (nameRequired && !data.name.trim())) {
    return { error: nameRequired ? 'Isi nama perusahaan dan periksa kembali data lainnya.' : 'Periksa kembali data perusahaan.' };
  }
  const { address, email, openingTemplate, whatsapp } = data;
  const contact = companyContactValues(data.website, whatsapp);
  if (contact.error) return contact;
  if (openingTemplate !== undefined &&
      (typeof openingTemplate !== 'string' || openingTemplate.length > 1000 || openingTemplate.includes('\0'))) {
    return { error: 'Template paragraf pembuka maksimal 1.000 karakter.' };
  }
  if (address !== undefined && (typeof address !== 'string' || address.length > 500 || address.includes('\0'))) {
    return { error: 'Periksa kembali alamat pemberi kerja.' };
  }
  if (email !== undefined && (typeof email !== 'string' || email.length > 254 ||
      (email.trim() && !validEmail(email.trim())))) {
    return { error: 'Isi email perusahaan yang valid.' };
  }
  return { values: fields.map(([key]) => data[key].trim()), employerType: data.employerType,
    address: address?.trim() ?? null, email: email?.trim() ?? null, whatsapp: whatsapp === undefined ? null : contact.whatsapp,
    openingTemplate: openingTemplate?.trim() ?? null };
}

export async function companyProfileRegion(region) {
  if (region === undefined) return {};
  const { countryCode, provinceCode, cityCode, districtCode, provinceName = '', cityName = '' } = region ?? {};
  const countryName = domicileCountryName(countryCode);
  if (!countryName) return { error: 'Pilih negara profil perusahaan.' };

  if (countryCode === 'ID') {
    if (!regionCodes(countryCode, provinceCode, cityCode) || !isDistrictCode(districtCode)) {
      return { error: 'Pilih provinsi, kabupaten/kota, dan kecamatan perusahaan.' };
    }
    const { rows: [names] } = await pool.query(
      `SELECT p.name AS "provinceName", c.name AS "cityName", d.name AS "districtName"
       FROM districts d JOIN cities c ON (c.country_code, c.province_code, c.code) =
         (d.country_code, d.province_code, d.city_code)
       JOIN provinces p ON (p.country_code, p.code) = (d.country_code, d.province_code)
       WHERE (d.country_code, d.province_code, d.city_code, d.code) = ($1, $2, $3, $4)`,
      [countryCode, provinceCode, cityCode, districtCode]
    );
    if (!names) return { error: 'Wilayah perusahaan tidak ditemukan. Pilih wilayah dari daftar.' };
    return { profileRegion: { countryCode, provinceCode, cityCode, districtCode, ...names }, location: names.cityName };
  }

  const validName = name => typeof name === 'string' && name.length <= 100 &&
    (!name.trim() || /^(?=.*\p{L})[\p{L}\p{M}\p{N}\p{Zs}.'’(),&/-]+$/u.test(name.trim()));
  if (!validName(provinceName) || !validName(cityName) || !cityName.trim()) {
    return { error: 'Isi kota perusahaan dan provinsi atau negara bagian jika ada.' };
  }
  return { profileRegion: { countryCode, countryName, provinceName: provinceName.trim(), cityName: cityName.trim() },
    location: [cityName.trim(), countryName].join(', ') };
}
