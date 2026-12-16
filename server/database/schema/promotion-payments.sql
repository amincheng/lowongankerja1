BEGIN;

CREATE TABLE IF NOT EXISTS promotion_settings (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  wallet_phone text CHECK (wallet_phone ~ '^\+628[0-9]{8,11}$'),
  price_rupiah integer NOT NULL DEFAULT 0 CHECK (price_rupiah BETWEEN 0 AND 1000000000),
  free_limit integer NOT NULL DEFAULT 1 CHECK (free_limit BETWEEN 0 AND 100),
  paid_days integer NOT NULL DEFAULT 30 CHECK (paid_days BETWEEN 1 AND 1825)
);
INSERT INTO promotion_settings DEFAULT VALUES ON CONFLICT DO NOTHING;

ALTER TABLE candidate_promotions
  ADD COLUMN IF NOT EXISTS id integer GENERATED ALWAYS AS IDENTITY,
  ADD COLUMN IF NOT EXISTS created_at timestamptz,
  ADD COLUMN IF NOT EXISTS listing_starts_at timestamptz,
  ADD COLUMN IF NOT EXISTS payment_requested_at timestamptz,
  ADD COLUMN IF NOT EXISTS payment_amount integer,
  ADD COLUMN IF NOT EXISTS payment_phone text,
  ADD COLUMN IF NOT EXISTS payment_days integer,
  ADD COLUMN IF NOT EXISTS payment_reference text,
  ADD COLUMN IF NOT EXISTS paid_at timestamptz,
  ADD COLUMN IF NOT EXISTS paid_by integer REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE candidate_promotions ALTER COLUMN created_at SET DEFAULT now();

DO $$
BEGIN
  INSERT INTO schema_migrations (name) VALUES ('promotion_payments_v1') ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN; END IF;
  ALTER TABLE candidate_promotions DROP CONSTRAINT candidate_promotions_pkey;
  ALTER TABLE candidate_promotions ADD PRIMARY KEY (id);
  UPDATE candidate_promotions SET created_at = COALESCE(LEAST(published_at, updated_at), updated_at),
    listing_starts_at = published_at,
    expires_at = CASE WHEN published_at IS NOT NULL THEN published_at + interval '20 years' ELSE expires_at END;
END $$;
ALTER TABLE candidate_promotions ALTER COLUMN created_at SET NOT NULL;
CREATE INDEX IF NOT EXISTS candidate_promotions_owner_idx ON candidate_promotions (user_id, id DESC);
CREATE UNIQUE INDEX IF NOT EXISTS candidate_promotions_payment_reference_idx
  ON candidate_promotions (lower(payment_reference)) WHERE payment_reference IS NOT NULL;
ALTER TABLE promotion_whatsapp_challenges ADD COLUMN IF NOT EXISTS promotion_code uuid REFERENCES candidate_promotions(code) ON DELETE CASCADE;

ALTER TABLE users ADD COLUMN IF NOT EXISTS registered_at timestamptz, ADD COLUMN IF NOT EXISTS activated_at timestamptz;
ALTER TABLE users ALTER COLUMN registered_at SET DEFAULT now();
CREATE INDEX IF NOT EXISTS users_registration_order_idx ON users (registered_at DESC NULLS LAST, id DESC);

CREATE OR REPLACE FUNCTION record_account_activation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.active AND NEW.activated_at IS NULL THEN
    IF TG_OP = 'INSERT' THEN NEW.activated_at := now();
    ELSIF NOT OLD.active THEN NEW.activated_at := now();
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS record_account_activation ON users;
CREATE TRIGGER record_account_activation BEFORE INSERT OR UPDATE OF active ON users
  FOR EACH ROW EXECUTE FUNCTION record_account_activation();

CREATE OR REPLACE FUNCTION set_default_job_expiry() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.listing_expires_at IS NULL THEN
    NEW.listing_expires_at := NEW.listing_starts_at + interval '5 years';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS set_default_job_expiry ON jobs;
CREATE TRIGGER set_default_job_expiry BEFORE INSERT OR UPDATE OF listing_starts_at, listing_expires_at ON jobs
  FOR EACH ROW EXECUTE FUNCTION set_default_job_expiry();
UPDATE jobs SET listing_expires_at = listing_starts_at + interval '5 years' WHERE listing_expires_at IS NULL;

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'loker1_app') THEN
    GRANT SELECT, UPDATE ON promotion_settings TO loker1_app;
    GRANT USAGE, SELECT ON SEQUENCE candidate_promotions_id_seq TO loker1_app;
  END IF;
END $$;

COMMIT;
