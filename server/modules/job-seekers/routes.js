import { Router } from 'express';
import { sessionUser } from '../auth/routes.js';
import { pool } from '../../database/pool.js';
import { validDate, validEducation, validGender } from '../recruitment/rules.js';
import { workHistory } from './work-history.js';
import { candidateCv } from '../storage/candidate-cv.js';
import { candidateProfilePhoto } from '../storage/profile-photo.js';
import { isDistrictCode, regionCodes } from '../locations/tags.js';
import { normalizeWhatsApp } from '../promotions/validation.js';
import { submitSkillSuggestion } from '../taxonomy/skill-suggestions.js';

export const profile = Router();

const levels = ['beginner', 'intermediate', 'advanced', 'expert'];
const fieldLimits = { fullName: 120, phone: 40, headline: 140, summary: 1500 };
const maritalStatuses = ['single', 'married', 'divorced', 'widowed'];
const residenceStatuses = ['owned', 'rented', 'hosted', 'employer_provided'];

function validMeasurement(value, maximum) {
  return typeof value === 'number' && value > 0 && value <= maximum && Math.round(value * 10) / 10 === value;
}

profile.use(async (req, res, next) => {
  const user = await sessionUser(req);
  if (!user) return res.status(401).json({ error: 'Masuk kembali untuk membuka profil.' });
  if (user.role !== 'job_seeker') return res.status(403).json({ error: 'Profil ini tersedia untuk pencari kerja.' });
  res.locals.userId = user.id;
  next();
});

profile.use('/work-history', workHistory);
profile.use('/cv', candidateCv);
profile.use('/photo', candidateProfilePhoto);

export async function profileCatalog(_req, res) {
  const { rows } = await pool.query(
    'SELECT id, skill_group AS "group", name FROM skills ORDER BY skill_group, name'
  );
  res.json(rows);
}

