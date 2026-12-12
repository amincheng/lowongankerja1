import { Router } from 'express';
import { pool } from '../../database/pool.js';
import { positiveId } from '../access/policy.js';
import { publicListing } from '../job-packages/credits.js';

export const jobs = Router();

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

jobs.get('/skills', async (_req, res) => {
  const { rows } = await pool.query('SELECT id, name, skill_group AS "group" FROM skills ORDER BY name, id');
  res.json({ skills: rows });
});

jobs.get('/', async (req, res) => {
  const { q = '', category = '', subcategory = '', location = '', locationKey = '', type = '', sort = '',
    gender = '', education = '', experience = '', age = '', arrangement = '', skills = '', featured = '' } = req.query;
  const place = readLocationKey(locationKey);
  const subcategoryId = subcategory === '' ? null : positiveId(subcategory);
  const educationLevel = numberFilter(education, 1, 6);
  const experienceMonths = numberFilter(experience, 0, 960);
  const candidateAge = numberFilter(age, 15, 100);
  const skillIds = skills === '' ? [] : typeof skills === 'string' && skills.length <= 330 ? skills.split(',').map(positiveId) : null;
  if (!place || (subcategory !== '' && !subcategoryId) || !['', '1'].includes(featured) ||
      !['', 'male', 'female'].includes(gender) || !['', 'Di kantor', 'Hibrida', 'Remote'].includes(arrangement) ||
      [educationLevel, experienceMonths, candidateAge].some(Number.isNaN) ||
      !skillIds || skillIds.length > 30 || skillIds.includes(null) ||
      [q, category, location, type, sort].some(value => typeof value !== 'string' || value.length > 120)) {
    return res.status(400).json({ error: 'Filter pencarian tidak valid.' });
  }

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
     SELECT jobs.id, jobs.slug, title, COALESCE(NULLIF(companies.name, ''), jobs.company) AS company,
       jobs.location, jobs.category, subcategories.name AS subcategory,
       employment_type, arrangement, salary, jobs.description, logo, color, posted_at, jobs.employer_id IS NULL AS demo,
       COALESCE(jobs.premium_until > now(), false) AS premium,
       json_build_object('system', system_apply, 'chat', chat_enabled, 'whatsapp', whatsapp <> '',
         'email', application_email <> '') AS "applicationOptions",
       json_build_object('gender', required_gender, 'minAge', min_age, 'maxAge', max_age, 'education', min_education,
         'experience', min_experience_months,
         'skills', COALESCE((SELECT json_agg(skills.name ORDER BY skills.name)
           FROM job_required_skills JOIN skills ON skills.id = job_required_skills.skill_id
           WHERE job_required_skills.job_id = jobs.id), '[]')) AS requirements,
       CASE WHEN companies.id IS NOT NULL THEN json_build_object('name', companies.name, 'industry', companies.industry,
         'location', companies.location, 'website', companies.website, 'description', companies.description) END AS company_profile,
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
     LEFT JOIN group_jobs ON group_jobs.job_id = jobs.id
     WHERE ${publicListing}
       AND strpos(lower(concat_ws(' ', title, COALESCE(NULLIF(companies.name, ''), jobs.company), jobs.category, subcategories.name)), lower($1)) > 0
       AND ($2 = '' OR jobs.category = $2)
       AND ($12::integer IS NULL OR jobs.subcategory_id = $12)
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
    [q.trim(), category, location.trim(), type, sort, ...place, subcategoryId, gender,
      educationLevel, experienceMonths, candidateAge, arrangement, skillIds, featured === '1']
  );
  if (featured) res.set('Cache-Control', 'no-store');
  res.json(rows);
});

jobs.post('/:slug/applications', (_req, res) => {
  res.status(401).json({ error: 'Masuk sebagai pencari kerja dan buka ulang halaman lowongan untuk melamar.' });
});
