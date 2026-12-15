import { Router } from 'express';
import { pool } from '../../database/pool.js';
import { positiveId } from '../access/policy.js';
import { recruiterMembership, validId } from './rules.js';
import { publicListing } from '../job-packages/credits.js';
import { workHistoryFields } from '../job-seekers/work-history.js';

export const candidateApplications = Router();
export const employerRecruitment = Router();
const reviewStatuses = ['new', 'reviewing', 'shortlisted', 'interview', 'accepted', 'rejected'];
const profileEducation = `COALESCE(profile.education_level,
  CASE WHEN profile.education IS NOT NULL THEN LEAST(profile.education + 1, 6) END)`;

candidateApplications.get('/jobs/:slug/contact', async (req, res) => {
  const { rows: [contact] } = await pool.query(
    `SELECT whatsapp, application_email AS email, staff_job_postings.application_instructions AS instructions
     FROM jobs LEFT JOIN staff_job_postings ON job_id = jobs.id WHERE jobs.slug = $1 AND ${publicListing}`,
    [req.params.slug]
  );
  if (!contact) return res.status(404).json({ error: 'Lowongan tidak ditemukan.' });
  res.json(contact);
});

candidateApplications.post('/jobs/:slug/applications', async (req, res) => {
  const { name, portfolio = '', message, workLocationId = null, attachCv = false } = req.body ?? {};
  if (typeof name !== 'string' || !name.trim() || name.length > 120 || name.includes('\0') ||
      typeof portfolio !== 'string' || portfolio.length > 500 || portfolio.includes('\0') ||
      typeof message !== 'string' || !message.trim() || message.length > 3000 || message.includes('\0') ||
      (workLocationId !== null && !validId(workLocationId)) || typeof attachCv !== 'boolean') {
    return res.status(400).json({ error: 'Periksa nama, portofolio, pesan, dan pilihan penempatan.' });
  }
  if (portfolio.trim() && !['https:', 'http:'].includes(URL.parse(portfolio.trim())?.protocol)) {
    return res.status(400).json({ error: 'Tautan portofolio harus menggunakan HTTP atau HTTPS.' });
  }

  const { rows: [result] } = await pool.query(
    `WITH target AS (
       SELECT id, system_apply,
         CASE WHEN $5::integer IS NULL THEN true ELSE EXISTS (
           SELECT FROM job_work_locations WHERE id = $5 AND job_id = jobs.id
         ) END AS valid_location
       FROM jobs WHERE slug = $1 AND ${publicListing} FOR SHARE
     ), current_cv AS (
       SELECT id FROM candidate_cv_files WHERE user_id = $2 AND is_current AND $7::boolean FOR SHARE
     ), inserted AS (
       INSERT INTO applications (job_id, applicant_id, name, email, portfolio, message, work_location_id,
         candidate_gender, candidate_age, candidate_education, candidate_skills, candidate_experience_months, cv_file_id)
       SELECT target.id, users.id, $3, users.email, $4, $6, $5, profile.gender,
         EXTRACT(YEAR FROM age((now() AT TIME ZONE 'Asia/Jakarta')::date, profile.birthday))::smallint,
         ${profileEducation}, ARRAY(SELECT skill_id FROM job_seeker_skills WHERE user_id = users.id),
         COALESCE(history.months, profile.experience_months), (SELECT id FROM current_cv)
       FROM target JOIN users ON users.id = $2 AND users.active AND users.role = 'job_seeker'
       LEFT JOIN job_seeker_profiles AS profile ON profile.user_id = users.id
       LEFT JOIN job_seeker_work_experience AS history ON history.user_id = users.id
       WHERE target.system_apply AND target.valid_location AND (NOT $7 OR EXISTS (SELECT FROM current_cv))
       ON CONFLICT DO NOTHING RETURNING id
     )
     SELECT target.system_apply, target.valid_location, (NOT $7 OR EXISTS (SELECT FROM current_cv)) AS valid_cv,
       (SELECT id FROM inserted) AS id FROM target`,
    [req.params.slug, res.locals.recruitmentUser.id, name.trim(), portfolio.trim() || null, workLocationId, message.trim(), attachCv]
  );
  if (!result) return res.status(404).json({ error: 'Lowongan tidak ditemukan.' });
  if (!result.system_apply) return res.status(403).json({ error: 'Lowongan ini memakai jalur lamaran lain.' });
  if (!result.valid_location) return res.status(400).json({ error: 'Lokasi penempatan tidak cocok dengan lowongan.' });
  if (!result.valid_cv) return res.status(409).json({ error: 'Unggah CV atau lepas pilihan lampiran sebelum melamar.' });
  if (!result.id) return res.status(409).json({ error: 'Lamaran untuk lowongan ini sudah terdaftar atau akun tidak aktif.' });
  res.status(201).json({ id: result.id, message: 'Lamaranmu berhasil disimpan.' });
});

