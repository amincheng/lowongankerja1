BEGIN;

ALTER TABLE jobs ADD COLUMN IF NOT EXISTS listing_starts_at timestamptz;
UPDATE jobs SET listing_starts_at = posted_at WHERE listing_starts_at IS NULL;
ALTER TABLE jobs ALTER COLUMN listing_starts_at SET DEFAULT now();
ALTER TABLE jobs ALTER COLUMN listing_starts_at SET NOT NULL;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS content_revision integer NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS job_premium_requests (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  job_id integer NOT NULL REFERENCES jobs(id),
  requested_by integer NOT NULL REFERENCES users(id),
  requested_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by integer REFERENCES users(id),
  reviewed_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS job_premium_requests_pending_idx
  ON job_premium_requests (job_id) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS job_premium_requests_job_recent_idx ON job_premium_requests (job_id, id DESC);

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'loker1_app') THEN
    GRANT SELECT, INSERT ON job_premium_requests TO loker1_app;
    GRANT UPDATE (status, reviewed_by, reviewed_at) ON job_premium_requests TO loker1_app;
    GRANT UPDATE (title, category, subcategory_id, location, employment_type, arrangement, salary, description,
      content_blocks, listing_starts_at, content_revision, system_apply, chat_enabled, whatsapp, application_email,
      required_gender, min_age, max_age, min_education, min_experience_months) ON jobs TO loker1_app;
    GRANT UPDATE (opening, requirements_text, company_profile, application_instructions) ON staff_job_postings TO loker1_app;
    GRANT UPDATE (address) ON job_work_locations TO loker1_app;
    GRANT DELETE ON job_work_locations, job_work_location_tags, job_locations, job_required_skills TO loker1_app;
  END IF;
END $$;

COMMIT;
