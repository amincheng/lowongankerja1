import { randomUUID } from 'node:crypto';
import { jobTitleLimit } from '../../job-title.js';
import { isDistrictCode, regionCodes, tagCoversRegion } from '../locations/tags.js';
import { recruitmentOptions } from '../recruitment/rules.js';
import { readJobContent, serializeJobContent } from '../jobs/content.js';
import { normalizeArrangement } from '../jobs/arrangement.js';
import { readSchedule } from '../jobs/schedule.js';
import { hasEmploymentType, validEmploymentTypeName } from '../jobs/employment-types.js';
import { findUsage, readAvailableCredit, readChoice, recordUsage, validRequestKey, withCompanyCredits } from '../job-packages/credits.js';

const validId = id => Number.isInteger(id) && id > 0 && id <= 2147483647;
export const validText = (text, limit) => typeof text === 'string' && text.length <= limit && !text.includes('\0');
export const validJobTitle = title => validText(title, jobTitleLimit) && Boolean(title.trim());
export const jobTitleError = 'Isi judul lowongan dengan maksimal 80 karakter.';

export function prepareLocations(locations, { allowSubmittedTags = true } = {}) {
  if (!Array.isArray(locations) || !locations.length) return null;
  const keys = new Set();
  const prepared = [];
  for (const item of locations) {
    const { countryCode, provinceCode, cityCode, districtCode = null, address = '', tagIds: submittedTags = [] } = item ?? {};
    const tagIds = allowSubmittedTags ? submittedTags : [];
    if (!regionCodes(countryCode, provinceCode, cityCode) ||
        (districtCode !== null && districtCode !== '' && !isDistrictCode(districtCode)) ||
        !validText(address, 300) || !Array.isArray(tagIds) || tagIds.some(id => !validId(id)) ||
        new Set(tagIds).size !== tagIds.length) return null;
    const key = [countryCode, provinceCode, cityCode, districtCode || ''].join(':');
    if (keys.has(key)) return null;
    keys.add(key);
    prepared.push({
      country_code: countryCode, province_code: provinceCode, city_code: cityCode,
      district_code: districtCode || null, address: address.trim(), tag_ids: tagIds
    });
  }
  return prepared;
}

