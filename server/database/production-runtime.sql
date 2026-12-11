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

ALTER ROLE loker1_app IN DATABASE loker1 SET statement_timeout = '5s';
ALTER ROLE loker1_app IN DATABASE loker1 SET lock_timeout = '2s';
ALTER ROLE loker1_app IN DATABASE loker1 SET idle_in_transaction_session_timeout = '15s';

COMMIT;
