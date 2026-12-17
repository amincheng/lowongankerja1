import React, { useId, useState } from 'react';
import LocationSearch from '../jobs/LocationSearch.jsx';
import { useLocationList } from '../../shared/LocationRegion.jsx';
import SuggestionInput from '../../shared/SuggestionInput.jsx';

export const publicApi = '/api/promotions';
export const ownApi = '/api/auth/promotion';
export const directoryPath = '/cari-kerja';
export { promotionEditorPath, promotionManagePath } from '../../../server/site-pages.js';

export { educationOptions } from '../../shared/candidateEducation.js';
export const experienceOptions = [
  ['none', 'Lulusan baru / belum ada pengalaman'], ['under-1', 'Kurang dari 1 tahun'], ['1-3', '1–3 tahun'],
  ['3-5', '3–5 tahun'], ['over-5', 'Lebih dari 5 tahun']
];
export const availabilityOptions = [['now', 'Segera'], ['week', 'Satu minggu lagi'], ['month', 'Satu bulan lagi']];
export const genderOptions = [['male', 'Pria'], ['female', 'Wanita']];
export const optionLabel = (options, value) => options.find(([key]) => key === value)?.[1];
export const jsonOptions = (method, body) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
export { wibDate } from '../../shared/wibDate.js';
export const rupiah = value => new Intl.NumberFormat('id-ID', {
  style: 'currency', currency: 'IDR', maximumFractionDigits: 0
}).format(value);
export const promotionPaymentDuration = ad => ad.paymentYears == null
  ? ad.paymentDays + ' hari' : ad.paymentYears + ' tahun';
export const promotionStatuses = { active: 'Tayang', hired: 'Sudah dapat kerja', expired: 'Kedaluwarsa',
  hidden: 'Disembunyikan pengelola', draft: 'Draf', awaiting_payment: 'Menunggu konfirmasi pembayaran',
  pending_review: 'Menunggu persetujuan', changes_requested: 'Perlu perbaikan', rejected: 'Ditolak' };

export function usePromotionCatalog() {
  const categories = useLocationList('/api/categories?scope=cari-kerja', null);
  const employmentTypes = useLocationList('/api/employment-types', 'items');
  const skills = useLocationList('/api/jobs/skills', 'skills');
  return { categories: categories?.items ?? [], employmentTypes: employmentTypes?.items ?? [], skills: skills?.items ?? [],
    error: categories?.error || employmentTypes?.error || skills?.error };
}

export function OptionField({ label, options, value, onChange, empty = 'Pilih ' + label.toLowerCase() }) {
  return <label>{label}
    <select value={value ?? ''} onChange={event => onChange(event.target.value)}>
      <option value="">{empty}</option>
      {options.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
    </select>
  </label>;
}

export function TaxonomyFields({ categories, category, subcategory, onCategory, onSubcategory }) {
  const children = categories.find(item => item.name === category)?.subcategories ?? [];
  return <div className="form-columns">
    <SuggestionInput label="Kategori" options={categories.map(({ name }) => ({ value: name, name }))}
      value={category} onChange={value => { if (value !== category) onCategory(value); }} />
    <SuggestionInput key={category} label="Subkategori" disabled={!category} placeholder={category ? undefined : 'Pilih kategori dahulu'}
      options={children.map(({ id, name }) => ({ value: String(id), name }))} value={subcategory} onChange={onSubcategory} />
  </div>;
}

export function RegionField({ label, scope, selected, onChange, hint, multiple = false }) {
  const hintId = useId();
  const [term, setTerm] = useState('');
  return <div className="promotion-region">
    <p>{label}</p>
    <LocationSearch label={label} scope={scope} describedBy={hint ? hintId : undefined} value={!multiple && selected?.name || term}
      selectedKey={!multiple && selected?.key || ''}
      onChange={value => { setTerm(value); if (!multiple) onChange(null); }}
      onSelect={(key, name) => { setTerm(''); onChange({ key, name }); }} />
    {hint && <small id={hintId}>{hint}</small>}
  </div>;
}

export function Toggle({ children, checked, onChange }) {
  return <label className="promotion-toggle"><input type="checkbox" checked={checked}
    onChange={event => onChange(event.target.checked)} />{children}</label>;
}
