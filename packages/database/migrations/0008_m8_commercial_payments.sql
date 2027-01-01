-- =============================================================================
-- G-Health / JIYA ONE — Migration 0008: M8 Payments & Commercial Foundation
-- Strictly additive. Preserves all existing tables, records, and RLS policies.
-- Zero live payment collection enabled; plans start inactive pending approval.
-- =============================================================================

-- 1. Configurable pricing plans (no hardcoded prices in app code)
CREATE TABLE IF NOT EXISTS pricing_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_code VARCHAR(64) NOT NULL,
  name VARCHAR(120) NOT NULL,
  description TEXT NULL,
  billing_interval VARCHAR(24) NOT NULL,
  currency VARCHAR(8) NOT NULL DEFAULT 'INR',
  amount_minor INTEGER NOT NULL DEFAULT 0,
  trial_days INTEGER NOT NULL DEFAULT 0,
  entitlements JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT false,
  effective_from TIMESTAMPTZ NOT NULL DEFAULT now(),
  effective_until TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT pricing_plans_interval_chk CHECK (billing_interval IN ('free', 'monthly', 'quarterly', 'annual')),
  CONSTRAINT pricing_plans_amount_chk CHECK (amount_minor >= 0),
  CONSTRAINT pricing_plans_trial_chk CHECK (trial_days >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS pricing_plans_code_uq ON pricing_plans (plan_code);

-- 2. Subscriptions with strict user ownership RLS
CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  plan_id UUID NOT NULL REFERENCES pricing_plans(id) ON DELETE RESTRICT,
  gateway_provider VARCHAR(32) NOT NULL DEFAULT 'razorpay',
  gateway_subscription_ref VARCHAR(128) NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'CREATED',
  current_period_start TIMESTAMPTZ NULL,
  current_period_end TIMESTAMPTZ NULL,
  grace_period_end TIMESTAMPTZ NULL,
  cancelled_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT subscriptions_status_chk CHECK (
    status IN ('CREATED', 'PENDING_PAYMENT', 'ACTIVE', 'PAST_DUE', 'PAUSED', 'CANCELLED', 'EXPIRED')
  )
);

CREATE INDEX IF NOT EXISTS subscriptions_user_idx ON subscriptions (user_id, created_at);
CREATE INDEX IF NOT EXISTS subscriptions_status_idx ON subscriptions (status);

ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS subscriptions_select ON subscriptions;
CREATE POLICY subscriptions_select ON subscriptions
  FOR SELECT
  USING (user_id = app_current_user_id() OR app_has_role('ADMIN'));

DROP POLICY IF EXISTS subscriptions_insert ON subscriptions;
CREATE POLICY subscriptions_insert ON subscriptions
  FOR INSERT
  WITH CHECK (user_id = app_current_user_id() OR app_has_role('ADMIN'));

DROP POLICY IF EXISTS subscriptions_update ON subscriptions;
CREATE POLICY subscriptions_update ON subscriptions
  FOR UPDATE
  USING (user_id = app_current_user_id() OR app_has_role('ADMIN'))
  WITH CHECK (user_id = app_current_user_id() OR app_has_role('ADMIN'));

-- 3. Immutable payment webhook event ledger (replay protection via unique provider + event_id)
CREATE TABLE IF NOT EXISTS payment_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider VARCHAR(32) NOT NULL,
  event_id VARCHAR(128) NOT NULL,
  event_type VARCHAR(80) NOT NULL,
  user_id UUID NULL REFERENCES users(id) ON DELETE RESTRICT,
  subscription_id UUID NULL REFERENCES subscriptions(id) ON DELETE RESTRICT,
  amount_minor INTEGER NOT NULL DEFAULT 0,
  currency VARCHAR(8) NOT NULL DEFAULT 'INR',
  processing_status VARCHAR(24) NOT NULL DEFAULT 'received',
  safe_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at TIMESTAMPTZ NULL,
  CONSTRAINT payment_events_amount_chk CHECK (amount_minor >= 0),
  CONSTRAINT payment_events_status_chk CHECK (processing_status IN ('received', 'processed', 'ignored', 'failed'))
);

CREATE UNIQUE INDEX IF NOT EXISTS payment_events_provider_event_uq
  ON payment_events (provider, event_id);

ALTER TABLE payment_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_events FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS payment_events_select ON payment_events;
CREATE POLICY payment_events_select ON payment_events
  FOR SELECT
  USING (user_id = app_current_user_id() OR app_has_role('ADMIN'));

DROP POLICY IF EXISTS payment_events_insert ON payment_events;
CREATE POLICY payment_events_insert ON payment_events
  FOR INSERT
  WITH CHECK (app_has_role('ADMIN') OR user_id = app_current_user_id());

-- 4. Refund requests (idempotent, bounded amount, admin approval required)
CREATE TABLE IF NOT EXISTS refund_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  payment_event_id UUID NOT NULL REFERENCES payment_events(id) ON DELETE RESTRICT,
  idempotency_key VARCHAR(128) NOT NULL,
  requested_amount_minor INTEGER NOT NULL,
  currency VARCHAR(8) NOT NULL DEFAULT 'INR',
  reason TEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  approved_by UUID NULL REFERENCES users(id) ON DELETE RESTRICT,
  gateway_refund_ref VARCHAR(128) NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT refund_requests_amount_chk CHECK (requested_amount_minor > 0),
  CONSTRAINT refund_requests_status_chk CHECK (
    status IN ('PENDING', 'APPROVED', 'REJECTED', 'PROCESSED', 'FAILED')
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS refund_requests_idempotency_uq
  ON refund_requests (user_id, idempotency_key);

ALTER TABLE refund_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE refund_requests FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS refund_requests_select ON refund_requests;
CREATE POLICY refund_requests_select ON refund_requests
  FOR SELECT
  USING (user_id = app_current_user_id() OR app_has_role('ADMIN'));

DROP POLICY IF EXISTS refund_requests_insert ON refund_requests;
CREATE POLICY refund_requests_insert ON refund_requests
  FOR INSERT
  WITH CHECK (user_id = app_current_user_id() OR app_has_role('ADMIN'));

DROP POLICY IF EXISTS refund_requests_update ON refund_requests;
CREATE POLICY refund_requests_update ON refund_requests
  FOR UPDATE
  USING (app_has_role('ADMIN'))
  WITH CHECK (app_has_role('ADMIN'));

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ghealth_app') THEN
    GRANT SELECT ON pricing_plans TO ghealth_app;
    GRANT SELECT, INSERT, UPDATE ON subscriptions TO ghealth_app;
    GRANT SELECT, INSERT ON payment_events TO ghealth_app;
    GRANT SELECT, INSERT, UPDATE ON refund_requests TO ghealth_app;
  END IF;
END $$;
