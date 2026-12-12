import { validDate } from '../recruitment/rules.js';

function wibInstant(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(value) ||
      !validDate(value.slice(0, 10))) return null;
  return new Date(value + ':00+07:00').toISOString();
}

export function readSchedule({ startsAt = '', endsAt }, existing) {
  const start = startsAt === '' ? existing?.start ?? null : wibInstant(startsAt);
  const end = endsAt === undefined ? existing?.end ?? null : endsAt === '' ? null : wibInstant(endsAt);
  if ((startsAt !== '' && !start) || (endsAt !== undefined && endsAt !== '' && !end) ||
      (end && end <= (start ?? new Date().toISOString()))) return null;
  return { start, end };
}
