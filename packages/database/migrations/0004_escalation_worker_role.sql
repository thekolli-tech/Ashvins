-- =============================================================================
-- G-Health / JIYA ONE — Migration 0004: Least-Privilege ESCALATION_WORKER Role
-- Strictly additive. Preserves all existing ADMIN, patient, and guardian RLS.
-- Grants ZERO access to patient_profiles, medicine_plans, health_documents,
-- appointments, notification_preferences, or reading in_app_notifications.
-- =============================================================================

-- 1. care_alerts: worker may SELECT only eligible scheduled alerts for discovery
DROP POLICY IF EXISTS care_alerts_worker_select ON care_alerts;
CREATE POLICY care_alerts_worker_select ON care_alerts
  FOR SELECT
  USING (
    status = 'scheduled'
    AND app_has_role('ESCALATION_WORKER')
  );

-- 2. notification_deliveries: worker may SELECT, INSERT (push only), and UPDATE delivery state
DROP POLICY IF EXISTS notification_deliveries_worker_select ON notification_deliveries;
CREATE POLICY notification_deliveries_worker_select ON notification_deliveries
  FOR SELECT
  USING (app_has_role('ESCALATION_WORKER'));

DROP POLICY IF EXISTS notification_deliveries_worker_insert ON notification_deliveries;
CREATE POLICY notification_deliveries_worker_insert ON notification_deliveries
  FOR INSERT
  WITH CHECK (
    app_has_role('ESCALATION_WORKER')
    AND channel = 'push'
  );

DROP POLICY IF EXISTS notification_deliveries_worker_update ON notification_deliveries;
CREATE POLICY notification_deliveries_worker_update ON notification_deliveries
  FOR UPDATE
  USING (app_has_role('ESCALATION_WORKER'))
  WITH CHECK (app_has_role('ESCALATION_WORKER'));

-- 3. in_app_notifications: worker is INSERT-only (cannot SELECT, UPDATE, or DELETE)
-- Deduplication is enforced by partial unique index in_app_notifications_recipient_event_uq.
DROP POLICY IF EXISTS in_app_notifications_worker_insert ON in_app_notifications;
CREATE POLICY in_app_notifications_worker_insert ON in_app_notifications
  FOR INSERT
  WITH CHECK (app_has_role('ESCALATION_WORKER'));
