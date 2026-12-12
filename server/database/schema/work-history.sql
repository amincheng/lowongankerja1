BEGIN;

ALTER TABLE job_seeker_profiles ADD COLUMN IF NOT EXISTS share_work_history boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS job_seeker_work_history (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id integer NOT NULL REFERENCES job_seeker_profiles(user_id) ON DELETE CASCADE,
  company text NOT NULL CHECK (char_length(company) BETWEEN 1 AND 120),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  start_month date NOT NULL CHECK (EXTRACT(DAY FROM start_month) = 1),
  end_month date CHECK (EXTRACT(DAY FROM end_month) = 1 AND end_month >= start_month),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 1500)
);
CREATE INDEX IF NOT EXISTS job_seeker_work_history_profile_idx
  ON job_seeker_work_history (user_id, start_month DESC, id DESC);

CREATE OR REPLACE VIEW job_seeker_work_experience AS
SELECT grouped.user_id, LEAST(960, sum(upper(period) - lower(period)))::integer AS months
FROM (
  SELECT user_id, range_agg(int4range(
    EXTRACT(YEAR FROM start_month)::integer * 12 + EXTRACT(MONTH FROM start_month)::integer,
    EXTRACT(YEAR FROM COALESCE(end_month, today.month))::integer * 12 +
      EXTRACT(MONTH FROM COALESCE(end_month, today.month))::integer + 1
  )) AS periods
  FROM job_seeker_work_history
  CROSS JOIN (SELECT (now() AT TIME ZONE 'Asia/Jakarta')::date AS month) AS today
  GROUP BY user_id
) AS grouped
CROSS JOIN LATERAL unnest(grouped.periods) AS merged(period)
GROUP BY grouped.user_id;

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'loker1_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON job_seeker_work_history TO loker1_app;
    GRANT SELECT ON job_seeker_work_experience TO loker1_app;
  END IF;
END $$;

COMMIT;