candidateApplications.get('/my-applications', async (req, res) => {
  const before = req.query.before === undefined ? null : positiveId(req.query.before);
  if (req.query.before !== undefined && !before) return res.status(400).json({ error: 'Halaman tidak valid.' });
  const { rows } = await pool.query(
    `SELECT applications.id, jobs.title, jobs.company, applications.created_at AS "createdAt"
     FROM applications JOIN jobs ON jobs.id = applications.job_id
     WHERE applicant_id = $1 AND ($2::integer IS NULL OR applications.id < $2)
     ORDER BY applications.id DESC LIMIT 26`, [res.locals.recruitmentUser.id, before]
  );
  res.json({ entries: rows.slice(0, 25), next: rows.length > 25 ? rows[24].id : null });
});

employerRecruitment.get('/recruitment/skills', async (_req, res) => {
  const { rows } = await pool.query('SELECT id, name, skill_group AS "group" FROM skills ORDER BY skill_group, name');
  res.json({ skills: rows });
});

employerRecruitment.get('/recruitment/jobs', async (req, res) => {
  const { q = '', before = '', companyId = '' } = req.query;
  const cursor = before === '' ? null : positiveId(before);
  const company = companyId === '' ? null : positiveId(companyId);
  if (typeof q !== 'string' || q.length > 120 || q.includes('\0') || (before !== '' && !cursor) || (companyId !== '' && !company)) {
    return res.status(400).json({ error: 'Filter lowongan tidak valid.' });
  }
  const { rows } = await pool.query(
    `SELECT jobs.id, jobs.title, companies.name AS company
     FROM jobs JOIN company_memberships AS membership ON membership.company_id = jobs.company_id
     JOIN companies ON companies.id = jobs.company_id
     WHERE membership.user_id = $1 AND ${recruiterMembership}
       AND strpos(lower(concat_ws(' ', jobs.title, companies.name)), lower($2)) > 0
       AND ($3::integer IS NULL OR jobs.id < $3)
       AND ($4::integer IS NULL OR jobs.company_id = $4)
     ORDER BY jobs.id DESC LIMIT 26`, [res.locals.employerId, q.trim(), cursor, company]
  );
  res.json({ entries: rows.slice(0, 25), next: rows.length > 25 ? rows[24].id : null });
});