export async function readProfile(_req, res) {
  res.set('Cache-Control', 'private, no-store');
  const { rows: [data] } = await pool.query(
    `SELECT full_name AS "fullName", phone, whatsapp, location, headline, summary, gender, birthday::text,
       marital_status AS "maritalStatus", height_cm::double precision AS "heightCm",
       weight_kg::double precision AS "weightKg", religion, residence_status AS "residenceStatus",
       education, education_level AS "educationLevel", education_background AS "educationBackground", discoverable,
       CASE WHEN country_code IS NOT NULL THEN json_build_object('countryCode', country_code,
         'provinceCode', province_code, 'cityCode', city_code, 'districtCode', district_code) END AS region,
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
    fullName: '', phone: '', whatsapp: '', location: '', region: null, headline: '', summary: '', skills: [],
    maritalStatus: null, heightCm: null, weightKg: null, religion: null, residenceStatus: null,
    gender: null, birthday: null, education: null, educationLevel: null, educationBackground: '',
    discoverable: false, experienceMonths: null,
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

  const { skills, gender, birthday, education, educationLevel, educationBackground, experienceMonths, region, whatsapp } = data;
  const { maritalStatus, heightCm, weightKg, religion, residenceStatus } = data;
  const { discoverable, shareWorkHistory } = res.locals.adminProfile ? {} : data;
  const hasRegion = region !== undefined;
  const legacyLocation = data.location;
  if (hasRegion ? !regionCodes(region?.countryCode, region?.provinceCode, region?.cityCode) || !isDistrictCode(region?.districtCode) :
    !res.locals.adminProfile || typeof legacyLocation !== 'string' || legacyLocation.length > 100 || legacyLocation.includes('\0')) {
    return res.status(400).json({ error: 'Pilih negara, provinsi, kabupaten/kota, dan kecamatan untuk domisili.' });
  }
  const normalizedWa = whatsapp === undefined ? null : whatsapp === '' ? '' : normalizeWhatsApp(whatsapp);
  if (whatsapp !== undefined && normalizedWa === null) {
    return res.status(400).json({ error: 'Periksa nomor WhatsApp.' });
  }
  if ((maritalStatus != null && !maritalStatuses.includes(maritalStatus)) ||
      (residenceStatus != null && !residenceStatuses.includes(residenceStatus))) {
    return res.status(400).json({ error: 'Pilih status pernikahan dan tempat tinggal yang tersedia.' });
  }
  if ((heightCm != null && !validMeasurement(heightCm, 300)) || (weightKg != null && !validMeasurement(weightKg, 700))) {
    return res.status(400).json({ error: 'Masukkan tinggi dalam cm dan berat dalam kg dengan maksimal satu angka desimal.' });
  }
  if (religion != null && (typeof religion !== 'string' || religion.length > 80 || religion.includes('\0'))) {
    return res.status(400).json({ error: 'Periksa isian agama. Panjang maksimal 80 karakter.' });
  }
  if (educationBackground !== undefined && (typeof educationBackground !== 'string' ||
      educationBackground.length > 1000 || educationBackground.includes('\0'))) {
    return res.status(400).json({ error: 'Latar belakang pendidikan maksimal 1.000 karakter.' });
  }
  const hasEducationLevel = educationLevel !== undefined;
  const updateEducation = hasEducationLevel || education !== undefined;
  const academicLevel = hasEducationLevel ? educationLevel : education == null ? null : Math.min(education + 1, 6);
  const educationForScreening = hasEducationLevel ? (educationLevel > 1 ? educationLevel - 1 : null) : education ?? null;
  if ((gender != null && !validGender(gender)) ||
      (birthday != null && (!validDate(birthday) || birthday < '1900-01-01' || birthday > new Date().toISOString().slice(0, 10))) ||
      (hasEducationLevel ? educationLevel !== null && !validEducation(educationLevel) :
        education != null && !validEducation(education)) ||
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

    let location = legacyLocation;
    if (hasRegion) {
      const { countryCode, provinceCode, cityCode, districtCode } = region;
      const { rows: [domicile] } = await client.query(
        `SELECT concat_ws(', ', districts.name, cities.name, provinces.name, countries.name) AS name
         FROM districts
         JOIN cities ON (cities.country_code, cities.province_code, cities.code) =
           (districts.country_code, districts.province_code, districts.city_code)
         JOIN provinces ON (provinces.country_code, provinces.code) = (districts.country_code, districts.province_code)
         JOIN countries ON countries.code = districts.country_code
         WHERE (districts.country_code, districts.province_code, districts.city_code, districts.code) = ($1, $2, $3, $4)
         FOR KEY SHARE OF districts`, [countryCode, provinceCode, cityCode, districtCode]
      );
      if (!domicile) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: 'Kecamatan tidak cocok dengan wilayah yang dipilih.' });
      }
      location = domicile.name;
    }
    const details = {
      fullName: data.fullName.trim(), phone: data.phone.trim(), headline: data.headline.trim(), summary: data.summary.trim(),
      location: location.trim(), whatsapp: normalizedWa, gender: gender ?? null, birthday: birthday ?? null,
      education: educationForScreening, educationLevel: academicLevel, educationBackground: educationBackground?.trim(),
      discoverable: discoverable ?? null,
      experienceMonths: experienceMonths ?? null, shareWorkHistory: shareWorkHistory ?? null, countryCode: region?.countryCode, provinceCode: region?.provinceCode,
      cityCode: region?.cityCode, districtCode: region?.districtCode,
      maritalStatus, heightCm, weightKg, religion: religion === undefined ? undefined : religion?.trim() || null, residenceStatus
    };
    await client.query(
      `WITH changed AS (
         SELECT * FROM jsonb_to_record($2::jsonb) AS fields(
           "fullName" text, phone text, whatsapp text, location text, headline text, summary text, gender text, birthday date,
           education smallint, "educationLevel" smallint, "educationBackground" text, discoverable boolean,
           "experienceMonths" smallint, "shareWorkHistory" boolean,
           "countryCode" text, "provinceCode" text, "cityCode" text, "districtCode" text,
           "maritalStatus" text, "heightCm" numeric, "weightKg" numeric, religion text, "residenceStatus" text
         )
       )
       INSERT INTO job_seeker_profiles (user_id, full_name, phone, whatsapp, location, headline, summary, gender,
         birthday, education, education_level, education_background, discoverable, experience_months, share_work_history,
         country_code, province_code, city_code, district_code, marital_status, height_cm, weight_kg, religion, residence_status)
       SELECT $1, "fullName", phone, COALESCE(whatsapp, ''), location, headline, summary, gender,
         birthday, education, "educationLevel", COALESCE("educationBackground", ''), COALESCE(discoverable, false),
         "experienceMonths", COALESCE("shareWorkHistory", false),
         "countryCode", "provinceCode", "cityCode", "districtCode", "maritalStatus", "heightCm", "weightKg", religion, "residenceStatus"
       FROM changed
       ON CONFLICT (user_id) DO UPDATE SET
         full_name = EXCLUDED.full_name, phone = EXCLUDED.phone,
         whatsapp = COALESCE((SELECT whatsapp FROM changed), job_seeker_profiles.whatsapp),
         location = CASE WHEN $3 OR job_seeker_profiles.district_code IS NULL THEN EXCLUDED.location ELSE job_seeker_profiles.location END,
         country_code = COALESCE(EXCLUDED.country_code, job_seeker_profiles.country_code),
         province_code = COALESCE(EXCLUDED.province_code, job_seeker_profiles.province_code),
         city_code = COALESCE(EXCLUDED.city_code, job_seeker_profiles.city_code),
         district_code = COALESCE(EXCLUDED.district_code, job_seeker_profiles.district_code),
         headline = EXCLUDED.headline, summary = EXCLUDED.summary,
         marital_status = CASE WHEN $2::jsonb ? 'maritalStatus' THEN EXCLUDED.marital_status ELSE job_seeker_profiles.marital_status END,
         height_cm = CASE WHEN $2::jsonb ? 'heightCm' THEN EXCLUDED.height_cm ELSE job_seeker_profiles.height_cm END,
         weight_kg = CASE WHEN $2::jsonb ? 'weightKg' THEN EXCLUDED.weight_kg ELSE job_seeker_profiles.weight_kg END,
         religion = CASE WHEN $2::jsonb ? 'religion' THEN EXCLUDED.religion ELSE job_seeker_profiles.religion END,
         residence_status = CASE WHEN $2::jsonb ? 'residenceStatus' THEN EXCLUDED.residence_status ELSE job_seeker_profiles.residence_status END,
         gender = CASE WHEN $4 THEN EXCLUDED.gender ELSE job_seeker_profiles.gender END,
         birthday = CASE WHEN $5 THEN EXCLUDED.birthday ELSE job_seeker_profiles.birthday END,
         education = CASE WHEN NOT $6 THEN job_seeker_profiles.education
           WHEN $7 AND EXCLUDED.education_level = 6 AND job_seeker_profiles.education = 6 THEN 6 ELSE EXCLUDED.education END,
         education_level = CASE WHEN $6 THEN EXCLUDED.education_level ELSE job_seeker_profiles.education_level END,
         education_background = COALESCE((SELECT "educationBackground" FROM changed), job_seeker_profiles.education_background),
         discoverable = COALESCE((SELECT discoverable FROM changed), job_seeker_profiles.discoverable),
         experience_months = CASE WHEN $8 THEN EXCLUDED.experience_months ELSE job_seeker_profiles.experience_months END,
         share_work_history = COALESCE((SELECT "shareWorkHistory" FROM changed), job_seeker_profiles.share_work_history)`,
      [userId, JSON.stringify(details), hasRegion, gender !== undefined, birthday !== undefined,
        updateEducation, hasEducationLevel, experienceMonths !== undefined]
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
profile.post('/skill-suggestions', submitSkillSuggestion);
profile.get('/', readProfile);
profile.put('/', saveProfile);
