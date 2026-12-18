import { validGender, validId } from '../recruitment/rules.js';
import { normalizeIndonesianMobile } from '../../indonesian-mobile.js';
import { domicileCountryName } from '../../country-codes.js';
import { promotionHeadlineLimit, promotionSummaryLength, promotionWordCount, promotionWordLimit } from '../../promotion-word-limit.js';
import { positiveId } from '../access/policy.js';
import { readJobContent } from '../jobs/content.js';

const experiences = ['none', 'under-1', '1-3', '3-5', 'over-5'];
const availabilityOptions = ['now', 'week', 'month'];
const text = (value, limit) => typeof value === 'string' && value.length <= limit && !value.includes('\0');
const limitedList = (input, limit, predicate) => Array.isArray(input) && input.length <= limit &&
  input.every(predicate) && new Set(input).size === input.length;
const money = value => value === null || Number.isInteger(value) && value >= 0 && value <= 1000000000;
const regionParts = /^[A-Za-z0-9.-]{1,30}$/;
const contactInText = /(?:https?:\/\/|wa\.me|[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\+?\d[\s().-]*){8,})/iu;
export const containsContact = value => contactInText.test(value.normalize('NFKC'));

export function regionKey(key, districtAllowed = true) {
  if (!text(key, 115)) return null;
  const [kind, country, province, city, district, ...extra] = key.split(':');
  if (extra.length || !/^[A-Z]{2}$/.test(country ?? '') || !regionParts.test(province ?? '') || !regionParts.test(city ?? '')) return null;
  if (kind === 'city' && district === undefined) return [country, province, city, null];
  if (districtAllowed && kind === 'district' && regionParts.test(district ?? '')) return [country, province, city, district];
  return null;
}

export function placementRegion(key) {
  if (!text(key, 115)) return null;
  const [kind, country, province, ...extra] = key.split(':');
  if (kind === 'city') {
    const city = regionKey(key, false)?.[2];
    return city ? { kind, country, province, city } : null;
  }
  if (kind === 'province' && !extra.length && /^[A-Z]{2}$/.test(country ?? '') && regionParts.test(province ?? '')) {
    return { kind, country, province };
  }
  const groupId = kind === 'group' && province === undefined ? positiveId(country) : null;
  if (groupId && String(groupId) === country) return { kind, groupId };
  return null;
}

function parseDomicile(value) {
  if (value === '') return {};
  if (typeof value === 'string') {
    if (value === 'country:ID' || /^province:ID:[A-Za-z0-9.-]{1,30}$/.test(value) || regionKey(value)) return { key: value };
    return null;
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const { countryCode, provinceName = '', cityName = '' } = value;
  const countryName = domicileCountryName(countryCode);
  const validName = name => text(name, 100) && !containsContact(name) &&
    (!name.trim() || /^(?=.*\p{L})[\p{L}\p{M}\p{N}\p{Zs}.'’(),&/-]+$/u.test(name.trim()));
  if (countryCode === 'ID' || !countryName || !validName(provinceName) || !validName(cityName)) return null;
  return { countryCode, countryName, provinceName: provinceName.trim(), cityName: cityName.trim() };
}

export function normalizeWhatsApp(value) {
  if (!text(value, 35) || !/^[+\d\s().-]+$/.test(value)) return null;
  const number = value.replace(/[\s().-]/g, '').replace(/^0/, '+62').replace(/^(?!\+)/, '+');
  return /^\+[1-9]\d{7,14}$/.test(number) ? number : null;
}

export function normalizePromotionWhatsApp(value) {
  const number = normalizeWhatsApp(value);
  return number?.startsWith('+62') ? normalizeIndonesianMobile(value) : number;
}

export function adInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const { displayName = '', headline = '', summary: plainSummary = '', summaryBlocks, category = '', subcategoryId = null,
    domicile = '', preferredCities = [], relocate = false, liveIn = false, employmentTypes = [],
    experience = '', education = null, salaryMin = null, salaryMax = null, negotiable = false, skillIds = [],
    availability = '', age = null, gender = null, whatsapp = '', whatsappVisible = false,
    chatAllowed = true, contactEmail, shareCv = false, publish } = input;
  const phone = whatsapp ? normalizePromotionWhatsApp(whatsapp) : null;
  const region = parseDomicile(domicile);
  const email = typeof contactEmail === 'string' ? contactEmail.trim() : contactEmail;
  const content = readJobContent(summaryBlocks, plainSummary, promotionSummaryLength, false, { allowLinks: false });
  if (!text(headline, promotionHeadlineLimit)) {
    return { error: 'Judul iklan Cari Kerja maksimal 80 karakter.' };
  }
  if (!text(displayName, 100) || !content ||
      [displayName, headline, content.text].some(containsContact) ||
      !text(category, 150) || (subcategoryId !== null && (!category || !validId(subcategoryId))) ||
      !region || !limitedList(preferredCities, 12, placementRegion) ||
      !limitedList(employmentTypes, 12, name => text(name, 80) && name.trim()) ||
      (experience !== '' && !experiences.includes(experience)) ||
      (education !== null && (!Number.isInteger(education) || education < 1 || education > 6)) ||
      !money(salaryMin) || !money(salaryMax) || (salaryMin !== null && salaryMax !== null && salaryMin > salaryMax) ||
      !limitedList(skillIds, 20, validId) || (availability !== '' && !availabilityOptions.includes(availability)) ||
      (age !== null && (!Number.isInteger(age) || age < 15 || age > 100)) || (gender !== null && !validGender(gender)) ||
      (whatsapp !== '' && !phone) || (whatsappVisible && !phone) ||
      (email != null && (!text(email, 254) || (email && !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(email)))) ||
      [relocate, liveIn, negotiable, whatsappVisible, chatAllowed, shareCv, publish]
        .some(value => typeof value !== 'boolean')) return null;
  if (promotionWordCount(content.text) > promotionWordLimit) {
    return { error: 'Ringkasan diri dan pengalaman maksimal 500 kata.' };
  }
  const details = { domicile: region, preferredCities, relocate, liveIn, employmentTypes, experience, education,
    salaryMin, salaryMax, negotiable, skillIds, availability, age, gender };
  return { displayName: displayName.trim(), headline: headline.trim(), summary: content.text, summaryBlocks: content.blocks,
    category: category || null,
    subcategoryId, details, phone, whatsappVisible, chatAllowed, email: email === undefined ? undefined : email || null, shareCv, publish };
}
