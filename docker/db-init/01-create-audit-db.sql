-- Runs once, only when the postgres volume is created for the first time.
-- POSTGRES_DB already creates "tasks"; the audit service needs its own database.
CREATE DATABASE audit;

-- Separate databases for `pnpm test` (the test setup only accepts *_test names)
CREATE DATABASE tasks_test;
CREATE DATABASE audit_test;