const insertPosting = `WITH allowed_company AS (
  SELECT companies.id, companies.name
  FROM companies JOIN company_memberships ON company_memberships.company_id = companies.id
  WHERE companies.id = $2 AND company_memberships.user_id = $9 AND btrim(companies.name) <> ''
    AND company_memberships.status = 'active'
    AND (company_memberships.role = 'owner' OR 'publish_jobs' = ANY(company_memberships.permissions))
  FOR SHARE OF company_memberships, companies
), settings AS (
  SELECT * FROM jsonb_to_record($11::jsonb) AS choice(
    "systemApply" boolean, "chatEnabled" boolean, whatsapp text, "applicationEmail" text,
    gender text, "minAge" smallint, "maxAge" smallint, education smallint, experience smallint
  )
), requested AS (
  SELECT places.country_code, places.province_code, places.city_code, places.district_code, places.address,
    CASE WHEN $18::boolean THEN ARRAY(
      SELECT DISTINCT tag.id FROM allowed_company
      JOIN company_locations AS location ON location.company_id = allowed_company.id AND location.active
      JOIN location_tags AS tag ON tag.id = location.master_tag_id AND tag.active
      WHERE (location.country_code, location.province_code, location.city_code) =
        (places.country_code, places.province_code, places.city_code)
        AND location.district_code IS NOT DISTINCT FROM places.district_code
        AND ${tagCoversRegion('tag.id', 'places.country_code', 'places.province_code', 'places.city_code', 'places.district_code')}
    ) ELSE places.tag_ids END AS tag_ids
  FROM jsonb_to_recordset($4::jsonb) AS places(
    country_code text, province_code text, city_code text, district_code text, address text, tag_ids integer[]
  )
), valid_places AS (
  SELECT requested.*, concat_ws(', ', districts.name, cities.name, provinces.name) AS display
  FROM requested JOIN cities ON (cities.country_code, cities.province_code, cities.code) =
    (requested.country_code, requested.province_code, requested.city_code)
  JOIN provinces ON (provinces.country_code, provinces.code) = (requested.country_code, requested.province_code)
  LEFT JOIN districts ON (districts.country_code, districts.province_code, districts.city_code, districts.code) =
    (requested.country_code, requested.province_code, requested.city_code, requested.district_code)
  WHERE requested.district_code IS NULL OR districts.code IS NOT NULL
), gathered_tags AS (
  SELECT valid_places.country_code, valid_places.province_code, valid_places.city_code, valid_places.district_code,
    location_tags.id, location_tags.name, location_tags.type_code
  FROM valid_places CROSS JOIN LATERAL unnest(valid_places.tag_ids) AS chosen(id)
  JOIN location_tags ON location_tags.id = chosen.id AND location_tags.active
    AND ($19::boolean OR ${tagCoversRegion('location_tags.id', 'valid_places.country_code', 'valid_places.province_code',
      'valid_places.city_code', 'valid_places.district_code')})
  FOR SHARE OF location_tags
), checks AS (
  SELECT
    (SELECT count(*) FROM valid_places) = (SELECT count(*) FROM requested) AS valid_places,
    (SELECT count(*) FROM gathered_tags) = (SELECT sum(cardinality(tag_ids)) FROM requested) AS valid_tags,
    (SELECT count(*) FROM skills WHERE id = ANY($12::integer[])) = cardinality($12) AS valid_skills,
    (SELECT string_agg(DISTINCT display, ' · ' ORDER BY display) FROM valid_places) AS location
), published AS (
  INSERT INTO jobs (slug, title, company, location, category, subcategory_id, employment_type,
    arrangement, salary, description, logo, color, employer_id, company_id,
    system_apply, chat_enabled, whatsapp, application_email, required_gender, min_age, max_age, min_education, min_experience_months,
    listing_expires_at, premium_until, content_blocks, listing_starts_at)
  SELECT $1, $3, allowed_company.name, checks.location, category, subcategories.id, $5,
    $6, $7, $8, 'briefcase', 'green', $9, allowed_company.id,
    "systemApply", "chatEnabled", whatsapp, "applicationEmail", gender, "minAge", "maxAge", education, experience,
    COALESCE($17::timestamptz, COALESCE($16::timestamptz, now()) + make_interval(days => $13)),
    COALESCE($16::timestamptz, now()) + make_interval(days => $14), $15::jsonb, COALESCE($16::timestamptz, now())
  FROM subcategories CROSS JOIN allowed_company CROSS JOIN checks CROSS JOIN settings
  WHERE subcategories.id = $10 AND checks.valid_places AND checks.valid_tags AND checks.valid_skills
  RETURNING id, slug, title, company_id, listing_starts_at, listing_expires_at, premium_until
), skills_saved AS (
  INSERT INTO job_required_skills (job_id, skill_id)
  SELECT published.id, skill_id FROM published CROSS JOIN unnest($12::integer[]) AS selected(skill_id)
), places_saved AS (
  INSERT INTO job_work_locations (job_id, country_code, province_code, city_code, district_code, address)
  SELECT published.id, country_code, province_code, city_code, district_code, address
  FROM published CROSS JOIN valid_places
  RETURNING id, job_id, country_code, province_code, city_code, district_code
), tags_saved AS (
  INSERT INTO job_work_location_tags (work_location_id, tag_id, label, type_code, address)
  SELECT places_saved.id, gathered_tags.id, gathered_tags.name, gathered_tags.type_code,
    COALESCE((SELECT company_locations.address FROM company_locations
      WHERE company_locations.company_id = published.company_id AND company_locations.active
        AND company_locations.master_tag_id = gathered_tags.id
        AND (company_locations.country_code, company_locations.province_code, company_locations.city_code) =
          (places_saved.country_code, places_saved.province_code, places_saved.city_code)
        AND company_locations.district_code IS NOT DISTINCT FROM places_saved.district_code
      ORDER BY company_locations.id LIMIT 1), '')
  FROM places_saved JOIN gathered_tags
    ON (places_saved.country_code, places_saved.province_code, places_saved.city_code) =
       (gathered_tags.country_code, gathered_tags.province_code, gathered_tags.city_code)
    AND places_saved.district_code IS NOT DISTINCT FROM gathered_tags.district_code
  JOIN published ON published.id = places_saved.job_id
)
SELECT EXISTS (SELECT 1 FROM allowed_company) AS allowed, valid_places AS "validLocations", valid_tags AS "validTags",
  valid_skills AS "validSkills",
  (SELECT json_build_object('id', id, 'slug', slug, 'title', title,
    'listingStartsAt', listing_starts_at, 'scheduled', listing_starts_at > now(), 'listingExpiresAt', listing_expires_at,
    'premiumUntil', premium_until) FROM published) AS job
FROM checks`;

export async function insertJob(client, { companyId, title, prepared, employmentType, arrangement,
  salary, description, requirements, opening, companyProfile, userId, subcategoryId, settings, schedule,
  listingDays = null, premiumDays = null, inheritCompanyTags = false, allowAnyTagRegion = false }) {
  if (!await hasEmploymentType(employmentType, client)) return { allowed: true, invalidEmploymentType: true };
  const blocks = serializeJobContent(description, requirements, opening, companyProfile);
  const { rows: [posting] } = await client.query(insertPosting, [
    randomUUID(), companyId, title.trim(), JSON.stringify(prepared), employmentType, arrangement,
    salary.trim(), description.text, userId, subcategoryId, JSON.stringify(settings), settings.skillIds,
    listingDays, premiumDays, blocks, schedule.start, schedule.end, inheritCompanyTags, allowAnyTagRegion
  ]);
  return posting;
}

