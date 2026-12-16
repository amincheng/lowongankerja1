BEGIN;

ALTER TABLE promotion_settings ADD COLUMN IF NOT EXISTS whatsapp_phone text
  CHECK (whatsapp_phone IS NULL OR (whatsapp_phone ~ '^\+628[0-9]{8,11}$' AND whatsapp_phone IS DISTINCT FROM wallet_phone));
ALTER TABLE candidate_promotions ADD COLUMN IF NOT EXISTS payment_whatsapp_phone text
  CHECK (payment_whatsapp_phone IS NULL OR (payment_whatsapp_phone ~ '^\+628[0-9]{8,11}$'
    AND payment_whatsapp_phone IS DISTINCT FROM payment_phone));

COMMIT;