employerRecruitment.get('/jobs/:jobId/applications', async (req, res) => {
  const job = positiveId(req.params.jobId);
  const { match = '', marked = '', location = '', before = '', status = '' } = req.query;
  const locationId = location === '' ? null : positiveId(location);
  const cursor = before === '' ? null : positiveId(before);
  if (!job || !['', ...reviewStatuses].includes(status) || !['', 'yes'].includes(match) || !['', 'yes'].includes(marked) ||
      (location !== '' && !locationId) || (before !== '' && !cursor)) {
    return res.status(400).json({ error: 'Filter lamaran tidak valid.' });
  }
  const { rows: [result] } = await pool.query(
    `WITH allowed AS (
       SELECT jobs.* FROM jobs JOIN company_memberships AS membership ON membership.company_id = jobs.company_id
       WHERE jobs.id = $1 AND membership.user_id = $2 AND ${recruiterMembership}
     ), placements AS (
       SELECT work.id, concat_ws(', ', districts.name, cities.name, provinces.name) AS name
       FROM allowed JOIN job_work_locations AS work ON work.job_id = allowed.id
       JOIN cities ON (cities.country_code, cities.province_code, cities.code) = (work.country_code, work.province_code, work.city_code)
       JOIN provinces ON (provinces.country_code, provinces.code) = (work.country_code, work.province_code)
       LEFT JOIN districts ON (districts.country_code, districts.province_code, districts.city_code, districts.code) =
         (work.country_code, work.province_code, work.city_code, work.district_code)
     ), screened AS (
       SELECT applications.id, applications.name, email, portfolio, message, placements.name AS placement,
         candidate_gender AS gender, candidate_age AS age, candidate_education AS education, applicant_id AS "applicantId",
         candidate_experience_months AS "experienceMonths",
         ARRAY(SELECT skills.name FROM skills WHERE skills.id = ANY(applications.candidate_skills) ORDER BY skills.name) AS skills,
         applications.review_status AS status, applications.marked_suitable AS "markedSuitable",
         applications.created_at AS "createdAt", (applications.cv_file_id IS NOT NULL) AS "hasCv",
         COALESCE((allowed.required_gender IS NULL OR allowed.required_gender = candidate_gender)
           AND (allowed.min_age IS NULL OR candidate_age >= allowed.min_age)
           AND (allowed.max_age IS NULL OR candidate_age <= allowed.max_age)
           AND (allowed.min_education IS NULL OR candidate_education >= allowed.min_education)
           AND (COALESCE(allowed.min_experience_months, 0) = 0 OR candidate_experience_months >= allowed.min_experience_months)
           AND NOT EXISTS (SELECT FROM job_required_skills AS required WHERE required.job_id = allowed.id
             AND NOT (required.skill_id = ANY(applications.candidate_skills))), false) AS matches
       FROM allowed JOIN applications ON applications.job_id = allowed.id
       LEFT JOIN placements ON placements.id = applications.work_location_id
       WHERE ($3::integer IS NULL OR applications.work_location_id IS NULL OR applications.work_location_id = $3)
         AND ($5::integer IS NULL OR applications.id < $5)
     ), page AS (
       SELECT * FROM screened WHERE (NOT $4 OR matches) AND ($6 = '' OR status = $6) AND (NOT $7 OR "markedSuitable")
       ORDER BY id DESC LIMIT 26
     )
     SELECT allowed.title, COALESCE((SELECT json_agg(placements ORDER BY name) FROM placements), '[]') AS placements,
       COALESCE((SELECT json_agg(page ORDER BY id DESC) FROM page), '[]') AS entries
     FROM allowed`, [job, res.locals.employerId, locationId, match === 'yes', cursor, status, marked === 'yes']
  );
  if (!result) return res.status(404).json({ error: 'Lowongan tidak tersedia untuk tim Anda.' });
  const { entries, ...jobData } = result;
  res.json({ ...jobData, entries: entries.slice(0, 25), next: entries.length > 25 ? entries[24].id : null });
});

employerRecruitment.put('/jobs/:jobId/applications/:applicationId/status', async (req, res) => {
  const job = positiveId(req.params.jobId);
  const application = positiveId(req.params.applicationId);
  const { status } = req.body ?? {};
  if (!job || !application || !reviewStatuses.includes(status)) {
    return res.status(400).json({ error: 'Status lamaran tidak valid.' });
  }
  const { rowCount } = await pool.query(
    `UPDATE applications AS application
     SET review_status = $4, reviewed_by = $3, reviewed_at = now()
     FROM jobs JOIN company_memberships AS membership ON membership.company_id = jobs.company_id
     WHERE application.id = $2 AND application.job_id = jobs.id AND jobs.id = $1
       AND membership.user_id = $3 AND ${recruiterMembership}`,
    [job, application, res.locals.employerId, status]
  );
  if (!rowCount) return res.status(404).json({ error: 'Lamaran tidak tersedia untuk tim Anda.' });
  res.json({ status });
});

employerRecruitment.put('/jobs/:jobId/applications/:applicationId/suitable', async (req, res) => {
  const job = positiveId(req.params.jobId);
  const application = positiveId(req.params.applicationId);
  const { marked } = req.body ?? {};
  if (!job || !application || typeof marked !== 'boolean') {
    return res.status(400).json({ error: 'Pilihan kandidat tidak valid.' });
  }
  const { rowCount } = await pool.query(
    `UPDATE applications AS application SET marked_suitable = $4
     FROM jobs JOIN company_memberships AS membership ON membership.company_id = jobs.company_id
     WHERE application.id = $2 AND application.job_id = jobs.id AND jobs.id = $1
       AND membership.user_id = $3 AND ${recruiterMembership}`,
    [job, application, res.locals.employerId, marked]
  );
  if (!rowCount) return res.status(404).json({ error: 'Lamaran tidak tersedia untuk tim Anda.' });
  res.json({ markedSuitable: marked });
});

