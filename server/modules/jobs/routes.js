import { Router } from 'express';
import { pool } from '../../database/pool.js';

export const jobs = Router();

jobs.get('/', async (req, res) => {
  const { q = '', category = '', location = '', type = '', sort = '' } = req.query;
  if ([q, category, location, type, sort].some(value => typeof value !== 'string' || value.length > 120)) {
    return res.status(400).json({ error: 'Filter pencarian tidak valid.' });
  }

  const { rows } = await pool.query(
    `SELECT jobs.id, slug, title, COALESCE(NULLIF(companies.name, ''), jobs.company) AS company,
       jobs.location, jobs.category, subcategories.name AS subcategory,
       employment_type, arrangement, salary, jobs.description, logo, color, posted_at, jobs.employer_id IS NULL AS demo,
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
     WHERE strpos(lower(concat_ws(' ', title, COALESCE(NULLIF(companies.name, ''), jobs.company), jobs.category, subcategories.name)), lower($1)) > 0
       AND ($2 = '' OR jobs.category = $2)
       AND (strpos(lower(concat_ws(' ', jobs.location, arrangement)), lower($3)) > 0
         OR EXISTS (SELECT 1 FROM job_work_locations AS work JOIN job_work_location_tags AS tags ON tags.work_location_id = work.id
           WHERE work.job_id = jobs.id AND strpos(lower(tags.label), lower($3)) > 0))
       AND ($4 = '' OR employment_type = $4)
     ORDER BY CASE WHEN $5 = 'oldest' THEN posted_at END ASC, posted_at DESC, jobs.id DESC`,
    [q.trim(), category, location.trim(), type, sort]
  );
  res.json(rows);
});

jobs.post('/:slug/applications', async (req, res) => {
  const { name, email, portfolio = '', message } = req.body ?? {};
  if (
    [name, email, portfolio, message].some(value => typeof value !== 'string') ||
    !name.trim() || name.length > 120 ||
    email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
    portfolio.length > 500 || !message.trim() || message.length > 3000
  ) {
    return res.status(400).json({ error: 'Periksa nama, alamat email, dan pesan lamaran.' });
  }

  if (portfolio.trim()) {
    const url = URL.parse(portfolio.trim());
    if (!url || !['http:', 'https:'].includes(url.protocol)) {
      return res.status(400).json({ error: 'Tautan portofolio harus menggunakan HTTP atau HTTPS.' });
    }
  }

  const { rows } = await pool.query(
    `WITH target AS (SELECT id FROM jobs WHERE slug = $1),
          inserted AS (
            INSERT INTO applications (job_id, name, email, portfolio, message)
            SELECT id, $2, $3, $4, $5 FROM target
            ON CONFLICT (job_id, email) DO NOTHING RETURNING id
          )
     SELECT EXISTS (SELECT 1 FROM target) AS job_exists,
            EXISTS (SELECT 1 FROM inserted) AS submitted`,
    [req.params.slug, name.trim(), email.trim().toLowerCase(), portfolio.trim() || null, message.trim()]
  );
  if (!rows[0].job_exists) return res.status(404).json({ error: 'Lowongan tidak ditemukan.' });
  if (!rows[0].submitted) return res.status(409).json({ error: 'Email ini sudah digunakan untuk melamar lowongan ini.' });
  res.status(201).json({ message: 'Lamaranmu berhasil disimpan.' });
});
