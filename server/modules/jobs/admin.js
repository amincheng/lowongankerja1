import { Router } from 'express';
import { pool } from '../../database/pool.js';
import { positiveId } from '../access/policy.js';
import { jobTitleError, validJobTitle, validText } from '../employers/posting.js';
import { recruitmentOptions, validId } from '../recruitment/rules.js';
import { hasWebsitePermission, requireWebsitePermission } from './publication.js';
import { readJobContent, serializeJobContent } from './content.js';
import { normalizeArrangement } from './arrangement.js';
import { readSchedule } from './schedule.js';
import { editWorkLocations, suggestWorkLocations } from './edit-locations.js';
import { jobCodePath } from './public-url.js';
import { hasEmploymentType, validEmploymentTypeName } from './employment-types.js';

export const jobEditor = Router();
jobEditor.use(requireWebsitePermission('edit_job_listings', 'post_employer_jobs'));

const editorOwner = res => hasWebsitePermission(res, 'edit_job_listings') ? null : res.locals.websiteUser.id;

jobEditor.get('/:jobId', async (req, res) => {
  const id = positiveId(req.params.jobId);
  const { rows: [job] } = await pool.query(
    `SELECT jobs.id, jobs.title, COALESCE(NULLIF(btrim(companies.name), ''), NULLIF(btrim(jobs.company), '')) AS company,
       jobs.company_id AS "companyId", jobs.location, jobs.category,
       jobs.subcategory_id AS "subcategoryId",
       array_remove(ARRAY[jobs.subcategory_id], NULL) || ARRAY(
         SELECT extra.subcategory_id FROM job_additional_subcategories AS extra WHERE extra.job_id = jobs.id ORDER BY extra.position
       ) AS "subcategoryIds",
       employment_type AS "employmentType", arrangement, salary, jobs.description,
       posted_at AS "postedAt", listing_starts_at AS "listingStartsAt", listing_expires_at AS "listingExpiresAt",
       premium_until AS "premiumUntil", content_revision AS revision, jobs.content_blocks AS "contentBlocks",
       staff_job_postings.opening, staff_job_postings.requirements_text AS "requirementsText",
       staff_job_postings.company_profile AS "companyProfile", staff_job_postings.application_instructions AS "applicationInstructions",
       json_build_object('systemApply', system_apply, 'chatEnabled', chat_enabled, 'whatsapp', jobs.whatsapp,
         'applicationEmail', application_email, 'gender', required_gender, 'minAge', min_age, 'maxAge', max_age,
         'education', min_education, 'experience', min_experience_months,
         'skillIds', COALESCE((SELECT json_agg(skill_id ORDER BY skill_id) FROM job_required_skills WHERE job_id = jobs.id), '[]')) AS recruitment,
       COALESCE((SELECT json_agg(json_build_object('id', work.id, 'countryCode', country_code, 'provinceCode', province_code,
         'cityCode', city_code, 'districtCode', COALESCE(district_code, ''), 'address', work.address,
         'tagIds', COALESCE((SELECT json_agg(tag_id ORDER BY tag_id) FROM job_work_location_tags WHERE work_location_id = work.id), '[]'),
         'selectedTags', COALESCE((SELECT json_agg(json_build_object('id', tag_id, 'name', label) ORDER BY tag_id)
          FROM job_work_location_tags WHERE work_location_id = work.id), '[]'))
         ORDER BY work.id) FROM job_work_locations AS work WHERE job_id = jobs.id), '[]') AS locations
     FROM jobs LEFT JOIN companies ON companies.id = jobs.company_id
     LEFT JOIN staff_job_postings ON staff_job_postings.job_id = jobs.id
     WHERE jobs.id = $1 AND jobs.deleted_at IS NULL AND ($2::integer IS NULL OR staff_job_postings.posted_by = $2)`, [id, editorOwner(res)]
  );
  if (!job) return res.status(404).json({ error: 'Lowongan tidak ditemukan.' });
  const suggestedLocations = job.locations.length ? [] : await suggestWorkLocations(pool, id, job.location);
  const superAdmin = res.locals.websiteUser.role === 'super_admin';
  res.json({ ...job, suggestedLocations, canEditAdditionalSubcategories: superAdmin, canSearchAllTags: superAdmin, url: jobCodePath(job.id) });
});

