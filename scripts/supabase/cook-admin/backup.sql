-- Lets the weekly backup login read the Cook Islands records (read-only).
-- The two tables that hold sign-in keys are left out on purpose.
BEGIN;
GRANT USAGE ON SCHEMA cook, cook_app, cook_intake, cook_archive, cook_audit TO fiji_backup_reader;
GRANT SELECT ON ALL TABLES IN SCHEMA cook, cook_app, cook_intake, cook_archive, cook_audit TO fiji_backup_reader;
GRANT SELECT ON ALL SEQUENCES IN SCHEMA cook, cook_app, cook_intake, cook_archive, cook_audit TO fiji_backup_reader;
REVOKE ALL ON cook_app.admin_key, cook_app.setting FROM fiji_backup_reader;
ALTER DEFAULT PRIVILEGES IN SCHEMA cook, cook_intake, cook_archive, cook_audit GRANT SELECT ON TABLES TO fiji_backup_reader;
ALTER DEFAULT PRIVILEGES IN SCHEMA cook, cook_app, cook_intake, cook_archive, cook_audit GRANT SELECT ON SEQUENCES TO fiji_backup_reader;
COMMIT;
