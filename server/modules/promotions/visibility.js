export const promotionVisible = `promotion.published_at IS NOT NULL AND promotion.expires_at > now()
  AND (promotion.payment_requested_at IS NULL OR promotion.paid_at IS NOT NULL)
  AND promotion.hired_at IS NULL AND promotion.moderated_at IS NULL
  AND promotion.verified_whatsapp = promotion.whatsapp_number`;

export const activeCandidate = `users.role = 'job_seeker' AND users.active`;

export const validPromotionCode = value => typeof value === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
