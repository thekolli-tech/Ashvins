-- =============================================================================
-- G-Health / JIYA ONE — Migration 0003: M4.5 Step 1 Notification Foundation
-- Strictly additive migration. Preserves all existing tables, records, and RLS policies.
-- =============================================================================

-- 1. notification_deliveries: retry metadata, timestamps, error code & dedupe key
ALTER TABLE notification_deliveries
  ADD COLUMN IF NOT EXISTS event_id VARCHAR(128) NULL,
  ADD COLUMN IF NOT EXISTS attempt_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS next_retry_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS last_error_code VARCHAR(64) NULL,
  ADD COLUMN IF NOT EXISTS queued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'notification_deliveries_attempt_count_chk'
  ) THEN
    ALTER TABLE notification_deliveries
      ADD CONSTRAINT notification_deliveries_attempt_count_chk CHECK (attempt_count >= 0);
  END IF;
END $$;

-- Prevent duplicate delivery records under concurrent escalation/outbox attempts.
CREATE UNIQUE INDEX IF NOT EXISTS notification_deliveries_alert_recipient_channel_uq
  ON notification_deliveries (alert_id, recipient_id, channel);

CREATE INDEX IF NOT EXISTS notification_deliveries_retry_idx
  ON notification_deliveries (delivery_status, next_retry_at);

-- Allow recipient/ADMIN RLS context to transition delivery_status safely on retries.
DROP POLICY IF EXISTS notification_deliveries_update ON notification_deliveries;
CREATE POLICY notification_deliveries_update ON notification_deliveries
  FOR UPDATE
  USING (recipient_id = app_current_user_id() OR app_has_role('ADMIN'))
  WITH CHECK (recipient_id = app_current_user_id() OR app_has_role('ADMIN'));

-- 2. in_app_notifications: Tier 3 persistent recipient-scoped inbox (zero PHI previews)
CREATE TABLE IF NOT EXISTS in_app_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  event_id VARCHAR(128) NULL,
  category VARCHAR(32) NOT NULL,
  title VARCHAR(120) NOT NULL,
  safe_body VARCHAR(300) NOT NULL,
  resource_type VARCHAR(64) NULL,
  resource_id VARCHAR(128) NULL,
  deep_link VARCHAR(255) NULL,
  read_at TIMESTAMPTZ NULL,
  archived_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT in_app_notifications_category_chk CHECK (
    category IN ('appointments', 'guardian', 'pharmacy', 'vault', 'jiva', 'account', 'care_alerts')
  )
);

CREATE INDEX IF NOT EXISTS in_app_notifications_recipient_created_idx
  ON in_app_notifications (recipient_id, created_at);

CREATE INDEX IF NOT EXISTS in_app_notifications_recipient_unread_idx
  ON in_app_notifications (recipient_id, read_at);

CREATE UNIQUE INDEX IF NOT EXISTS in_app_notifications_recipient_event_uq
  ON in_app_notifications (recipient_id, event_id)
  WHERE event_id IS NOT NULL;

ALTER TABLE in_app_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE in_app_notifications FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS in_app_notifications_select ON in_app_notifications;
CREATE POLICY in_app_notifications_select ON in_app_notifications
  FOR SELECT
  USING (recipient_id = app_current_user_id());

DROP POLICY IF EXISTS in_app_notifications_insert ON in_app_notifications;
CREATE POLICY in_app_notifications_insert ON in_app_notifications
  FOR INSERT
  WITH CHECK (recipient_id = app_current_user_id() OR app_has_role('ADMIN'));

DROP POLICY IF EXISTS in_app_notifications_update ON in_app_notifications;
CREATE POLICY in_app_notifications_update ON in_app_notifications
  FOR UPDATE
  USING (recipient_id = app_current_user_id())
  WITH CHECK (recipient_id = app_current_user_id());

DROP POLICY IF EXISTS in_app_notifications_delete ON in_app_notifications;
CREATE POLICY in_app_notifications_delete ON in_app_notifications
  FOR DELETE
  USING (recipient_id = app_current_user_id());

-- 3. notification_preferences: per-user category, channel & quiet-hours preferences
CREATE TABLE IF NOT EXISTS notification_preferences (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE RESTRICT,
  appointments_enabled BOOLEAN NOT NULL DEFAULT true,
  guardian_enabled BOOLEAN NOT NULL DEFAULT true,
  pharmacy_enabled BOOLEAN NOT NULL DEFAULT true,
  vault_enabled BOOLEAN NOT NULL DEFAULT true,
  jiva_enabled BOOLEAN NOT NULL DEFAULT true,
  account_enabled BOOLEAN NOT NULL DEFAULT true,
  care_alerts_enabled BOOLEAN NOT NULL DEFAULT true,
  push_enabled BOOLEAN NOT NULL DEFAULT true,
  in_app_enabled BOOLEAN NOT NULL DEFAULT true,
  quiet_hours_start VARCHAR(5) NULL,
  quiet_hours_end VARCHAR(5) NULL,
  timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_preferences FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS notification_preferences_select ON notification_preferences;
CREATE POLICY notification_preferences_select ON notification_preferences
  FOR SELECT
  USING (user_id = app_current_user_id());

DROP POLICY IF EXISTS notification_preferences_write ON notification_preferences;
CREATE POLICY notification_preferences_write ON notification_preferences
  FOR ALL
  USING (user_id = app_current_user_id())
  WITH CHECK (user_id = app_current_user_id());

-- Least-privilege grants for ghealth_app (if role exists in target DB)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ghealth_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON in_app_notifications TO ghealth_app;
    GRANT SELECT, INSERT, UPDATE, DELETE ON notification_preferences TO ghealth_app;
    GRANT UPDATE ON notification_deliveries TO ghealth_app;
  END IF;
END $$;
