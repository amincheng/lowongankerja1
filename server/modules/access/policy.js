export const companyPermissions = ['publish_jobs', 'view_applications', 'edit_company', 'manage_recruitment'];
export const supportPermissions = ['view_operations', 'view_companies', 'view_memberships', 'manage_job_publication', 'activate_users', 'post_employer_jobs', 'edit_job_listings', 'delete_job_listings', 'manage_promotions', 'manage_articles', 'write_own_articles'];

export function validPermissions(requested, allowed) {
  return Array.isArray(requested) && requested.length <= allowed.length &&
    requested.every(permission => allowed.includes(permission)) && new Set(requested).size === requested.length;
}

export function positiveId(raw) {
  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) return null;
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 && id <= 2147483647 ? id : null;
}
