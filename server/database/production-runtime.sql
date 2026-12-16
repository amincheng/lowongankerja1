\set ON_ERROR_STOP on
\getenv runtime_password DB_RUNTIME_PASSWORD

BEGIN;

SELECT 'CREATE ROLE loker1_app'
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'loker1_app')
\gexec

SET LOCAL password_encryption = 'scram-sha-256';
ALTER ROLE loker1_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS NOINHERIT
  PASSWORD :'runtime_password';

REVOKE CONNECT, TEMPORARY ON DATABASE loker1 FROM PUBLIC;
GRANT CONNECT ON DATABASE loker1 TO loker1_app;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO loker1_app;

GRANT SELECT ON
  applications, article_categories, article_category_translations, article_translations, articles,
  categories, cities, companies, company_locations, company_memberships, countries, districts, home_page_settings,
  job_locations, job_seeker_profiles, job_seeker_skills, job_work_location_tags, job_work_locations,
  jobs, location_tag_types, location_tags, maintenance_history, provinces, sessions, skills, subcategories, support_access, users
  TO loker1_app;

GRANT INSERT ON applications, job_work_location_tags, job_work_locations, jobs, sessions, users TO loker1_app;
GRANT INSERT, UPDATE ON
  cities, companies, company_locations, company_memberships, countries, districts,
  job_seeker_profiles, location_tags, provinces, support_access TO loker1_app;
GRANT INSERT, DELETE ON job_seeker_skills TO loker1_app;
GRANT DELETE ON company_memberships, sessions TO loker1_app;
GRANT UPDATE (page_title) ON home_page_settings, categories, subcategories TO loker1_app;
GRANT UPDATE (active) ON users TO loker1_app;
GRANT SELECT, INSERT ON job_required_skills, recruitment_conversations, recruitment_messages TO loker1_app;
GRANT SELECT, INSERT ON recruitment_chat_deletions TO loker1_app;
GRANT DELETE ON recruitment_messages TO loker1_app;
GRANT SELECT, INSERT, UPDATE ON region_groups TO loker1_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON job_search_synonym_groups TO loker1_app;
GRANT SELECT, INSERT, DELETE ON job_search_synonym_terms TO loker1_app;
GRANT USAGE ON SEQUENCE job_search_synonym_groups_id_seq TO loker1_app;
GRANT SELECT, INSERT, UPDATE ON skill_suggestions TO loker1_app;
GRANT USAGE ON SEQUENCE skill_suggestions_id_seq TO loker1_app;
GRANT SELECT, INSERT, DELETE ON region_group_cities TO loker1_app;
GRANT UPDATE (publication_status, publication_updated_at) ON jobs TO loker1_app;
GRANT UPDATE (activation_pending, email_activation_hash, email_activation_sent_at, email_verified_at, email_activation_promotion) ON users TO loker1_app;
GRANT SELECT, INSERT, UPDATE ON job_packages TO loker1_app;
GRANT DELETE ON job_packages TO loker1_app;
GRANT SELECT, INSERT ON company_job_credits, job_package_usage TO loker1_app;
GRANT UPDATE (used, revoked_at) ON company_job_credits TO loker1_app;
GRANT UPDATE (listing_expires_at, premium_until) ON jobs TO loker1_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON job_seeker_work_history TO loker1_app;
GRANT SELECT ON job_seeker_work_experience TO loker1_app;
GRANT SELECT, INSERT ON candidate_cv_files TO loker1_app;
GRANT UPDATE (is_current) ON candidate_cv_files TO loker1_app;
GRANT SELECT, INSERT, DELETE ON employer_setups TO loker1_app;
GRANT UPDATE (temporary_hash, expires_at) ON employer_setups TO loker1_app;
GRANT SELECT, INSERT ON staff_job_postings TO loker1_app;
GRANT UPDATE (notified_at, test_sent_at) ON staff_job_postings TO loker1_app;
GRANT UPDATE (password_hash) ON users TO loker1_app;
GRANT INSERT, DELETE ON categories, subcategories TO loker1_app;
GRANT UPDATE (name) ON categories, subcategories TO loker1_app;
GRANT INSERT, UPDATE, DELETE ON skills, article_categories, article_category_translations, location_tag_types TO loker1_app;
GRANT DELETE ON countries, provinces, cities, districts, location_tags, region_groups TO loker1_app;
GRANT SELECT, INSERT ON job_premium_requests TO loker1_app;
GRANT UPDATE (status, reviewed_by, reviewed_at) ON job_premium_requests TO loker1_app;
GRANT UPDATE (title, category, subcategory_id, location, employment_type, arrangement, salary, description,
  content_blocks, listing_starts_at, content_revision, system_apply, chat_enabled, whatsapp, application_email,
  required_gender, min_age, max_age, min_education, min_experience_months) ON jobs TO loker1_app;
GRANT UPDATE (opening, requirements_text, company_profile, application_instructions) ON staff_job_postings TO loker1_app;
GRANT UPDATE (address) ON job_work_locations TO loker1_app;
GRANT DELETE ON job_work_locations, job_work_location_tags, job_locations, job_required_skills TO loker1_app;
GRANT SELECT, INSERT, DELETE ON job_additional_subcategories, location_tag_regions TO loker1_app;
GRANT SELECT, INSERT, UPDATE ON site_copy, candidate_promotions TO loker1_app;
GRANT SELECT, UPDATE ON promotion_settings TO loker1_app;
GRANT USAGE, SELECT ON SEQUENCE candidate_promotions_id_seq TO loker1_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON promotion_whatsapp_challenges TO loker1_app;
GRANT SELECT, INSERT, DELETE ON promotion_otp_requests, promotion_contact_reveals TO loker1_app;
GRANT SELECT, INSERT, UPDATE ON promotion_access_requests TO loker1_app;
GRANT UPDATE (review_status, reviewed_at, reviewed_by, marked_suitable) ON applications TO loker1_app;
GRANT UPDATE (address, email, local_logo) ON companies TO loker1_app;
GRANT SELECT, INSERT, DELETE ON company_candidate_shortlist TO loker1_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON employment_types TO loker1_app;
GRANT UPDATE (deleted_at, deleted_by) ON jobs TO loker1_app;
GRANT UPDATE (archived_at, chat_suspended_at) ON users TO loker1_app;
GRANT INSERT ON database_backup_downloads TO loker1_app;
GRANT SELECT, INSERT, UPDATE ON email_settings TO loker1_app;
GRANT EXECUTE ON FUNCTION public.purge_user_account(integer, integer, text) TO loker1_app;
GRANT SELECT, DELETE ON account_storage_cleanup TO loker1_app;
GRANT UPDATE (retry_at) ON account_storage_cleanup TO loker1_app;
GRANT DELETE ON companies TO loker1_app;

ALTER ROLE loker1_app IN DATABASE loker1 SET statement_timeout = '5s';
ALTER ROLE loker1_app IN DATABASE loker1 SET lock_timeout = '2s';
ALTER ROLE loker1_app IN DATABASE loker1 SET idle_in_transaction_session_timeout = '15s';

COMMIT;
