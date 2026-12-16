import { Router } from 'express';
import { pool } from '../../database/pool.js';
import { positiveId } from '../access/policy.js';
import { publicListing } from '../job-packages/credits.js';
import { sendPage } from '../../render-page.js';
import { jobCode } from './public-url.js';
import { normalizeArrangement } from './arrangement.js';
import { jobSearchSynonyms, readSynonymGroups } from './search-synonyms.js';
import { companyLogoUrl } from '../storage/company-logo.js';

export const jobs = Router();

const publicJobQuery = (includeContent = false) => `SELECT ${includeContent ? `jobs.content_blocks AS "contentBlocks",
       (SELECT slug FROM categories WHERE name = jobs.category) AS "categorySlug",
       (CASE WHEN subcategories.id IS NULL THEN '[]'::jsonb
         ELSE jsonb_build_array(jsonb_build_object('id', subcategories.id, 'name', subcategories.name, 'slug', subcategories.slug)) END)
       || COALESCE((
         SELECT jsonb_agg(jsonb_build_object('id', extra_category.id, 'name', extra_category.name, 'slug', extra_category.slug)
           ORDER BY extra.position)
         FROM job_additional_subcategories AS extra
         JOIN subcategories AS extra_category ON extra_category.id = extra.subcategory_id
         WHERE extra.job_id = jobs.id
       ), '[]'::jsonb) AS "subcategoryTaxonomy",` : ''}
       jobs.id, jobs.slug, title, companies.id AS "companyId", COALESCE(NULLIF(companies.name, ''), jobs.company) AS company,
       jobs.location, jobs.category, subcategories.name AS subcategory, ${companyLogoUrl} AS "logoUrl",
       employment_type, arrangement, salary, jobs.description, logo, color, posted_at, jobs.employer_id IS NULL AS demo,
       COALESCE(jobs.premium_until > now(), false) AS premium,
       json_build_object('system', system_apply, 'chat', chat_enabled, 'whatsapp', whatsapp <> '',
         'email', application_email <> '') AS "applicationOptions",
       json_build_object('gender', required_gender, 'minAge', min_age, 'maxAge', max_age, 'education', min_education,
         'experience', min_experience_months,
         'skills', COALESCE((SELECT json_agg(skills.name ORDER BY skills.name)
           FROM job_required_skills JOIN skills ON skills.id = job_required_skills.skill_id
           WHERE job_required_skills.job_id = jobs.id), '[]')) AS requirements,
       CASE WHEN companies.id IS NOT NULL THEN json_build_object('name', companies.name, 'industry', companies.industry, 'employerType', companies.employer_type,
         'location', companies.location, 'website', companies.website,
         'description', COALESCE(NULLIF(staff_job_postings.company_profile, ''), companies.description)) END AS company_profile,
       staff_job_postings.opening, staff_job_postings.requirements_text AS "requirementsText",
       COALESCE(staff_job_postings.application_instructions <> '', false) AS "hasApplicationInstructions",
       COALESCE((SELECT json_agg(json_build_object('id', company_location_id, 'label', job_locations.label,
         'address', job_locations.address, 'city', cities.name, 'province', provinces.name, 'type', location_tag_types.name)
         ORDER BY job_locations.label, company_location_id)
         FROM job_locations JOIN cities ON (cities.country_code, cities.province_code, cities.code) =
           (job_locations.country_code, job_locations.province_code, job_locations.city_code)
         JOIN provinces ON (provinces.country_code, provinces.code) = (job_locations.country_code, job_locations.province_code)
         LEFT JOIN location_tag_types ON location_tag_types.code = job_locations.type_code
         WHERE job_locations.job_id = jobs.id), '[]') AS locations,
       COALESCE((SELECT json_agg(json_build_object(
         'id', work.id, 'city', cities.name, 'province', provinces.name, 'district', districts.name, 'address', work.address,
         'tags', COALESCE((SELECT json_agg(json_build_object('id', tags.tag_id, 'label', tags.label,
           'type', location_tag_types.name, 'address', tags.address) ORDER BY tags.label, tags.tag_id)
           FROM job_work_location_tags AS tags JOIN location_tag_types ON location_tag_types.code = tags.type_code
           WHERE tags.work_location_id = work.id), '[]')
         ) ORDER BY provinces.name, cities.name, districts.name, work.id)
         FROM job_work_locations AS work JOIN cities ON (cities.country_code, cities.province_code, cities.code) =
           (work.country_code, work.province_code, work.city_code)
         JOIN provinces ON (provinces.country_code, provinces.code) = (work.country_code, work.province_code)
         LEFT JOIN districts ON (districts.country_code, districts.province_code, districts.city_code, districts.code) =
           (work.country_code, work.province_code, work.city_code, work.district_code)
         WHERE work.job_id = jobs.id), '[]') AS "workLocations"
     FROM jobs LEFT JOIN subcategories ON subcategories.id = jobs.subcategory_id
     LEFT JOIN companies ON companies.id = jobs.company_id
     LEFT JOIN staff_job_postings ON staff_job_postings.job_id = jobs.id`;