const visibleExperience = `CASE WHEN profile.share_work_history THEN COALESCE(
  (SELECT months FROM job_seeker_work_experience WHERE user_id = profile.user_id), profile.experience_months
) END`;
const directoryFields = `profile.user_id AS id, profile.full_name AS name, profile.headline, profile.location, profile.summary,
  CASE WHEN profile.share_work_history THEN ${profileEducation} END AS education,
  profile.share_work_history AS "shareWorkHistory", ${visibleExperience} AS "experienceMonths",
  ARRAY(SELECT skills.name FROM job_seeker_skills JOIN skills ON skills.id = skill_id
        WHERE user_id = profile.user_id ORDER BY skills.name) AS skills`;

function numberFilter(value, min, max) {
  if (value === '') return null;
  if (typeof value !== 'string' || !/^\d{1,3}$/.test(value)) return NaN;
  const parsed = Number(value);
  return parsed >= min && parsed <= max ? parsed : NaN;
}

employerRecruitment.get('/recruitment/candidates', async (req, res) => {
  const { companyId, q = '', before = '', jobId = '', education = '', experience = '', location = '', skills = '', marked = '' } = req.query;
  const company = positiveId(companyId);
  const cursor = before === '' ? null : positiveId(before);
  const job = jobId === '' ? null : positiveId(jobId);
  const educationLevel = numberFilter(education, 1, 6);
  const experienceMonths = numberFilter(experience, 0, 960);
  const skillIds = skills === '' ? [] : typeof skills === 'string' && skills.length <= 330 ? skills.split(',').map(positiveId) : null;
  if (!company || [q, location].some(value => typeof value !== 'string' || value.length > 120 || value.includes('\0')) ||
      (before !== '' && !cursor) || (jobId !== '' && !job) || Number.isNaN(educationLevel) || Number.isNaN(experienceMonths) ||
      !skillIds || skillIds.length > 30 || skillIds.includes(null) || !['', 'yes'].includes(marked)) {
    return res.status(400).json({ error: 'Pilih perusahaan dan filter kandidat yang valid.' });
  }
  const { rows: [result] } = await pool.query(
    `WITH allowed AS (
       SELECT company_id FROM company_memberships AS membership
       WHERE company_id = $1 AND user_id = $2 AND ${recruiterMembership}
     ), target AS (
       SELECT jobs.id, min_education, min_experience_months FROM jobs JOIN allowed USING (company_id) WHERE jobs.id = $5
     ), wanted_skills AS (
       SELECT skill_id FROM unnest($9::integer[]) AS picked(skill_id)
       UNION SELECT skill_id FROM job_required_skills JOIN target ON job_id = target.id
     ), page AS (
       SELECT ${directoryFields}, (shortlist.seeker_id IS NOT NULL) AS "markedSuitable"
       FROM allowed CROSS JOIN job_seeker_profiles AS profile JOIN users ON users.id = profile.user_id
       LEFT JOIN company_candidate_shortlist AS shortlist ON shortlist.company_id = allowed.company_id AND shortlist.seeker_id = profile.user_id
       LEFT JOIN target ON true
       WHERE users.active AND users.role = 'job_seeker' AND profile.discoverable
         AND (NOT $10 OR shortlist.seeker_id IS NOT NULL)
         AND ($4::integer IS NULL OR profile.user_id < $4)
         AND ($5::integer IS NULL OR target.id IS NOT NULL)
         AND (GREATEST($6::integer, target.min_education) IS NULL OR
           (profile.share_work_history AND ${profileEducation} >= GREATEST($6::integer, target.min_education)))
         AND (GREATEST($7::integer, target.min_experience_months, 0) = 0 OR
           ${visibleExperience} >= GREATEST($7::integer, target.min_experience_months, 0))
         AND strpos(lower(profile.location), lower($8)) > 0
         AND (strpos(lower(concat_ws(' ', profile.full_name, profile.headline, profile.location, profile.summary)), lower($3)) > 0
           OR EXISTS (SELECT FROM job_seeker_skills JOIN skills ON skills.id = skill_id
             WHERE user_id = profile.user_id AND strpos(lower(skills.name), lower($3)) > 0)
           OR (profile.share_work_history AND EXISTS (
             SELECT FROM job_seeker_work_history AS work WHERE work.user_id = profile.user_id
               AND strpos(lower(concat_ws(' ', work.company, work.title, work.description)), lower($3)) > 0
           )))
         AND NOT EXISTS (SELECT FROM wanted_skills WHERE NOT EXISTS (
           SELECT FROM job_seeker_skills WHERE user_id = profile.user_id AND skill_id = wanted_skills.skill_id
         ))
       ORDER BY profile.user_id DESC LIMIT 26
     )
     SELECT ($5::integer IS NULL OR EXISTS (SELECT FROM target)) AS "validJob",
       COALESCE((SELECT json_agg(page ORDER BY id DESC) FROM page), '[]') AS entries FROM allowed`,
    [company, res.locals.employerId, q.trim(), cursor, job, educationLevel, experienceMonths, location.trim(), skillIds, marked === 'yes']
  );
  if (!result) return res.status(403).json({ error: 'Anda belum memiliki izin rekrutmen pada perusahaan ini.' });
  if (!result.validJob) return res.status(404).json({ error: 'Lowongan tidak ditemukan di perusahaan ini.' });
  res.json({ entries: result.entries.slice(0, 25), next: result.entries.length > 25 ? result.entries[24].id : null });
});

