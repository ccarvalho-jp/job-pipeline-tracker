-- Creates the isolated database used by the integration tests and Playwright.
-- Runs only on the first initialization of the Postgres volume.
SELECT 'CREATE DATABASE jobtracker_test'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'jobtracker_test')\gexec