function readLocationKey(key) {
  if (key === '' || key === 'remote') return [key, null, null, null, null, null];
  if (typeof key !== 'string' || key.length > 110) return null;
  const [kind, country, province, city, district, ...extra] = key.split(':');
  if (['tag', 'group'].includes(kind) && province === undefined && positiveId(country)) {
    return [kind, null, null, null, null, positiveId(country)];
  }
  if (extra.length || !/^[A-Z]{2}$/.test(country ?? '') || !/^[A-Z0-9-]{1,30}$/.test(province ?? '')) return null;
  if (kind === 'province' && city === undefined) return [kind, country, province, null, null, null];
  if (!/^[A-Z0-9.-]{1,30}$/.test(city ?? '')) return null;
  if (kind === 'city' && district === undefined) return [kind, country, province, city, null, null];
  if (kind === 'district' && /^[A-Z0-9.-]{1,30}$/.test(district ?? '')) {
    return [kind, country, province, city, district, null];
  }
  return null;
}

function numberFilter(raw, min, max) {
  if (raw === '') return null;
  if (typeof raw !== 'string' || !/^\d{1,3}$/.test(raw)) return NaN;
  const value = Number(raw);
  return value >= min && value <= max ? value : NaN;
}

function slugText(value, limit) {
  return value.normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+/, '').slice(0, limit).replace(/-+$/, '');
}

function companyListingPath(name, id, jobId) {
  const reference = id ? (slugText(name, 80) || 'perusahaan') + '-' + id : 'iklan--' + jobId;
  return '/lowongan/perusahaan/' + reference;
}

function publicJob(row) {
  const code = jobCode(row.id);
  const cities = [...new Set([...row.workLocations, ...row.locations].map(place => place.city).filter(Boolean))];
  const location = cities.length > 2
    ? cities.slice(0, 2).join(', ') + ' dan ' + (cities.length - 2) + ' lokasi lainnya'
    : cities.join(', ') || row.location;
  const prefix = [slugText(row.title, 96), slugText(row.company, 48), slugText(location, 48)].filter(Boolean).join('-');
  const employer = [row.company, location].filter(Boolean).join(', ');
  const title = [row.title, employer].filter(Boolean).join(' – ');
  return {
    ...row, code,
    ...(row.subcategoryTaxonomy && { subcategories: row.subcategoryTaxonomy.map(item => item.name) }),
    companyUrl: companyListingPath(row.company, row.companyId, row.id),
    url: '/lowongan/' + (prefix ? prefix + '-' : '') + code.toLowerCase(),
    pageTitle: title + ' (' + code + ') | Lowongan1'
  };
}

