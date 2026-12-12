import { Router } from 'express';
import { sessionUser } from '../auth/routes.js';
import { pool } from '../../database/pool.js';
import { validDate, validEducation, validGender } from '../recruitment/rules.js';
import { workHistory } from './work-history.js';
import { candidateCv } from '../storage/candidate-cv.js';

export const profile = Router();

const levels = ['beginner', 'intermediate', 'advanced', 'expert'];
const fieldLimits = { fullName: 120, phone: 40, location: 100, headline: 140, summary: 1500 };

profile.use(async (req, res, next) => {
  const user = await sessionUser(req);
  if (!user) return res.status(401).json({ error: 'Masuk kembali untuk membuka profil.' });
  if (user.role !== 'job_seeker') return res.status(403).json({ error: 'Profil ini tersedia untuk pencari kerja.' });
  res.locals.userId = user.id;
  next();
});

profile.use('/work-history', workHistory);
profile.use('/cv', candidateCv);

export async function profileCatalog(_req, res) {
  const { rows } = await pool.query(
    'SELECT id, skill_group AS "group", name FROM skills ORDER BY skill_group, name'
  );
  res.json(rows);
}

export async function readProfile(_req, res) {
  const { rows: [data] } = await pool.query(
    `SELECT full_name AS "fullName", phone, location, headline, summary, gender, birthday::text, education, discoverable,
       experience_months AS "experienceMonths", share_work_history AS "shareWorkHistory", true AS "hasProfile",
       COALESCE((
         SELECT json_agg(json_build_object(
           'skillId', skill_id, 'level', level, 'experienceMonths', experience_months
         ) ORDER BY skills.name, skill_id)
         FROM job_seeker_skills JOIN skills ON skills.id = skill_id
         WHERE job_seeker_skills.user_id = job_seeker_profiles.user_id
       ), '[]') AS skills
     FROM job_seeker_profiles WHERE user_id = $1`,
    [res.locals.userId]
  );
  res.json(data ?? {
    fullName: '', phone: '', location: '', headline: '', summary: '', skills: [],
    gender: null, birthday: null, education: null, discoverable: false, experienceMonths: null,
    shareWorkHistory: false, hasProfile: false
  });
}

export async function saveProfile(req, res) {
  const data = req.body ?? {};
  const fields = Object.entries(fieldLimits);
  if (fields.some(([field, limit]) => typeof data[field] !== 'string' || data[field].length > limit || data[field].includes('\0')) ||
      !data.fullName.trim()) {
    return res.status(400).json({ error: 'Isi nama lengkap dan periksa panjang data diri.' });
  }

  const { skills, gender, birthday, education, experienceMonths } = data;
  const { discoverable, shareWorkHistory } = res.locals.adminProfile ? {} : data;
  if ((gender != null && !validGender(gender)) ||
      (birthday != null && (!validDate(birthday) || birthday < '1900-01-01' || birthday > new Date().toISOString().slice(0, 10))) ||
      (education != null && !validEducation(education)) ||
      (experienceMonths != null && (!Number.isInteger(experienceMonths) || experienceMonths < 0 || experienceMonths > 960)) ||
      (discoverable !== undefined && typeof discoverable !== 'boolean') ||
      (shareWorkHistory !== undefined && typeof shareWorkHistory !== 'boolean')) {
    return res.status(400).json({ error: 'Periksa jenis kelamin, tanggal lahir, pendidikan, dan visibilitas profil.' });
  }
  if (!Array.isArray(skills) || skills.length > 100 || skills.some(skill =>
    !skill || !Number.isInteger(skill.skillId) || skill.skillId < 1 || skill.skillId > 2147483647 ||
    !levels.includes(skill.level) ||
    !Number.isInteger(skill.experienceMonths) || skill.experienceMonths < 0 || skill.experienceMonths > 971
  )) {
    return res.status(400).json({ error: 'Periksa skill, level, dan durasi pengalaman.' });
  }

  const skillIds = skills.map(skill => skill.skillId);
  if (new Set(skillIds).size !== skillIds.length) {
    return res.status(400).json({ error: 'Setiap skill hanya bisa ditambahkan satu kali.' });
  }

  const userId = res.locals.userId;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rowCount } = await client.query('SELECT id FROM skills WHERE id = ANY($1::integer[])', [skillIds]);
    if (rowCount !== skillIds.length) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Ada skill yang tidak ditemukan di katalog.' });
    }

    await client.query(
      `INSERT INTO job_seeker_profiles (user_id, full_name, phone, location, headline, summary, gender, birthday, education, discoverable, experience_months, share_work_history)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, COALESCE($10, false), $14, COALESCE($16, false))
       ON CONFLICT (user_id) DO UPDATE SET
         full_name = EXCLUDED.full_name, phone = EXCLUDED.phone, location = EXCLUDED.location,
         headline = EXCLUDED.headline, summary = EXCLUDED.summary,
         gender = CASE WHEN $11::boolean THEN EXCLUDED.gender ELSE job_seeker_profiles.gender END,
         birthday = CASE WHEN $12::boolean THEN EXCLUDED.birthday ELSE job_seeker_profiles.birthday END,
         education = CASE WHEN $13::boolean THEN EXCLUDED.education ELSE job_seeker_profiles.education END,
         discoverable = COALESCE($10, job_seeker_profiles.discoverable),
         experience_months = CASE WHEN $15::boolean THEN EXCLUDED.experience_months ELSE job_seeker_profiles.experience_months END,
         share_work_history = COALESCE($16, job_seeker_profiles.share_work_history)`,
      [userId, ...fields.map(([field]) => data[field].trim()), gender ?? null, birthday ?? null, education ?? null,
        discoverable ?? null, gender !== undefined, birthday !== undefined, education !== undefined,
        experienceMonths ?? null, experienceMonths !== undefined, shareWorkHistory ?? null]
    );
    await client.query('DELETE FROM job_seeker_skills WHERE user_id = $1', [userId]);
    await client.query(
      `INSERT INTO job_seeker_skills (user_id, skill_id, level, experience_months)
       SELECT $1, skill.id, skill.level, skill.months
       FROM unnest($2::integer[], $3::text[], $4::integer[]) AS skill(id, level, months)`,
      [userId, skillIds, skills.map(skill => skill.level), skills.map(skill => skill.experienceMonths)]
    );
    await client.query('COMMIT');
    res.json({ message: 'Data diri dan skill sudah disimpan.' });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

profile.get('/catalog', profileCatalog);
profile.get('/', readProfile);
profile.put('/', saveProfile);
