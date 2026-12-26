-- =============================================================================
-- G-Health Phase 1 Migration 0002: Prompt 03 Identity, Invitation & Device Fields
-- Minimal additive migration — no existing data or security policies weakened.
-- =============================================================================

-- 1. patient_profiles: explicit onboarding completion timestamp
ALTER TABLE patient_profiles
  ADD COLUMN IF NOT EXISTS onboarding_completed_at TIMESTAMPTZ NULL;

-- 2. guardian_links: support phone-based invitations before guardian signup & expiry
ALTER TABLE guardian_links
  ALTER COLUMN guardian_user_id DROP NOT NULL;

ALTER TABLE guardian_links
  ADD COLUMN IF NOT EXISTS guardian_phone VARCHAR(32) NULL,
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

CREATE UNIQUE INDEX IF NOT EXISTS guardian_links_active_phone_uq
  ON guardian_links (patient_id, guardian_phone)
  WHERE status IN ('invited', 'active') AND guardian_phone IS NOT NULL;

-- Helper for verified phone number GUC (set ONLY by trusted backend from Firebase claims)
CREATE OR REPLACE FUNCTION app_current_user_phone()
RETURNS text
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('app.user_phone', true), '');
$$;

-- Update guardian_links SELECT policy so invited guardians can see their own pending invites
-- by verified phone number, while still denying all other users.
DROP POLICY IF EXISTS guardian_links_select ON guardian_links;
CREATE POLICY guardian_links_select ON guardian_links
  FOR SELECT USING (
    app_is_patient_owner(patient_id)
    OR guardian_user_id = app_current_user_id()
    OR (guardian_phone IS NOT NULL AND guardian_phone = app_current_user_phone())
    OR app_has_role('ADMIN')
  );

-- Allow invited guardian (matched by verified phone or user_id) to accept/decline ONLY their invite
DROP POLICY IF EXISTS guardian_links_invitee_respond ON guardian_links;
CREATE POLICY guardian_links_invitee_respond ON guardian_links
  FOR UPDATE USING (
    status = 'invited'
    AND (
      guardian_user_id = app_current_user_id()
      OR (guardian_phone IS NOT NULL AND guardian_phone = app_current_user_phone())
    )
  )
  WITH CHECK (
    status IN ('active', 'declined')
    AND guardian_user_id = app_current_user_id()
  );

-- 3. app_devices: optional metadata & revocation timestamp
ALTER TABLE app_devices
  ADD COLUMN IF NOT EXISTS device_name VARCHAR(120) NULL,
  ADD COLUMN IF NOT EXISTS app_version VARCHAR(40) NULL,
  ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMPTZ NULL;