async function findPublicJob(reference) {
  if (reference.length > 208) return null;
  const code = reference.match(/(?:^|-)lk-([0-9]{1,10})$/i);
  const id = code && positiveId(code[1]);
  if (!id) return null;
  const { rows: [row] } = await pool.query(
    `${publicJobQuery(true)} WHERE jobs.id = $1 AND ${publicListing}`, [id]
  );
  return row ? publicJob(row) : null;
}

export async function renderJobDetail(req, res) {
  const job = await findPublicJob(req.params.reference);
  if (!job) return sendPage(res.status(404), 'Lowongan tidak ditemukan | Lowongan1');
  if (req.path !== job.url) {
    const { search } = new URL(req.originalUrl, 'http://localhost');
    return res.redirect(301, job.url + search);
  }
  return sendPage(res, job.pageTitle);
}

async function readLegacyCompanyListing(id) {
  const { rows: [company] } = await pool.query(
    `SELECT NULL::integer AS id, jobs.company AS name, jobs.id AS "jobId", jobs.employer_id AS "employerId"
     FROM jobs WHERE jobs.id = $1 AND jobs.company_id IS NULL AND ${publicListing}`, [id]
  );
  return company ?? null;
}

async function readCompanyListing(reference) {
  if (reference.length > 100) return null;
  const legacy = reference.match(/^iklan--([0-9]+)$/i);
  const companyRef = reference.match(/^(?:[a-z0-9]+(?:-[a-z0-9]+)*-)?([0-9]+)$/i);
  const id = positiveId((legacy ?? companyRef)?.[1]);
  if (!id) return null;
  if (legacy) return readLegacyCompanyListing(id);

  const { rows: [company] } = await pool.query(
    `SELECT companies.id, COALESCE(NULLIF(companies.name, ''), listing.company) AS name
     FROM companies JOIN LATERAL (
       SELECT jobs.company FROM jobs WHERE jobs.company_id = companies.id AND ${publicListing}
       ORDER BY jobs.posted_at DESC, jobs.id DESC LIMIT 1
     ) AS listing ON true WHERE companies.id = $1`, [id]
  );
  // The former fallback can also be a real company slug when the company is named Iklan.
  if (/^iklan-[0-9]+$/i.test(reference) && (!company || slugText(company.name, 80) !== 'iklan')) {
    return (await readLegacyCompanyListing(id)) ?? company ?? null;
  }
  return company ?? null;
}

const companyListingTitle = company => 'Lowongan di ' + company.name + ' | Lowongan1';

export async function renderCompanyListing(req, res) {
  const company = await readCompanyListing(req.params.reference);
  res.set('Cache-Control', 'no-cache');
  if (!company) return sendPage(res.status(404), 'Lowongan pemberi kerja tidak ditemukan | Lowongan1');
  const path = companyListingPath(company.name, company.id, company.jobId);
  if (req.path !== path) {
    const { search } = new URL(req.originalUrl, 'http://localhost');
    return res.redirect(301, path + search);
  }
  return sendPage(res, companyListingTitle(company));
}

jobs.get('/company/:reference', async (req, res) => {
  const { page = '1' } = req.query;
  const pageNumber = positiveId(page);
  if (!pageNumber || pageNumber > 10000) return res.status(400).json({ error: 'Halaman lowongan tidak valid.' });
  const company = await readCompanyListing(req.params.reference);
  if (!company) return res.status(404).json({ error: 'Lowongan pemberi kerja tidak ditemukan atau sudah ditutup.' });

  const limit = 25;
  const { rows } = await pool.query(
    `${publicJobQuery()} WHERE ${publicListing} AND (
       jobs.company_id = $1 OR ($1::integer IS NULL AND jobs.company_id IS NULL AND (
         jobs.id = $2 OR (jobs.employer_id = $3 AND jobs.company = $4)
       ))
     ) ORDER BY jobs.posted_at DESC, jobs.id DESC LIMIT $5 OFFSET $6`,
    [company.id, company.jobId ?? null, company.employerId ?? null, company.name, limit + 1, (pageNumber - 1) * limit]
  );
  res.set('Cache-Control', 'no-cache').json({ name: company.name, title: companyListingTitle(company),
    jobs: rows.slice(0, limit).map(publicJob), next: rows.length > limit });
});

