BEGIN;

ALTER TABLE users ADD COLUMN IF NOT EXISTS active boolean NOT NULL DEFAULT true;

DO $$
BEGIN
  IF EXISTS (
    SELECT FROM pg_constraint WHERE conname = 'company_memberships_permissions_check'
      AND conrelid = 'company_memberships'::regclass
      AND position('manage_recruitment' IN pg_get_constraintdef(oid)) = 0
  ) THEN
    ALTER TABLE company_memberships DROP CONSTRAINT company_memberships_permissions_check;
    ALTER TABLE company_memberships ADD CONSTRAINT company_memberships_permissions_check
      CHECK (permissions <@ ARRAY['publish_jobs', 'view_applications', 'edit_company', 'manage_recruitment']::text[]);
  END IF;
END $$;

ALTER TABLE job_seeker_profiles
  ADD COLUMN IF NOT EXISTS gender text CHECK (gender IN ('male', 'female')),
  ADD COLUMN IF NOT EXISTS birthday date,
  ADD COLUMN IF NOT EXISTS education smallint CHECK (education BETWEEN 1 AND 6),
  ADD COLUMN IF NOT EXISTS discoverable boolean NOT NULL DEFAULT false;

ALTER TABLE jobs
  ADD COLUMN IF NOT EXISTS system_apply boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS chat_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS whatsapp text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS application_email text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS required_gender text CHECK (required_gender IN ('male', 'female')),
  ADD COLUMN IF NOT EXISTS min_age smallint CHECK (min_age BETWEEN 15 AND 100),
  ADD COLUMN IF NOT EXISTS max_age smallint CHECK (max_age BETWEEN 15 AND 100),
  ADD COLUMN IF NOT EXISTS min_education smallint CHECK (min_education BETWEEN 1 AND 6);

CREATE TABLE IF NOT EXISTS job_required_skills (
  job_id integer NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  skill_id integer NOT NULL REFERENCES skills(id),
  PRIMARY KEY (job_id, skill_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS job_work_locations_job_id_key ON job_work_locations (job_id, id);

ALTER TABLE applications
  ADD COLUMN IF NOT EXISTS applicant_id integer REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS work_location_id integer,
  ADD COLUMN IF NOT EXISTS candidate_gender text,
  ADD COLUMN IF NOT EXISTS candidate_age smallint,
  ADD COLUMN IF NOT EXISTS candidate_education smallint,
  ADD COLUMN IF NOT EXISTS candidate_skills integer[] NOT NULL DEFAULT '{}';

DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_constraint WHERE conname = 'applications_work_location_fk' AND conrelid = 'applications'::regclass) THEN
    ALTER TABLE applications ADD CONSTRAINT applications_work_location_fk
      FOREIGN KEY (job_id, work_location_id) REFERENCES job_work_locations(job_id, id) ON DELETE SET NULL (work_location_id);
  END IF;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS applications_applicant_job_idx ON applications (applicant_id, job_id);
CREATE INDEX IF NOT EXISTS applications_job_recent_idx ON applications (job_id, id DESC);

CREATE TABLE IF NOT EXISTS recruitment_conversations (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  company_id integer NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  seeker_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  job_id integer,
  created_by integer NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (job_id, company_id) REFERENCES jobs(id, company_id) ON DELETE CASCADE,
  UNIQUE NULLS NOT DISTINCT (company_id, seeker_id, job_id)
);

CREATE INDEX IF NOT EXISTS recruitment_conversations_seeker_idx ON recruitment_conversations(seeker_id, id DESC);

CREATE TABLE IF NOT EXISTS recruitment_messages (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  conversation_id integer NOT NULL REFERENCES recruitment_conversations(id) ON DELETE CASCADE,
  sender_id integer NOT NULL REFERENCES users(id),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS recruitment_messages_thread_idx ON recruitment_messages(conversation_id, id DESC);
CREATE INDEX IF NOT EXISTS recruitment_messages_created_idx ON recruitment_messages(created_at);
CREATE INDEX IF NOT EXISTS recruitment_messages_sender_idx ON recruitment_messages(sender_id, created_at);

CREATE TABLE IF NOT EXISTS recruitment_chat_deletions (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  admin_id integer NOT NULL REFERENCES users(id),
  user_ids integer[],
  through_date date NOT NULL,
  deleted_count integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'loker1_app') THEN
    GRANT UPDATE (active) ON users TO loker1_app;
    GRANT SELECT, INSERT ON job_required_skills, recruitment_conversations, recruitment_messages TO loker1_app;
    GRANT SELECT, INSERT ON recruitment_chat_deletions TO loker1_app;
    GRANT DELETE ON recruitment_messages TO loker1_app;
  END IF;
END $$;

COMMIT;
