BEGIN;

CREATE TABLE IF NOT EXISTS account_storage_cleanup (
  bucket_kind text NOT NULL CHECK (bucket_kind IN ('media', 'documents')),
  object_key text NOT NULL,
  retry_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (bucket_kind, object_key)
);

DO $$
BEGIN
  INSERT INTO schema_migrations (name) VALUES ('account_deletion_detach_company_history_v1') ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN; END IF;

  ALTER TABLE company_job_credits ALTER COLUMN granted_by DROP NOT NULL,
    DROP CONSTRAINT company_job_credits_granted_by_fkey,
    ADD CONSTRAINT company_job_credits_granted_by_fkey FOREIGN KEY (granted_by) REFERENCES users(id) ON DELETE SET NULL;
  ALTER TABLE job_package_usage ALTER COLUMN used_by DROP NOT NULL,
    DROP CONSTRAINT job_package_usage_used_by_fkey,
    ADD CONSTRAINT job_package_usage_used_by_fkey FOREIGN KEY (used_by) REFERENCES users(id) ON DELETE SET NULL;
  ALTER TABLE staff_job_postings ALTER COLUMN employer_id DROP NOT NULL,
    DROP CONSTRAINT staff_job_postings_employer_id_fkey,
    ADD CONSTRAINT staff_job_postings_employer_id_fkey FOREIGN KEY (employer_id) REFERENCES users(id) ON DELETE SET NULL;
END $$;

CREATE OR REPLACE FUNCTION public.purge_user_account(actor integer, target integer, confirm_email text)
RETURNS TABLE (outcome text, files_queued integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE
  target_email text;
  owned_companies integer[];
  removed_companies integer[];
  removed_jobs integer[];
  queued integer;
BEGIN
  PERFORM pg_advisory_xact_lock(138214, 3);
  PERFORM id FROM users WHERE id = actor AND role = 'super_admin' AND active AND archived_at IS NULL FOR SHARE;
  IF NOT FOUND OR actor = target THEN RETURN QUERY SELECT 'forbidden'::text, 0; RETURN; END IF;

  SELECT email INTO target_email FROM users WHERE id = target FOR UPDATE;
  IF NOT FOUND THEN RETURN QUERY SELECT 'not-found'::text, 0; RETURN; END IF;
  IF confirm_email IS DISTINCT FROM target_email THEN RETURN QUERY SELECT 'mismatch'::text, 0; RETURN; END IF;

  SELECT ARRAY(SELECT id FROM companies c WHERE c.created_by = target
    OR EXISTS (SELECT FROM company_memberships m WHERE m.company_id = c.id AND m.user_id = target AND m.role = 'owner')
    ORDER BY id) INTO owned_companies;
  PERFORM id FROM companies WHERE id = ANY(owned_companies) ORDER BY id FOR UPDATE;
  PERFORM company_id FROM company_memberships WHERE company_id = ANY(owned_companies) FOR UPDATE;

  IF EXISTS (
    SELECT FROM unnest(owned_companies) company(id)
    WHERE EXISTS (SELECT FROM company_memberships m WHERE m.company_id=company.id AND m.user_id <> target)
      AND NOT EXISTS (
        SELECT FROM company_memberships m JOIN users u ON u.id=m.user_id
        WHERE m.company_id=company.id AND m.user_id <> target AND m.role='owner' AND m.status='active'
          AND u.active AND u.archived_at IS NULL
      )
  ) THEN RETURN QUERY SELECT 'needs-owner'::text, 0; RETURN; END IF;

  SELECT ARRAY(SELECT id FROM unnest(owned_companies) company(id)
    WHERE NOT EXISTS (SELECT FROM company_memberships m WHERE m.company_id=company.id AND m.user_id <> target))
    INTO removed_companies;
  SELECT ARRAY(SELECT id FROM jobs WHERE company_id = ANY(removed_companies)
    OR (company_id IS NULL AND employer_id = target)) INTO removed_jobs;

  INSERT INTO account_storage_cleanup (bucket_kind, object_key)
  SELECT 'documents', object_key FROM candidate_cv_files WHERE user_id=target
  UNION ALL
  SELECT 'media', 'candidate-profiles/' || target || '/' || photo_version || '.webp'
    FROM job_seeker_profiles WHERE user_id=target AND photo_version IS NOT NULL AND local_photo IS NULL
  UNION ALL
  SELECT 'media', 'candidate-promotions/' || code || '/' || photo_version || '.webp'
    FROM candidate_promotions WHERE user_id=target AND photo_version IS NOT NULL AND local_photo IS NULL
  UNION ALL
  SELECT 'media', 'companies/' || id || '/logo/' || logo_version
    FROM companies WHERE id=ANY(removed_companies) AND logo_version IS NOT NULL AND local_logo IS NULL
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS queued = ROW_COUNT;

  DELETE FROM applications WHERE applicant_id=target OR (applicant_id IS NULL AND lower(email)=target_email)
    OR job_id=ANY(removed_jobs);
  DELETE FROM job_premium_requests WHERE requested_by=target OR job_id=ANY(removed_jobs);
  UPDATE job_premium_requests SET reviewed_by=NULL WHERE reviewed_by=target;
  DELETE FROM recruitment_messages WHERE sender_id=target;
  DELETE FROM recruitment_conversations WHERE created_by=target OR seeker_id=target;
  DELETE FROM recruitment_chat_deletions WHERE admin_id=target;
  UPDATE recruitment_chat_deletions SET user_ids=array_remove(user_ids,target) WHERE target=ANY(user_ids);
  DELETE FROM database_backup_downloads WHERE admin_id=target;
  DELETE FROM jobs WHERE id=ANY(removed_jobs);
  UPDATE jobs SET application_email='' WHERE employer_id=target AND lower(btrim(application_email))=target_email;
  UPDATE companies SET email='' WHERE id=ANY(owned_companies) AND lower(btrim(email))=target_email;
  UPDATE jobs j SET employer_id=(
    SELECT min(m.user_id) FROM company_memberships m JOIN users u ON u.id=m.user_id
    WHERE m.company_id=j.company_id AND m.role='owner' AND m.status='active'
      AND m.user_id<>target AND u.active AND u.archived_at IS NULL
  ) WHERE j.employer_id=target;
  UPDATE jobs SET deleted_by=NULL WHERE deleted_by=target;
  DELETE FROM companies WHERE id=ANY(removed_companies);
  DELETE FROM users WHERE id=target;
  RETURN QUERY SELECT 'deleted'::text, queued;
END $$;

REVOKE ALL ON FUNCTION public.purge_user_account(integer, integer, text) FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='loker1_app') THEN
    GRANT EXECUTE ON FUNCTION public.purge_user_account(integer, integer, text) TO loker1_app;
    GRANT SELECT, DELETE ON account_storage_cleanup TO loker1_app;
    GRANT UPDATE (retry_at) ON account_storage_cleanup TO loker1_app;
  END IF;
END $$;

COMMIT;
