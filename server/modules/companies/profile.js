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
  return { values: fields.map(([key]) => data[key].trim()), employerType: data.employerType };
}
