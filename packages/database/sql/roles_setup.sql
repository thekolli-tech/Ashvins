-- =============================================================================
-- G-Health Database Roles Setup (TEMPLATE — DO NOT COMMIT PASSWORDS)
-- Run as a privileged DB admin (e.g., Neon console superuser) BEFORE migrations.
-- Replace <SET_STRONG_PASSWORD_IN_SECRET_MANAGER> outside of source control.
-- =============================================================================

-- 1. Migration Owner Role (used ONLY in CI / migration runner, NEVER in API runtime)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ghealth_migrator') THEN
    CREATE ROLE ghealth_migrator WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  END IF;
END
$$;

-- 2. Runtime Application Role (least privilege, MUST NOT own tables, MUST NOT have BYPASSRLS)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ghealth_app') THEN
    CREATE ROLE ghealth_app WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  END IF;
END
$$;

-- 3. Read-Only Audit Role (restricted to approved audit tables)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ghealth_audit_reader') THEN
    CREATE ROLE ghealth_audit_reader WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  END IF;
END
$$;

-- Schema privileges
GRANT USAGE, CREATE ON SCHEMA public TO ghealth_migrator;
GRANT USAGE ON SCHEMA public TO ghealth_app;
GRANT USAGE ON SCHEMA public TO ghealth_audit_reader;

-- Runtime least-privilege grants (run AFTER migrations apply)
GRANT SELECT, INSERT, UPDATE, DELETE ON
  users,
  user_roles,
  patient_profiles,
  guardian_links,
  partners,
  partner_members,
  medicine_plans,
  refill_requests,
  stock_records,
  appointments,
  health_documents,
  care_alerts,
  consent_grants,
  reminder_occurrences,
  notification_deliveries,
  care_notes,
  daily_checkins,
  support_tickets,
  app_devices
TO ghealth_app;

-- Append-only ledger tables: runtime role can INSERT & SELECT only — NO UPDATE, NO DELETE!
GRANT SELECT, INSERT ON audit_events TO ghealth_app;
REVOKE UPDATE, DELETE, TRUNCATE ON audit_events FROM ghealth_app;

GRANT SELECT, INSERT ON consent_events TO ghealth_app;
REVOKE UPDATE, DELETE, TRUNCATE ON consent_events FROM ghealth_app;

-- Read-only audit role: approved audit tables only
GRANT SELECT ON audit_events, consent_events TO ghealth_audit_reader;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON audit_events, consent_events FROM ghealth_audit_reader;
