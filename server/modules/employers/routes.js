import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { pool } from '../../database/pool.js';
import { sessionUser } from '../auth/routes.js';
import { companies } from '../companies/routes.js';

export const employers = Router();

employers.use(async (req, res, next) => {
  const user = await sessionUser(req);
  if (!user) return res.status(401).json({ error: 'Masuk kembali untuk membuka dashboard pemberi kerja.' });
  if (user.role !== 'employer') return res.status(403).json({ error: 'Fitur ini tersedia untuk pemberi kerja.' });
  res.locals.employerId = user.id;
  res.locals.employerEmail = user.email;
  next();
});

employers.use('/companies', companies);

employers.post('/jobs', async (req, res) => {
  const { title, companyId, locationIds, employmentType, arrangement, salary, description, subcategoryId } = req.body ?? {};
  const fields = [[title, 120], [salary, 80], [description, 3000]];
  if (
    fields.some(([value, limit]) => typeof value !== 'string' || !value.trim() || value.includes('\0') || value.length > limit) ||
    !['Penuh waktu', 'Paruh waktu', 'Kontrak', 'Magang'].includes(employmentType) ||
    !['Di kantor', 'Hibrida', 'Remote'].includes(arrangement) ||
    !Number.isInteger(companyId) || companyId < 1 || companyId > 2147483647 ||
    !Number.isInteger(subcategoryId) || subcategoryId < 1 || subcategoryId > 2147483647
  ) {
    return res.status(400).json({ error: 'Periksa kembali semua kolom lowongan.' });
  }
  if (!Array.isArray(locationIds) || locationIds.length < 1 ||
      locationIds.some(id => !Number.isInteger(id) || id < 1 || id > 2147483647) ||
      new Set(locationIds).size !== locationIds.length) {
    return res.status(400).json({ error: 'Pilih setidaknya satu lokasi dari perusahaan.' });
  }

  const { rows: [result] } = await pool.query(
    `WITH allowed_company AS (
       SELECT companies.id, companies.name
       FROM companies JOIN company_memberships ON company_memberships.company_id = companies.id
       WHERE companies.id = $2 AND company_memberships.user_id = $9 AND btrim(companies.name) <> ''
         AND company_memberships.status = 'active'
         AND (company_memberships.role = 'owner' OR 'publish_jobs' = ANY(company_memberships.permissions))
       FOR SHARE OF company_memberships, companies
     ), selected_locations AS (
       SELECT company_locations.*, cities.name AS city_name, provinces.name AS province_name
       FROM company_locations JOIN allowed_company ON allowed_company.id = company_locations.company_id
       JOIN cities ON (cities.country_code, cities.province_code, cities.code) =
         (company_locations.country_code, company_locations.province_code, company_locations.city_code)
       JOIN provinces ON (provinces.country_code, provinces.code) =
         (company_locations.country_code, company_locations.province_code)
       WHERE company_locations.id = ANY($4::integer[]) AND company_locations.active
       FOR SHARE OF company_locations
     ), location_summary AS (
       SELECT count(*) = cardinality($4::integer[]) AS valid,
         string_agg(DISTINCT (city_name || ', ' || province_name), ' · ' ORDER BY (city_name || ', ' || province_name)) AS display
       FROM selected_locations
     ), published AS (
       INSERT INTO jobs (slug, title, company, location, category, subcategory_id,
         employment_type, arrangement, salary, description, logo, color, employer_id, company_id)
       SELECT $1, $3, allowed_company.name, location_summary.display, category, subcategories.id, $5, $6, $7, $8,
         'briefcase', 'green', $9, allowed_company.id
       FROM subcategories CROSS JOIN allowed_company CROSS JOIN location_summary
       WHERE subcategories.id = $10 AND location_summary.valid
       RETURNING id, slug, title, company_id
     ), saved_locations AS (
       INSERT INTO job_locations (job_id, company_id, company_location_id, country_code, province_code, city_code, label, address, type_code)
       SELECT published.id, published.company_id, selected_locations.id, country_code, province_code, city_code, label, address, type_code
       FROM published CROSS JOIN selected_locations
     )
     SELECT EXISTS (SELECT 1 FROM allowed_company) AS allowed, (SELECT valid FROM location_summary) AS "validLocations",
       (SELECT json_build_object('id', id, 'slug', slug, 'title', title) FROM published) AS job`,
    [randomUUID(), companyId, title.trim(), locationIds, employmentType, arrangement,
      salary.trim(), description.trim(), res.locals.employerId, subcategoryId]
  );
  if (!result.allowed) return res.status(403).json({ error: 'Izin menerbitkan lowongan untuk perusahaan ini belum aktif.' });
  if (!result.validLocations) return res.status(400).json({ error: 'Semua lokasi harus aktif dan berasal dari perusahaan yang dipilih.' });
  if (!result.job) return res.status(400).json({ error: 'Subkategori tidak ditemukan.' });
  res.status(201).json({ job: result.job });
});
