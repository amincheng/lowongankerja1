BEGIN;

ALTER TABLE candidate_promotions ADD COLUMN IF NOT EXISTS whatsapp_access_version uuid NOT NULL DEFAULT gen_random_uuid();

CREATE TABLE IF NOT EXISTS promotion_access_requests (
  id uuid PRIMARY KEY,
  promotion_code uuid NOT NULL REFERENCES candidate_promotions(code) ON DELETE CASCADE,
  company_id integer NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  employer_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scope text NOT NULL CHECK (scope IN ('details', 'whatsapp')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'denied', 'revoked')),
  whatsapp_version uuid,
  requested_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz,
  UNIQUE (promotion_code, company_id, employer_id, scope),
  CHECK ((scope = 'whatsapp') = (whatsapp_version IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS promotion_access_employer_idx ON promotion_access_requests (employer_id, requested_at DESC, id);
CREATE INDEX IF NOT EXISTS promotion_access_candidate_idx ON promotion_access_requests (promotion_code, requested_at DESC, id);

ALTER TABLE applications ADD COLUMN IF NOT EXISTS review_status text NOT NULL DEFAULT 'new'
  CHECK (review_status IN ('new', 'reviewing', 'shortlisted', 'interview', 'accepted', 'rejected'));
ALTER TABLE applications ADD COLUMN IF NOT EXISTS reviewed_at timestamptz;
ALTER TABLE applications ADD COLUMN IF NOT EXISTS reviewed_by integer REFERENCES users(id) ON DELETE SET NULL;

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'loker1_app') THEN
    GRANT SELECT, INSERT, UPDATE ON promotion_access_requests TO loker1_app;
    GRANT UPDATE (review_status, reviewed_at, reviewed_by) ON applications TO loker1_app;
  END IF;
END $$;

COMMIT;
