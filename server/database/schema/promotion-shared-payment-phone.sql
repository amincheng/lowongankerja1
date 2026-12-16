BEGIN;

DO $$
DECLARE
  old_check record;
BEGIN
  INSERT INTO schema_migrations (name) VALUES ('promotion_shared_payment_phone_v1') ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN; END IF;

  FOR old_check IN
    SELECT conrelid::regclass AS table_name, conname FROM pg_constraint
    WHERE contype = 'c' AND (
      (conrelid = 'promotion_settings'::regclass AND pg_get_constraintdef(oid) LIKE '%whatsapp_phone IS DISTINCT FROM wallet_phone%')
      OR (conrelid = 'candidate_promotions'::regclass AND pg_get_constraintdef(oid) LIKE '%payment_whatsapp_phone IS DISTINCT FROM payment_phone%')
    )
  LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', old_check.table_name, old_check.conname);
  END LOOP;

  ALTER TABLE promotion_settings ADD CONSTRAINT promotion_settings_whatsapp_phone_format
    CHECK (whatsapp_phone ~ '^\+628[0-9]{8,11}$');
  ALTER TABLE candidate_promotions ADD CONSTRAINT candidate_promotions_payment_whatsapp_phone_format
    CHECK (payment_whatsapp_phone ~ '^\+628[0-9]{8,11}$');
END $$;

COMMIT;