jobs.get('/skills', async (_req, res) => {
  const { rows } = await pool.query('SELECT id, name, skill_group AS "group" FROM skills ORDER BY name, id');
  res.json({ skills: rows });
});

jobs.get('/skills/synonyms', async (_req, res) => {
  const groups = await readSynonymGroups(true);
  res.json({ groups: groups.map(({ terms }) => ({ terms })) });
});

jobs.get('/detail/:reference', async (req, res) => {
  const job = await findPublicJob(req.params.reference);
  if (!job) return res.status(404).json({ error: 'Lowongan tidak ditemukan atau sudah ditutup.' });
  return res.json({ job });
});

jobs.get('/', async (req, res) => {
  const { q = '', category = '', subcategory = '', location = '', locationKey = '', type = '', sort = '',
    gender = '', education = '', experience = '', age = '', skills = '', featured = '' } = req.query;
  const arrangement = normalizeArrangement(req.query.arrangement ?? '');
  const place = readLocationKey(locationKey);
  const subcategoryId = subcategory === '' ? null : positiveId(subcategory);
  const educationLevel = numberFilter(education, 1, 6);
  const experienceMonths = numberFilter(experience, 0, 960);
  const candidateAge = numberFilter(age, 15, 100);
  const skillIds = skills === '' ? [] : typeof skills === 'string' && skills.length <= 330 ? skills.split(',').map(positiveId) : null;
  if (!place || (subcategory !== '' && !subcategoryId) || !['', '1'].includes(featured) ||
      !['', 'male', 'female'].includes(gender) || !['', 'Di kantor', 'Hybrid', 'Remote'].includes(arrangement) ||
      [educationLevel, experienceMonths, candidateAge].some(Number.isNaN) ||
      !skillIds || skillIds.length > 30 || skillIds.includes(null) ||
      [q, category, location, type, sort].some(value => typeof value !== 'string' || value.length > 120 || value.includes('\0'))) {
    return res.status(400).json({ error: 'Filter pencarian tidak valid.' });
  }

  const query = q.trim();
  const synonyms = query ? jobSearchSynonyms(query, await readSynonymGroups(true)) : [];
  const { rows } = await pool.query(
    `WITH group_cities AS (
       SELECT members.country_code, members.province_code, members.city_code
       FROM region_groups AS groups JOIN region_group_cities AS members ON members.region_group_id = groups.id
       WHERE groups.active AND (($6 = 'group' AND groups.id = $11) OR ($6 = '' AND $3 <> '' AND lower(groups.name) = lower($3)))
     ), group_jobs AS (
       SELECT job_id FROM job_work_locations JOIN group_cities USING (country_code, province_code, city_code)
       UNION
       SELECT job_id FROM job_locations JOIN group_cities USING (country_code, province_code, city_code)
     )
     ${publicJobQuery()}
     LEFT JOIN group_jobs ON group_jobs.job_id = jobs.id
     WHERE ${publicListing}
       AND (strpos(lower(concat_ws(' ', title, COALESCE(NULLIF(companies.name, ''), jobs.company), jobs.category, subcategories.name)), lower($1)) > 0
         OR EXISTS (SELECT 1 FROM job_additional_subcategories AS extra
           JOIN subcategories AS extra_category ON extra_category.id = extra.subcategory_id
           WHERE extra.job_id = jobs.id AND strpos(lower(extra_category.name), lower($1)) > 0)
         OR EXISTS (
           SELECT FROM unnest($20::text[]) AS synonym(phrase)
           WHERE strpos(lower(concat_ws(' ', jobs.title, jobs.category, subcategories.name)), synonym.phrase) > 0
             OR EXISTS (SELECT FROM job_additional_subcategories AS extra
               JOIN subcategories AS extra_category ON extra_category.id = extra.subcategory_id
               WHERE extra.job_id = jobs.id AND strpos(lower(extra_category.name), synonym.phrase) > 0)
         ))
       AND ($2 = '' OR jobs.category = $2)
       AND ($12::integer IS NULL OR jobs.subcategory_id = $12 OR EXISTS (
         SELECT 1 FROM job_additional_subcategories AS extra WHERE extra.job_id = jobs.id AND extra.subcategory_id = $12))
       AND ($6 <> '' OR group_jobs.job_id IS NOT NULL OR strpos(lower(concat_ws(' ', jobs.location, arrangement)), lower($3)) > 0
         OR EXISTS (SELECT 1 FROM job_work_locations AS work JOIN job_work_location_tags AS tags ON tags.work_location_id = work.id
           WHERE work.job_id = jobs.id AND strpos(lower(tags.label), lower($3)) > 0))
       AND (
         $6 = '' OR ($6 = 'remote' AND arrangement = 'Remote')
         OR ($6 = 'tag' AND EXISTS (
           SELECT 1 FROM job_work_locations AS work JOIN job_work_location_tags AS tags ON tags.work_location_id = work.id
           WHERE work.job_id = jobs.id AND tags.tag_id = $11
         ))
         OR ($6 = 'group' AND group_jobs.job_id IS NOT NULL)
         OR ($6 IN ('province', 'city', 'district') AND EXISTS (
           SELECT 1 FROM job_work_locations AS work WHERE work.job_id = jobs.id
             AND (work.country_code, work.province_code) = ($7, $8)
             AND ($9::text IS NULL OR work.city_code = $9)
             AND ($10::text IS NULL OR work.district_code = $10)
           UNION ALL
           SELECT 1 FROM job_locations AS legacy WHERE legacy.job_id = jobs.id AND $10 IS NULL
             AND (legacy.country_code, legacy.province_code) = ($7, $8)
             AND ($9 IS NULL OR legacy.city_code = $9)
         ))
       )
       AND ($4 = '' OR employment_type = $4)
       AND ($13 = '' OR required_gender IS NULL OR required_gender = $13)
       AND ($14::integer IS NULL OR COALESCE(min_education, 0) <= $14)
       AND ($15::integer IS NULL OR COALESCE(min_experience_months, 0) <= $15)
       AND ($16::integer IS NULL OR ($16 >= COALESCE(min_age, 0) AND $16 <= COALESCE(max_age, 100)))
       AND ($17 = '' OR jobs.arrangement = $17)
       AND NOT EXISTS (
         SELECT FROM unnest($18::integer[]) AS choice(skill_id)
         WHERE NOT EXISTS (SELECT FROM job_required_skills AS required WHERE required.job_id = jobs.id AND required.skill_id = choice.skill_id)
       )
     ORDER BY premium DESC, CASE WHEN $19::boolean AND jobs.premium_until > now() THEN random() END,
       CASE WHEN NOT $19 AND $5 = 'oldest' THEN posted_at END ASC, posted_at DESC, jobs.id DESC
     LIMIT CASE WHEN $19 THEN 10 END`,
    [query, category, location.trim(), type, sort, ...place, subcategoryId, gender,
      educationLevel, experienceMonths, candidateAge, arrangement, skillIds, featured === '1', synonyms]
  );
  if (featured) res.set('Cache-Control', 'no-store');
  res.json(rows.map(publicJob));
});

jobs.post('/:slug/applications', (_req, res) => {
  res.status(401).json({ error: 'Masuk sebagai pencari kerja dan buka ulang halaman lowongan untuk melamar.' });
});