export function postingError(posting, { allowAnyTagRegion = false } = {}) {
  if (posting.invalidEmploymentType) return 'Pilih tipe kerja dari master data.';
  if (!posting.validLocations) return 'Provinsi, kabupaten/kota, atau kecamatan tidak cocok.';
  if (!posting.validTags) return allowAnyTagRegion ? 'Gunakan tag master yang aktif.' : 'Gunakan tag master yang aktif dan sesuai dengan wilayah iklan.';
  if (!posting.validSkills) return 'Pilih skill dari katalog yang tersedia.';
  if (!posting.job) return 'Subkategori tidak ditemukan.';
  return null;
}

export async function publishJob(req, res) {
  const { title, companyId, locations, employmentType, salary, subcategoryId,
    descriptionBlocks, requirementsBlocks, openingBlocks,
    packageChoice = 'default', requestKey = null } = req.body ?? {};
  const arrangement = normalizeArrangement(req.body?.arrangement);
  if (!validJobTitle(title)) return res.status(400).json({ error: jobTitleError });
  const choice = readChoice(packageChoice);
  const description = readJobContent(descriptionBlocks, req.body?.description, 3000, false);
  const requirements = readJobContent(requirementsBlocks, undefined, 2000);
  const opening = readJobContent(openingBlocks, undefined, 1000, false);
  if (!requirements) {
    return res.status(400).json({ error: 'Isi persyaratan lowongan dengan maksimal 2.000 karakter.' });
  }
  if (!description) {
    return res.status(400).json({ error: 'Deskripsi pekerjaan maksimal 3.000 karakter.' });
  }
  if (!opening) {
    return res.status(400).json({ error: 'Periksa isi paragraf pembuka. Panjang maksimal 1.000 karakter.' });
  }
  if (!validText(salary, 80) || !salary.trim() || !validEmploymentTypeName(employmentType) ||
      !['Di kantor', 'Hybrid', 'Remote'].includes(arrangement) ||
      !validId(companyId) || !validId(subcategoryId) || !choice || !validRequestKey(requestKey)) {
    return res.status(400).json({ error: 'Periksa kembali semua kolom lowongan.' });
  }

  const prepared = prepareLocations(locations, { allowSubmittedTags: false });
  if (!prepared) return res.status(400).json({ error: 'Isi provinsi dan kabupaten/kota untuk setiap lokasi yang berbeda.' });
  const settings = recruitmentOptions(req.body.recruitment);
  if (!settings) return res.status(400).json({ error: 'Periksa pilihan melamar, kontak, dan persyaratan lowongan.' });
  const schedule = readSchedule(req.body);
  if (!schedule) return res.status(400).json({ error: 'Periksa waktu mulai dan waktu akhir tayang WIB.' });

  const userId = res.locals.employerId;
  const result = await withCompanyCredits(companyId, userId, async client => {
    const prior = await findUsage(client, companyId, requestKey);
    if (prior) return prior.operation === 'publish' ? { prior } : { unavailable: true };
    const credit = await readAvailableCredit(client, companyId, choice);
    if (!credit) return { unavailable: true };
    if (schedule.end && credit.listingDays !== null) {
      const { rows: [{ valid }] } = await client.query(
        `SELECT $2::timestamptz <= COALESCE($1::timestamptz, now()) + make_interval(days => $3)
          AND ($4::integer IS NULL OR $2::timestamptz >= COALESCE($1::timestamptz, now()) + make_interval(days => $4)) AS valid`,
        [schedule.start, schedule.end, credit.listingDays, credit.premiumDays]
      );
      if (!valid) return { invalidSchedule: true };
    }
    const posting = await insertJob(client, { companyId, title, prepared, employmentType, arrangement,
      salary, description, requirements, opening, userId, subcategoryId, settings, schedule,
      listingDays: credit.listingDays, premiumDays: credit.premiumDays, inheritCompanyTags: true });
    if (posting.job) await recordUsage(client, companyId, posting.job.id, userId, credit, 'publish', requestKey);
    return { posting };
  });
  if (!result.allowed || result.posting?.allowed === false) {
    return res.status(403).json({ error: 'Izin menerbitkan lowongan untuk perusahaan ini belum aktif.' });
  }
  if (result.unavailable) return res.status(409).json({ error: 'Kuota paket tidak tersedia. Periksa paket perusahaan.' });
  if (result.invalidSchedule) return res.status(400).json({ error: 'Akhir tayang harus sesuai durasi listing dan Premium pada paket yang dipilih.' });
  if (result.prior) return res.json({ job: result.prior });
  const posting = result.posting;
  const error = postingError(posting);
  if (error) return res.status(400).json({ error });
  res.status(201).json({ job: posting.job });
}
