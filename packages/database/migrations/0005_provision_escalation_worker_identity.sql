-- =============================================================================
-- G-Health / JIYA ONE — Migration 0005: Provision Dedicated Non-Login
-- ESCALATION_WORKER Identity (satisfies audit_events.actor_id -> users.id FK)
-- Strictly additive. Preserves all existing users, roles, and RLS policies.
-- =============================================================================

-- 1. Additively widen user_roles_role_chk to allow 'ESCALATION_WORKER'
ALTER TABLE user_roles DROP CONSTRAINT IF EXISTS user_roles_role_chk;
ALTER TABLE user_roles ADD CONSTRAINT user_roles_role_chk CHECK (
  role IN (
    'PATIENT',
    'GUARDIAN',
    'PHARMACIST',
    'DOCTOR',
    'CLINIC_STAFF',
    'HOSPITAL_STAFF',
    'LAB_STAFF',
    'ADMIN',
    'SUPPORT_AGENT',
    'ESCALATION_WORKER'
  )
);

-- 2. Provision exactly one dedicated non-login service user row.
-- phone uses a non-E.164 reserved sentinel ('system-escalation-worker') because
-- users.phone is NOT NULL and Firebase Phone Auth cannot authenticate it.
INSERT INTO users (firebase_uid, full_name, email, phone, status)
VALUES (
  'internal-escalation-worker',
  'Internal Escalation Worker',
  NULL,
  'system-escalation-worker',
  'active'
)
ON CONFLICT (firebase_uid) DO NOTHING;

-- 3. Grant ONLY the least-privilege ESCALATION_WORKER role (no PATIENT/GUARDIAN/ADMIN).
INSERT INTO user_roles (user_id, role, status)
SELECT id, 'ESCALATION_WORKER', 'active'
FROM users
WHERE firebase_uid = 'internal-escalation-worker'
ON CONFLICT (user_id, role) DO NOTHING;