class EditError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

jobEditor.put('/:jobId', async (req, res) => {
  const id = positiveId(req.params.jobId);
  const data = req.body ?? {};
  const { title, category, subcategoryIds, employmentType, salary, revision } = data;
  const arrangement = normalizeArrangement(data.arrangement);
  if (!validJobTitle(title)) return res.status(400).json({ error: jobTitleError });
  const replaceSubcategories = subcategoryIds !== undefined;
  if (replaceSubcategories && res.locals.websiteUser.role !== 'super_admin') {
    return res.status(403).json({ error: 'Hanya Super Admin yang dapat mengubah beberapa subkategori.' });
  }
  if (replaceSubcategories && (!Array.isArray(subcategoryIds) || subcategoryIds.length > 3 ||
      !subcategoryIds.every(validId) || new Set(subcategoryIds).size !== subcategoryIds.length)) {
    return res.status(400).json({ error: 'Pilih maksimal tiga subkategori yang berbeda.' });
  }
  const subcategoryId = replaceSubcategories ? subcategoryIds[0] ?? null : data.subcategoryId;
  const description = readJobContent(data.descriptionBlocks, undefined, 3000, false);
  const requirements = readJobContent(data.requirementsBlocks, undefined, 2000, false);
  const opening = readJobContent(data.openingBlocks, data.opening, 1000, false);
  const settings = recruitmentOptions(data.recruitment);
  if (!id || !Number.isInteger(revision) || revision < 0 ||
      !validText(category, 120) || !category.trim() ||
      (subcategoryId !== null && !positiveId(String(subcategoryId))) || !validText(salary, 80) ||
      !validEmploymentTypeName(employmentType) ||
      !['Di kantor', 'Hybrid', 'Remote'].includes(arrangement) || data.descriptionBlocks === undefined ||
      !description || !requirements || !opening || !settings) {
    return res.status(400).json({ error: 'Periksa kembali isi lowongan dan persyaratan kandidat.' });
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    if (!await hasEmploymentType(employmentType, client)) throw new EditError('Pilih tipe kerja dari master data.');
    const { rows: [job] } = await client.query(
      `SELECT jobs.company_id, jobs.category, jobs.subcategory_id, listing_starts_at, listing_expires_at, premium_until, content_revision,
         jobs.content_blocks->'opening' AS opening_blocks,
         EXISTS (SELECT 1 FROM job_additional_subcategories WHERE job_id = jobs.id) AS has_additional_subcategories,
         staff_job_postings.job_id IS NOT NULL AS staff
       FROM jobs LEFT JOIN staff_job_postings ON staff_job_postings.job_id = jobs.id
       WHERE jobs.id = $1 AND jobs.deleted_at IS NULL AND ($2::integer IS NULL OR staff_job_postings.posted_by = $2)
       FOR UPDATE OF jobs`, [id, editorOwner(res)]
    );
    if (!job) throw new EditError('Lowongan tidak ditemukan.', 404);
    if (job.content_revision !== revision) throw new EditError('Lowongan sudah diedit. Buka ulang detail sebelum menyimpan.', 409);
    if (!replaceSubcategories && job.has_additional_subcategories &&
        (category !== job.category || (subcategoryId === null ? null : Number(subcategoryId)) !== job.subcategory_id)) {
      throw new EditError('Perubahan kategori iklan dengan beberapa subkategori perlu dilakukan oleh Super Admin.', 403);
    }
    const selectedSubcategories = replaceSubcategories ? subcategoryIds : subcategoryId === null ? [] : [Number(subcategoryId)];
    const { rowCount: validCategory } = await client.query(
      `SELECT name FROM categories WHERE name = $1 AND
         (SELECT count(*) FROM subcategories WHERE category = $1 AND id = ANY($2::integer[])) = cardinality($2::integer[])`,
      [category, selectedSubcategories]
    );
    if (!validCategory) throw new EditError('Kategori atau subkategori tidak sesuai.');

    const start = new Date(job.listing_starts_at).toISOString();
    let schedule = { start, end: job.listing_expires_at };
    if (data.schedule !== undefined) {
      if (!data.schedule || typeof data.schedule !== 'object' || Array.isArray(data.schedule)) throw new EditError('Jadwal tidak valid.');
      schedule = readSchedule(data.schedule, { start, end: job.listing_expires_at && new Date(job.listing_expires_at).toISOString() });
      if (!schedule) throw new EditError('Akhir tayang harus setelah mulai tayang.');
    }
    const { rowCount: skillCount } = await client.query('SELECT id FROM skills WHERE id = ANY($1::integer[]) FOR SHARE', [settings.skillIds]);
    if (skillCount !== settings.skillIds.length) throw new EditError('Ada skill yang sudah tidak tersedia.');
    let display = null;
    if (data.locations !== undefined) {
      const locations = await editWorkLocations(client, id, job.company_id, data.locations,
        { allowAnyRegion: res.locals.websiteUser.role === 'super_admin' });
      if (locations.error) throw new EditError(locations.error, locations.status);
      display = locations.display;
    }
    const hasOpening = data.openingBlocks !== undefined || typeof data.opening === 'string';
    let companyProfile;
    if (job.staff) {
      const { applicationInstructions } = data;
      companyProfile = readJobContent(data.companyProfileBlocks, data.companyProfile, 3000, false);
      if (!companyProfile || !validText(applicationInstructions, 1500) || !hasOpening ||
          (data.companyProfileBlocks === undefined && data.companyProfile === undefined)) {
        throw new EditError('Periksa pembukaan, profil pemberi kerja, dan petunjuk lamaran.');
      }
      await client.query(
        `UPDATE staff_job_postings SET opening = $2, company_profile = $3, requirements_text = $4, application_instructions = $5
         WHERE job_id = $1`, [id, opening.text, companyProfile.text, requirements.text, applicationInstructions.trim()]
      );
    }

    if (replaceSubcategories) await client.query('DELETE FROM job_additional_subcategories WHERE job_id = $1', [id]);
    await client.query(
      `UPDATE jobs SET title = $2, category = $3, subcategory_id = $4, employment_type = $5, arrangement = $6, salary = $7,
         description = $8, content_blocks = $9, listing_starts_at = $10, listing_expires_at = $11, location = COALESCE($12, location),
         premium_until = CASE WHEN listing_starts_at > now() AND premium_until > listing_starts_at
           AND $10::timestamptz <> listing_starts_at THEN GREATEST($10::timestamptz, now()) + (premium_until - listing_starts_at)
           ELSE premium_until END,
         system_apply = $13, chat_enabled = $14, whatsapp = $15, application_email = $16, required_gender = $17,
         min_age = $18, max_age = $19, min_education = $20, min_experience_months = $21, content_revision = content_revision + 1
       WHERE id = $1`,
      [id, title.trim(), category, subcategoryId, employmentType, arrangement, salary.trim(), description.text,
        serializeJobContent(description, requirements, hasOpening ? opening : { blocks: job.opening_blocks }, companyProfile),
        schedule.start, schedule.end, display,
        settings.systemApply, settings.chatEnabled, settings.whatsapp, settings.applicationEmail, settings.gender, settings.minAge,
        settings.maxAge, settings.education, settings.experience]
    );
    if (replaceSubcategories && subcategoryIds.length > 1) {
      await client.query(
        `INSERT INTO job_additional_subcategories (job_id, category, subcategory_id, position)
         SELECT $1, $2, selected.id, (selected.ordinality + 1)::smallint
         FROM unnest($3::integer[]) WITH ORDINALITY AS selected(id, ordinality)`, [id, category, subcategoryIds.slice(1)]
      );
    }
    await client.query('DELETE FROM job_required_skills WHERE job_id = $1 AND NOT (skill_id = ANY($2::integer[]))', [id, settings.skillIds]);
    await client.query(
      'INSERT INTO job_required_skills (job_id, skill_id) SELECT $1, id FROM unnest($2::integer[]) AS skill(id) ON CONFLICT DO NOTHING',
      [id, settings.skillIds]
    );
    await client.query('COMMIT');
    res.json({ id, revision: revision + 1 });
  } catch (error) {
    await client.query('ROLLBACK');
    if (error instanceof EditError) return res.status(error.status).json({ error: error.message });
    if (error.code === '23503') return res.status(409).json({ error: 'Master kategori, skill, atau lokasi berubah. Muat ulang detail lowongan.' });
    throw error;
  } finally {
    client.release();
  }
});