employerRecruitment.get('/recruitment/candidates/:userId', async (req, res) => {
  const company = positiveId(req.query.companyId);
  const userId = positiveId(req.params.userId);
  if (!company || !userId) return res.status(400).json({ error: 'Perusahaan atau kandidat tidak valid.' });
  const { rows: [candidate] } = await pool.query(
    `SELECT ${directoryFields},
       CASE WHEN profile.share_work_history THEN profile.education_background END AS "educationBackground",
       CASE WHEN profile.share_work_history THEN COALESCE((
         SELECT json_agg(work ORDER BY "startMonth" DESC, id DESC) FROM (
           SELECT ${workHistoryFields} FROM job_seeker_work_history WHERE user_id = profile.user_id
         ) AS work
       ), '[]') END AS "workHistory"
     FROM job_seeker_profiles AS profile JOIN users ON users.id = profile.user_id
     JOIN company_memberships AS membership ON membership.company_id = $1 AND membership.user_id = $2
     WHERE profile.user_id = $3 AND users.active AND users.role = 'job_seeker' AND profile.discoverable
       AND ${recruiterMembership}`, [company, res.locals.employerId, userId]
  );
  if (!candidate) return res.status(404).json({ error: 'Profil kandidat tidak tersedia.' });
  res.json(candidate);
});

employerRecruitment.put('/recruitment/candidates/:userId/suitable', async (req, res) => {
  const { companyId, marked } = req.body ?? {};
  const company = validId(companyId) ? companyId : null;
  const userId = positiveId(req.params.userId);
  if (!company || !userId || typeof marked !== 'boolean') {
    return res.status(400).json({ error: 'Perusahaan atau pilihan kandidat tidak valid.' });
  }
  const { rows: [result] } = await pool.query(
    `WITH allowed AS (
       SELECT company_id FROM company_memberships AS membership
       WHERE company_id = $1 AND user_id = $2 AND ${recruiterMembership}
     ), visible AS (
       SELECT profile.user_id FROM job_seeker_profiles AS profile JOIN users ON users.id = profile.user_id
       WHERE profile.user_id = $3 AND users.active AND users.role = 'job_seeker' AND profile.discoverable
     ), added AS (
       INSERT INTO company_candidate_shortlist (company_id, seeker_id)
       SELECT company_id, user_id FROM allowed CROSS JOIN visible WHERE $4::boolean
       ON CONFLICT DO NOTHING
     ), removed AS (
       DELETE FROM company_candidate_shortlist AS shortlist USING allowed
       WHERE shortlist.company_id = allowed.company_id AND seeker_id = $3 AND NOT $4
     )
     SELECT EXISTS (SELECT FROM visible) AS visible FROM allowed`,
    [company, res.locals.employerId, userId, marked]
  );
  if (!result) return res.status(403).json({ error: 'Anda belum memiliki izin rekrutmen pada perusahaan ini.' });
  if (marked && !result.visible) return res.status(404).json({ error: 'Profil kandidat tidak tersedia.' });
  res.json({ markedSuitable: marked });
});
