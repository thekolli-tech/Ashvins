-- =============================================================================
-- G-Health / JIYA ONE — Migration 0007: M7 Provider Ecosystem Foundation
-- Strictly additive. Preserves all existing partners, members, and RLS policies.
-- Supports Doctors, Clinics, Hospitals, Diagnostic Labs, and Pharmacies.
-- =============================================================================

-- 1. Extend existing partners table additively for full onboarding & review lifecycle
ALTER TABLE partners
  ADD COLUMN IF NOT EXISTS display_name VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS contact_phone VARCHAR(32) NULL,
  ADD COLUMN IF NOT EXISTS contact_email VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS address_line TEXT NULL,
  ADD COLUMN IF NOT EXISTS city VARCHAR(120) NULL,
  ADD COLUMN IF NOT EXISTS state VARCHAR(120) NULL,
  ADD COLUMN IF NOT EXISTS postal_code VARCHAR(20) NULL,
  ADD COLUMN IF NOT EXISTS lifecycle_status VARCHAR(24) NOT NULL DEFAULT 'DRAFT',
  ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS reviewed_by UUID NULL REFERENCES users(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'partners_lifecycle_status_chk'
  ) THEN
    ALTER TABLE partners
      ADD CONSTRAINT partners_lifecycle_status_chk CHECK (
        lifecycle_status IN ('DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'VERIFIED', 'REJECTED', 'SUSPENDED')
      );
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS partners_lifecycle_type_idx
  ON partners (lifecycle_status, partner_type, created_at);

-- 2. Private R2 verification documents for providers (zero public URLs)
CREATE TABLE IF NOT EXISTS provider_verification_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id UUID NOT NULL REFERENCES partners(id) ON DELETE RESTRICT,
  document_category VARCHAR(48) NOT NULL,
  object_key VARCHAR(512) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  file_size INTEGER NOT NULL,
  checksum_sha256 VARCHAR(64) NOT NULL,
  upload_status VARCHAR(24) NOT NULL DEFAULT 'PENDING_UPLOAD',
  uploaded_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT provider_docs_size_chk CHECK (file_size > 0 AND file_size <= 20971520),
  CONSTRAINT provider_docs_mime_chk CHECK (
    mime_type IN ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')
  ),
  CONSTRAINT provider_docs_status_chk CHECK (
    upload_status IN ('PENDING_UPLOAD', 'UPLOADED', 'VERIFIED', 'REJECTED')
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS provider_docs_object_key_uq
  ON provider_verification_documents (object_key);

CREATE INDEX IF NOT EXISTS provider_docs_partner_idx
  ON provider_verification_documents (partner_id, created_at);

ALTER TABLE provider_verification_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE provider_verification_documents FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS provider_docs_select ON provider_verification_documents;
CREATE POLICY provider_docs_select ON provider_verification_documents
  FOR SELECT
  USING (
    app_is_partner_member(partner_id)
    OR app_has_role('ADMIN')
  );

DROP POLICY IF EXISTS provider_docs_insert ON provider_verification_documents;
CREATE POLICY provider_docs_insert ON provider_verification_documents
  FOR INSERT
  WITH CHECK (
    app_is_partner_member(partner_id)
    OR app_has_role('ADMIN')
  );

DROP POLICY IF EXISTS provider_docs_update ON provider_verification_documents;
CREATE POLICY provider_docs_update ON provider_verification_documents
  FOR UPDATE
  USING (
    app_is_partner_member(partner_id)
    OR app_has_role('ADMIN')
  )
  WITH CHECK (
    app_is_partner_member(partner_id)
    OR app_has_role('ADMIN')
  );

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ghealth_app') THEN
    GRANT SELECT, INSERT, UPDATE ON provider_verification_documents TO ghealth_app;
  END IF;
END $$;
