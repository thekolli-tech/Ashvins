-- =============================================================================
-- G-Health / JIYA ONE — Migration 0006: M6 Pharmacy Fulfilment Orders
-- Strictly additive. Preserves all existing tables, records, and RLS policies.
-- =============================================================================

CREATE TABLE IF NOT EXISTS pharmacy_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id UUID NOT NULL REFERENCES partners(id) ON DELETE RESTRICT,
  patient_id UUID NOT NULL REFERENCES patient_profiles(id) ON DELETE RESTRICT,
  refill_request_id UUID NULL REFERENCES refill_requests(id) ON DELETE RESTRICT,
  prescription_id UUID NULL REFERENCES health_documents(id) ON DELETE RESTRICT,
  idempotency_key VARCHAR(128) NOT NULL,
  medicine_summary VARCHAR(255) NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  stock_reserved BOOLEAN NOT NULL DEFAULT false,
  status VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  status_reason TEXT NULL,
  created_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  updated_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT pharmacy_orders_quantity_chk CHECK (quantity > 0),
  CONSTRAINT pharmacy_orders_status_chk CHECK (
    status IN ('PENDING', 'ACCEPTED', 'PREPARING', 'READY', 'DISPATCHED', 'DELIVERED', 'CANCELLED', 'REJECTED')
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS pharmacy_orders_idempotency_uq
  ON pharmacy_orders (partner_id, idempotency_key);

CREATE INDEX IF NOT EXISTS pharmacy_orders_partner_status_idx
  ON pharmacy_orders (partner_id, status, created_at);

CREATE INDEX IF NOT EXISTS pharmacy_orders_patient_idx
  ON pharmacy_orders (patient_id, created_at);

ALTER TABLE pharmacy_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE pharmacy_orders FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS pharmacy_orders_select ON pharmacy_orders;
CREATE POLICY pharmacy_orders_select ON pharmacy_orders
  FOR SELECT
  USING (
    app_is_patient_owner(patient_id)
    OR app_is_partner_member(partner_id)
    OR app_has_role('ADMIN')
  );

DROP POLICY IF EXISTS pharmacy_orders_insert ON pharmacy_orders;
CREATE POLICY pharmacy_orders_insert ON pharmacy_orders
  FOR INSERT
  WITH CHECK (
    app_is_patient_owner(patient_id)
    OR app_is_partner_member(partner_id)
    OR app_has_role('ADMIN')
  );

DROP POLICY IF EXISTS pharmacy_orders_update ON pharmacy_orders;
CREATE POLICY pharmacy_orders_update ON pharmacy_orders
  FOR UPDATE
  USING (
    app_is_partner_member(partner_id)
    OR app_is_patient_owner(patient_id)
    OR app_has_role('ADMIN')
  )
  WITH CHECK (
    app_is_partner_member(partner_id)
    OR app_is_patient_owner(patient_id)
    OR app_has_role('ADMIN')
  );

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ghealth_app') THEN
    GRANT SELECT, INSERT, UPDATE ON pharmacy_orders TO ghealth_app;
  END IF;
END $$;
