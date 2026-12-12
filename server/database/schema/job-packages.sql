BEGIN;

CREATE TABLE IF NOT EXISTS job_packages (
  code text PRIMARY KEY CHECK (code ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(code) <= 40),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  kind text NOT NULL CHECK (kind IN ('free', 'paid', 'premium')),
  active boolean NOT NULL DEFAULT false,
  price_rupiah integer NOT NULL DEFAULT 0 CHECK (price_rupiah >= 0),
  listing_days integer CHECK (listing_days BETWEEN 1 AND 365),
  premium_days integer CHECK (premium_days BETWEEN 1 AND 365),
  default_company_quota integer CHECK (default_company_quota BETWEEN 0 AND 10000),
  CHECK ((code = 'free') = (kind = 'free')),
  CHECK (kind = 'free' OR default_company_quota IS NULL),
  CHECK ((kind = 'premium') = (premium_days IS NOT NULL)),
  CHECK (kind = 'free' OR listing_days IS NOT NULL),
  CHECK (premium_days IS NULL OR premium_days <= listing_days)
);

DO $$
BEGIN
INSERT INTO schema_migrations (name) VALUES ('job_packages_seed_v1') ON CONFLICT DO NOTHING;
IF NOT FOUND THEN RETURN; END IF;

INSERT INTO job_packages (code, name, kind, active, listing_days, premium_days)
VALUES ('free', 'Listing Gratis', 'free', true, NULL, NULL),
       ('standard', 'Listing Berbayar', 'paid', false, 30, NULL),
       ('premium', 'Listing Premium', 'premium', false, 30, 14)
ON CONFLICT DO NOTHING;
END $$;

CREATE TABLE IF NOT EXISTS company_job_credits (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  company_id integer NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  package_code text NOT NULL REFERENCES job_packages(code),
  package_name text NOT NULL,
  source text NOT NULL CHECK (source IN ('complimentary', 'paid')),
  quantity integer CHECK (quantity BETWEEN 1 AND 10000),
  used integer NOT NULL DEFAULT 0 CHECK (used >= 0),
  valid_until timestamptz,
  listing_days integer,
  premium_days integer,
  payment_reference text,
  amount_rupiah integer,
  granted_by integer NOT NULL REFERENCES users(id),
  granted_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  CHECK (quantity IS NULL OR used <= quantity),
  CHECK ((source = 'paid' AND quantity IS NOT NULL AND payment_reference IS NOT NULL AND amount_rupiah IS NOT NULL AND amount_rupiah > 0)
      OR (source = 'complimentary' AND payment_reference IS NULL AND amount_rupiah IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS company_job_credits_reference_idx ON company_job_credits (lower(payment_reference))
  WHERE payment_reference IS NOT NULL;
CREATE INDEX IF NOT EXISTS company_job_credits_company_idx ON company_job_credits (company_id, id DESC);

ALTER TABLE jobs ADD COLUMN IF NOT EXISTS listing_expires_at timestamptz;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS premium_until timestamptz;

CREATE TABLE IF NOT EXISTS job_package_usage (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  company_id integer NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  job_id integer NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  package_code text NOT NULL REFERENCES job_packages(code),
  package_name text NOT NULL,
  credit_id integer REFERENCES company_job_credits(id),
  operation text NOT NULL CHECK (operation IN ('publish', 'renew', 'premium')),
  request_key uuid,
  used_by integer NOT NULL REFERENCES users(id),
  used_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS job_package_usage_request_idx
  ON job_package_usage (company_id, request_key) WHERE request_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS job_package_usage_company_idx ON job_package_usage (company_id, id DESC);
CREATE INDEX IF NOT EXISTS job_package_usage_default_idx ON job_package_usage (company_id) WHERE credit_id IS NULL;

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'loker1_app') THEN
    GRANT SELECT, INSERT, UPDATE ON job_packages TO loker1_app;
    GRANT DELETE ON job_packages TO loker1_app;
    GRANT SELECT, INSERT ON company_job_credits, job_package_usage TO loker1_app;
    GRANT UPDATE (used, revoked_at) ON company_job_credits TO loker1_app;
    GRANT UPDATE (listing_expires_at, premium_until) ON jobs TO loker1_app;
  END IF;
END $$;

COMMIT;
