export const validId = value => Number.isInteger(value) && value > 0 && value <= 2147483647;
export const recruiterMembership = "membership.status = 'active' AND (membership.role = 'owner' OR 'manage_recruitment' = ANY(membership.permissions))";
export const validGender = value => ['male', 'female'].includes(value);
export const validEducation = value => Number.isInteger(value) && value >= 1 && value <= 6;
export const validEmail = value => typeof value === 'string' && value.length <= 254 &&
  /^[^\s@\u0000]+@[^\s@\u0000]+\.[^\s@\u0000]+$/.test(value);
export const validDate = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false;
  const date = new Date(value);
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
};

const validAge = value => Number.isInteger(value) && value >= 15 && value <= 100;

export function recruitmentOptions(input = {}) {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) return null;
  const {
    systemApply = true, chatEnabled = false, whatsapp = '', applicationEmail = '',
    gender = null, minAge = null, maxAge = null, education = null, experience = null, skillIds = []
  } = input;
  if (typeof systemApply !== 'boolean' || typeof chatEnabled !== 'boolean' ||
      typeof whatsapp !== 'string' || (whatsapp && !/^[1-9]\d{7,14}$/.test(whatsapp)) ||
      (applicationEmail !== '' && !validEmail(applicationEmail)) ||
      (!systemApply && !chatEnabled && !whatsapp && !applicationEmail) ||
      (gender !== null && !validGender(gender)) ||
      (education !== null && !validEducation(education)) ||
      (experience !== null && (!Number.isInteger(experience) || experience < 0 || experience > 960)) ||
      (minAge !== null && !validAge(minAge)) || (maxAge !== null && !validAge(maxAge)) ||
      (minAge !== null && maxAge !== null && minAge > maxAge) ||
      !Array.isArray(skillIds) || skillIds.length > 30 || skillIds.some(id => !validId(id)) ||
      new Set(skillIds).size !== skillIds.length) return null;
  return { systemApply, chatEnabled, whatsapp, applicationEmail, gender, minAge, maxAge, education, experience, skillIds };
}
