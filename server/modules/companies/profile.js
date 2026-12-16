import { validEmail } from '../recruitment/rules.js';
import { pool } from '../../database/pool.js';
import { domicileCountryName } from '../../country-codes.js';
import { isDistrictCode, regionCodes } from '../locations/tags.js';

export const validEmployerType = value => ['company', 'individual'].includes(value);

const companyFields = { name: 120, industry: 120, location: 250, website: 500 };

export function companyValues(data, nameRequired, descriptionLimit = 2000) {
  const fields = Object.entries({ ...companyFields, description: descriptionLimit });
  if (data.employerType !== undefined && !validEmployerType(data.employerType)) {
    return { error: 'Pilih jenis pemberi kerja yang valid.' };
  }
  if (fields.some(([key, limit]) => typeof data[key] !== 'string' || data[key].length > limit || data[key].includes('\0')) ||
      (nameRequired && !data.name.trim())) {
    return { error: nameRequired ? 'Isi nama perusahaan dan periksa kembali data lainnya.' : 'Periksa kembali data perusahaan.' };
  }
  const website = data.website.trim();
  if (website && !['https:', 'http:'].includes(URL.parse(website)?.protocol)) {
    return { error: 'Alamat situs perusahaan harus menggunakan HTTP atau HTTPS.' };
  }
  const { address, email, openingTemplate } = data;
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
    address: address?.trim() ?? null, email: email?.trim() ?? null, openingTemplate: openingTemplate?.trim() ?? null };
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
