export const promotionHasContact = `(promotion.chat_allowed OR promotion.contact_email IS NOT NULL
  OR (promotion.whatsapp_visible AND NULLIF(promotion.whatsapp_number, '') IS NOT NULL))`;

export const promotionReadyToShow = `promotion.published_at IS NOT NULL AND promotion.expires_at > now()
  AND (promotion.payment_requested_at IS NULL OR promotion.paid_at IS NOT NULL)
  AND promotion.hired_at IS NULL AND promotion.moderated_at IS NULL
  AND ${promotionHasContact}`;

export const promotionVisible = promotionReadyToShow + ' AND promotion.review_version IS NULL';

export const activeCandidate = `users.role = 'job_seeker' AND users.active`;

export const validPromotionCode = value => typeof value === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
