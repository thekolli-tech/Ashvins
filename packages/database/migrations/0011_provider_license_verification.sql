-- =============================================================================
-- G-Health / JIYA ONE — Migration 0011: Mandatory License Verification &
-- Platform Super Admin Approval System
-- Strictly additive. Preserves all existing data, roles, and RLS isolation.
-- =============================================================================

-- 1. Add SUPER_ADMIN to user_roles_role_chk (distinct from ordinary ADMIN)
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
    'SUPER_ADMIN',
    'SUPPORT_AGENT',
    'ESCALATION_WORKER'
  )
);

-- 2. Extend partners additively for owner/authorized rep & verification statuses
ALTER TABLE partners
  ADD COLUMN IF NOT EXISTS owner_name VARCHAR(200) NULL,
  ADD COLUMN IF NOT EXISTS owner_phone VARCHAR(32) NULL,
  ADD COLUMN IF NOT EXISTS owner_email VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS additional_info_note TEXT NULL;

ALTER TABLE partners DROP CONSTRAINT IF EXISTS partners_lifecycle_status_chk;
ALTER TABLE partners ADD CONSTRAINT partners_lifecycle_status_chk CHECK (
  lifecycle_status IN (
    'DRAFT',
    'SUBMITTED',
    'UNDER_REVIEW',
    'ADDITIONAL_INFORMATION_REQUIRED',
    'APPROVED',
    'VERIFIED',
    'REJECTED',
    'SUSPENDED',
    'EXPIRED'
  )
);

-- 3. Extend provider_verification_documents with structured license & expiry metadata
ALTER TABLE provider_verification_documents
  ADD COLUMN IF NOT EXISTS license_number VARCHAR(120) NULL,
  ADD COLUMN IF NOT EXISTS issuing_authority VARCHAR(200) NULL,
  ADD COLUMN IF NOT EXISTS issue_date DATE NULL,
  ADD COLUMN IF NOT EXISTS expiry_date DATE NULL,
  ADD COLUMN IF NOT EXISTS is_mandatory BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS replaces_document_id UUID NULL REFERENCES provider_verification_documents(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS review_note TEXT NULL,
  ADD COLUMN IF NOT EXISTS reviewed_by UUID NULL REFERENCES users(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ NULL;

CREATE INDEX IF NOT EXISTS provider_docs_expiry_idx
  ON provider_verification_documents (expiry_date, upload_status)
  WHERE expiry_date IS NOT NULL;

-- 4. Tighten RLS on provider_verification_documents: owner/member OR SUPER_ADMIN ONLY
--    (Ordinary ADMIN does not gain verification document access.)
DROP POLICY IF EXISTS provider_docs_select ON provider_verification_documents;
CREATE POLICY provider_docs_select ON provider_verification_documents
  FOR SELECT
  USING (
    app_is_partner_member(partner_id)
    OR app_has_role('SUPER_ADMIN')
  );

DROP POLICY IF EXISTS provider_docs_insert ON provider_verification_documents;
CREATE POLICY provider_docs_insert ON provider_verification_documents
  FOR INSERT
  WITH CHECK (
    app_is_partner_member(partner_id)
    OR app_has_role('SUPER_ADMIN')
  );

DROP POLICY IF EXISTS provider_docs_update ON provider_verification_documents;
CREATE POLICY provider_docs_update ON provider_verification_documents
  FOR UPDATE
  USING (
    app_is_partner_member(partner_id)
    OR app_has_role('SUPER_ADMIN')
  )
  WITH CHECK (
    app_is_partner_member(partner_id)
    OR app_has_role('SUPER_ADMIN')
  );
