import { validEmail } from '../recruitment/rules.js';

export const validEmployerType = value => ['company', 'individual'].includes(value);

const companyFields = { name: 120, industry: 120, location: 100, website: 500 };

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
