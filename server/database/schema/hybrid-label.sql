BEGIN;

DO $$
BEGIN
  INSERT INTO schema_migrations (name) VALUES ('hybrid_label_v1') ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN; END IF;

  UPDATE jobs SET arrangement = 'Hybrid' WHERE lower(arrangement) = 'hibrida';

  UPDATE article_translations
  SET title = regexp_replace(title, '\mhibrida\M', 'Hybrid', 'gi'),
      excerpt = regexp_replace(excerpt, '\mhibrida\M', 'Hybrid', 'gi'),
      body = regexp_replace(body::text, '\mhibrida\M', 'Hybrid', 'gi')::jsonb
  WHERE title ~* '\mhibrida\M' OR excerpt ~* '\mhibrida\M' OR body::text ~* '\mhibrida\M';
END $$;

COMMIT;
