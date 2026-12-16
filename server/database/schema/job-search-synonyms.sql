BEGIN;

CREATE TABLE IF NOT EXISTS job_search_synonym_groups (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  active boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS job_search_synonym_terms (
  term text PRIMARY KEY CHECK (char_length(term) BETWEEN 1 AND 80),
  group_id integer NOT NULL REFERENCES job_search_synonym_groups(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS job_search_synonym_terms_group_idx ON job_search_synonym_terms (group_id);

DO $$
DECLARE
  synonyms text[];
  synonym_group integer;
BEGIN
  INSERT INTO schema_migrations (name) VALUES ('job_search_synonyms_v1') ON CONFLICT DO NOTHING;
  IF FOUND THEN
    FOR synonyms IN SELECT terms FROM (VALUES
      (ARRAY['akuntansi', 'accounting']),
      (ARRAY['gudang', 'warehouse']),
      (ARRAY['kasir', 'cashier']),
      (ARRAY['resepsionis', 'receptionist']),
      (ARRAY['staf', 'staff'])
    ) AS seed(terms) LOOP
      INSERT INTO job_search_synonym_groups DEFAULT VALUES RETURNING id INTO synonym_group;
      INSERT INTO job_search_synonym_terms (term, group_id)
      SELECT unnest(synonyms), synonym_group;
    END LOOP;
  END IF;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'loker1_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON job_search_synonym_groups TO loker1_app;
    GRANT SELECT, INSERT, DELETE ON job_search_synonym_terms TO loker1_app;
    GRANT USAGE ON SEQUENCE job_search_synonym_groups_id_seq TO loker1_app;
  END IF;
END $$;

COMMIT;
