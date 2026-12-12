BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS jobs_id_category_idx ON jobs (id, category);

CREATE TABLE IF NOT EXISTS job_additional_subcategories (
  job_id integer NOT NULL,
  category text NOT NULL,
  subcategory_id integer NOT NULL,
  position smallint NOT NULL CHECK (position IN (2, 3)),
  PRIMARY KEY (job_id, position),
  UNIQUE (job_id, subcategory_id),
  FOREIGN KEY (job_id, category) REFERENCES jobs(id, category) ON UPDATE CASCADE ON DELETE CASCADE,
  FOREIGN KEY (category, subcategory_id) REFERENCES subcategories(category, id) ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS job_additional_subcategories_subcategory_idx
  ON job_additional_subcategories (subcategory_id, job_id);

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'loker1_app') THEN
    GRANT SELECT, INSERT, DELETE ON job_additional_subcategories TO loker1_app;
  END IF;
END $$;

COMMIT;
