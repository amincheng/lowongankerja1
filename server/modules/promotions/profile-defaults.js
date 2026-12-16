import { pool } from '../../database/pool.js';
import { containsContact } from './validation.js';
import { promotionSummaryLength } from '../../promotion-word-limit.js';

function experienceLevel(months) {
  if (months == null) return '';
  if (months === 0) return 'none';
  if (months < 12) return 'under-1';
  if (months < 36) return '1-3';
  return months <= 60 ? '3-5' : 'over-5';
}

export async function readPromotionDefaults(userId) {
  const { rows: [profile] } = await pool.query(
    `SELECT full_name AS "displayName", headline, summary, whatsapp, education_level AS education,
       COALESCE(profile.country_code, profile.signup_country_code) AS "countryCode",
       COALESCE((SELECT months FROM job_seeker_work_experience WHERE user_id = profile.user_id), experience_months) AS months,
       CASE WHEN districts.code IS NOT NULL THEN json_build_object(
         'key', concat_ws(':', 'district', profile.country_code, profile.province_code, profile.city_code, profile.district_code),
         'name', concat_ws(', ', districts.name, cities.name, provinces.name)
       ) END AS domicile,
       ARRAY(SELECT skill_id FROM job_seeker_skills WHERE user_id = profile.user_id ORDER BY skill_id LIMIT 20) AS "skillIds",
       photo_version IS NOT NULL AS "hasProfilePhoto"
     FROM job_seeker_profiles AS profile
     LEFT JOIN districts ON (districts.country_code, districts.province_code, districts.city_code, districts.code) =
       (profile.country_code, profile.province_code, profile.city_code, profile.district_code)
     LEFT JOIN cities ON (cities.country_code, cities.province_code, cities.code) =
       (districts.country_code, districts.province_code, districts.city_code)
     LEFT JOIN provinces ON (provinces.country_code, provinces.code) = (cities.country_code, cities.province_code)
     WHERE profile.user_id = $1`, [userId]
  );
  if (!profile) return { suggestions: null, hasProfilePhoto: false };
  const { months, hasProfilePhoto, ...suggestions } = profile;
  // Profile text can contain contact data that is unsuitable for a public ad.
  for (const [name, limit] of [['displayName', 100], ['headline', 150], ['summary', promotionSummaryLength]]) {
    const value = suggestions[name];
    suggestions[name] = value.length <= limit && !containsContact(value) ? value : '';
  }
  suggestions.experience = experienceLevel(months);
  return { suggestions, hasProfilePhoto };
}
