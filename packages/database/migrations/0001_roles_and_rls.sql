-- =============================================================================
-- G-Health Phase 1 Migration 0001: Security Helpers, RLS Policies & Immutable Audit
-- Target: PostgreSQL 15+ (Neon compatible)
-- Executed by migration owner role ONLY (never the runtime app role).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Session Context Helper Functions (Transaction-local GUCs via set_config)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app_current_user_id()
RETURNS uuid
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('app.user_id', true), '')::uuid;
$$;

CREATE OR REPLACE FUNCTION app_has_role(target_role text)
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT target_role = ANY(
    string_to_array(COALESCE(current_setting('app.user_roles', true), ''), ',')
  );
$$;

CREATE OR REPLACE FUNCTION app_is_partner_member(target_partner_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM partner_members pm
    WHERE pm.partner_id = target_partner_id
      AND pm.user_id = app_current_user_id()
      AND pm.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION app_is_patient_owner(target_patient_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM patient_profiles pp
    WHERE pp.id = target_patient_id
      AND pp.user_id = app_current_user_id()
  );
$$;

-- A guardian relationship ALONE never grants access.
-- Requires BOTH an active guardian_links row AND an active, unexpired consent_grants row.
CREATE OR REPLACE FUNCTION app_has_guardian_consent(
  target_patient_id uuid,
  required_permission text,
  target_resource_type text,
  target_resource_id uuid DEFAULT NULL
)
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM guardian_links gl
    INNER JOIN consent_grants cg
      ON cg.patient_id = gl.patient_id
     AND cg.grantee_user_id = gl.guardian_user_id
    WHERE gl.patient_id = target_patient_id
      AND gl.guardian_user_id = app_current_user_id()
      AND gl.status = 'active'
      AND cg.status = 'active'
      AND (cg.expires_at IS NULL OR cg.expires_at > now())
      AND cg.permission = required_permission
      AND cg.resource_type = target_resource_type
      AND (cg.resource_id IS NULL OR cg.resource_id = target_resource_id)
  );
$$;

-- -----------------------------------------------------------------------------
-- 2. Immutable Append-Only Audit & Consent Event Triggers
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION prevent_audit_modification()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION '% is append-only; % operations are forbidden', TG_TABLE_NAME, TG_OP
    USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_events_immutable ON audit_events;
CREATE TRIGGER trg_audit_events_immutable
  BEFORE UPDATE OR DELETE ON audit_events
  FOR EACH ROW
  EXECUTE FUNCTION prevent_audit_modification();

DROP TRIGGER IF EXISTS trg_consent_events_immutable ON consent_events;
CREATE TRIGGER trg_consent_events_immutable
  BEFORE UPDATE OR DELETE ON consent_events
  FOR EACH ROW
  EXECUTE FUNCTION prevent_audit_modification();

-- -----------------------------------------------------------------------------
-- 3. Enable & Force Row Level Security (Default-Deny)
-- -----------------------------------------------------------------------------
ALTER TABLE patient_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE patient_profiles FORCE ROW LEVEL SECURITY;

ALTER TABLE guardian_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE guardian_links FORCE ROW LEVEL SECURITY;

ALTER TABLE medicine_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE medicine_plans FORCE ROW LEVEL SECURITY;

ALTER TABLE refill_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE refill_requests FORCE ROW LEVEL SECURITY;

ALTER TABLE stock_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_records FORCE ROW LEVEL SECURITY;

ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments FORCE ROW LEVEL SECURITY;

ALTER TABLE health_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE health_documents FORCE ROW LEVEL SECURITY;

ALTER TABLE care_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE care_alerts FORCE ROW LEVEL SECURITY;

ALTER TABLE consent_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE consent_grants FORCE ROW LEVEL SECURITY;

ALTER TABLE consent_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE consent_events FORCE ROW LEVEL SECURITY;

ALTER TABLE reminder_occurrences ENABLE ROW LEVEL SECURITY;
ALTER TABLE reminder_occurrences FORCE ROW LEVEL SECURITY;

ALTER TABLE notification_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_deliveries FORCE ROW LEVEL SECURITY;

ALTER TABLE care_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE care_notes FORCE ROW LEVEL SECURITY;

ALTER TABLE daily_checkins ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_checkins FORCE ROW LEVEL SECURITY;

ALTER TABLE support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_tickets FORCE ROW LEVEL SECURITY;

ALTER TABLE audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_events FORCE ROW LEVEL SECURITY;

ALTER TABLE app_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_devices FORCE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- 4. RLS Policies
-- -----------------------------------------------------------------------------

-- patient_profiles
CREATE POLICY patient_profiles_select ON patient_profiles
  FOR SELECT USING (
    user_id = app_current_user_id()
    OR app_has_guardian_consent(id, 'VIEW_PROFILE', 'patient_profile', id)
    OR app_has_guardian_consent(id, 'VIEW_EMERGENCY_PROFILE', 'patient_profile', id)
    OR app_has_role('ADMIN')
  );
CREATE POLICY patient_profiles_write ON patient_profiles
  FOR ALL USING (user_id = app_current_user_id() OR app_has_role('ADMIN'))
  WITH CHECK (user_id = app_current_user_id() OR app_has_role('ADMIN'));

-- guardian_links
CREATE POLICY guardian_links_select ON guardian_links
  FOR SELECT USING (
    app_is_patient_owner(patient_id)
    OR guardian_user_id = app_current_user_id()
    OR app_has_role('ADMIN')
  );
CREATE POLICY guardian_links_patient_manage ON guardian_links
  FOR ALL USING (app_is_patient_owner(patient_id) OR app_has_role('ADMIN'))
  WITH CHECK (app_is_patient_owner(patient_id) OR app_has_role('ADMIN'));

-- medicine_plans
CREATE POLICY medicine_plans_select ON medicine_plans
  FOR SELECT USING (
    app_is_patient_owner(patient_id)
    OR app_has_guardian_consent(patient_id, 'VIEW_MEDICINES', 'medicine_plan', id)
    OR app_has_role('ADMIN')
  );
CREATE POLICY medicine_plans_write ON medicine_plans
  FOR ALL USING (app_is_patient_owner(patient_id) OR app_has_role('ADMIN'))
  WITH CHECK (app_is_patient_owner(patient_id) OR app_has_role('ADMIN'));

-- health_documents (NEVER automatically exposed to guardians or support agents)
CREATE POLICY health_documents_select ON health_documents
  FOR SELECT USING (
    app_is_patient_owner(patient_id)
    OR app_has_guardian_consent(patient_id, 'VIEW_DOCUMENTS', 'health_document', id)
    OR app_has_role('ADMIN')
  );
CREATE POLICY health_documents_insert ON health_documents
  FOR INSERT WITH CHECK (
    app_is_patient_owner(patient_id)
    OR app_has_guardian_consent(patient_id, 'UPLOAD_DOCUMENTS', 'health_document', NULL)
    OR app_has_role('ADMIN')
  );
CREATE POLICY health_documents_update ON health_documents
  FOR UPDATE USING (app_is_patient_owner(patient_id) OR app_has_role('ADMIN'))
  WITH CHECK (app_is_patient_owner(patient_id) OR app_has_role('ADMIN'));

-- refill_requests (partner sees ONLY requests directed to their verified membership)
CREATE POLICY refill_requests_select ON refill_requests
  FOR SELECT USING (
    app_is_patient_owner(patient_id)
    OR (pharmacy_partner_id IS NOT NULL AND app_is_partner_member(pharmacy_partner_id))
    OR app_has_guardian_consent(patient_id, 'VIEW_MEDICINES', 'refill_request', id)
    OR app_has_role('ADMIN')
  );
CREATE POLICY refill_requests_patient_insert ON refill_requests
  FOR INSERT WITH CHECK (app_is_patient_owner(patient_id) OR app_has_role('ADMIN'));
CREATE POLICY refill_requests_update ON refill_requests
  FOR UPDATE USING (
    app_is_patient_owner(patient_id)
    OR (pharmacy_partner_id IS NOT NULL AND app_is_partner_member(pharmacy_partner_id))
    OR app_has_role('ADMIN')
  );

-- stock_records (scoped strictly to partner members)
CREATE POLICY stock_records_select ON stock_records
  FOR SELECT USING (app_is_partner_member(partner_id) OR app_has_role('ADMIN'));
CREATE POLICY stock_records_write ON stock_records
  FOR ALL USING (app_is_partner_member(partner_id) OR app_has_role('ADMIN'))
  WITH CHECK (app_is_partner_member(partner_id) OR app_has_role('ADMIN'));

-- appointments
CREATE POLICY appointments_select ON appointments
  FOR SELECT USING (
    app_is_patient_owner(patient_id)
    OR doctor_user_id = app_current_user_id()
    OR (provider_partner_id IS NOT NULL AND app_is_partner_member(provider_partner_id))
    OR app_has_guardian_consent(patient_id, 'VIEW_APPOINTMENTS', 'appointment', id)
    OR app_has_role('ADMIN')
  );
CREATE POLICY appointments_write ON appointments
  FOR ALL USING (
    app_is_patient_owner(patient_id)
    OR (provider_partner_id IS NOT NULL AND app_is_partner_member(provider_partner_id))
    OR app_has_role('ADMIN')
  )
  WITH CHECK (
    app_is_patient_owner(patient_id)
    OR (provider_partner_id IS NOT NULL AND app_is_partner_member(provider_partner_id))
    OR app_has_role('ADMIN')
  );

-- care_alerts
CREATE POLICY care_alerts_select ON care_alerts
  FOR SELECT USING (
    app_is_patient_owner(patient_id)
    OR app_has_guardian_consent(patient_id, 'VIEW_CARE_STATUS', 'care_alert', id)
    OR app_has_guardian_consent(patient_id, 'MANAGE_REMINDERS', 'care_alert', id)
    OR app_has_role('ADMIN')
  );
CREATE POLICY care_alerts_write ON care_alerts
  FOR ALL USING (
    app_is_patient_owner(patient_id)
    OR app_has_guardian_consent(patient_id, 'MANAGE_REMINDERS', 'care_alert', id)
    OR app_has_role('ADMIN')
  )
  WITH CHECK (
    app_is_patient_owner(patient_id)
    OR app_has_guardian_consent(patient_id, 'MANAGE_REMINDERS', 'care_alert', NULL)
    OR app_has_role('ADMIN')
  );

-- consent_grants (guardians may read their own grants, NEVER modify/escalate them)
CREATE POLICY consent_grants_select ON consent_grants
  FOR SELECT USING (
    app_is_patient_owner(patient_id)
    OR grantee_user_id = app_current_user_id()
    OR app_has_role('ADMIN')
  );
CREATE POLICY consent_grants_owner_write ON consent_grants
  FOR ALL USING (app_is_patient_owner(patient_id) OR app_has_role('ADMIN'))
  WITH CHECK (
    (app_is_patient_owner(patient_id) AND grantor_user_id = app_current_user_id())
    OR app_has_role('ADMIN')
  );

-- consent_events (append-only)
CREATE POLICY consent_events_select ON consent_events
  FOR SELECT USING (
    actor_id = app_current_user_id()
    OR EXISTS (
      SELECT 1 FROM consent_grants cg
      WHERE cg.id = consent_events.consent_id
        AND (app_is_patient_owner(cg.patient_id) OR cg.grantee_user_id = app_current_user_id())
    )
    OR app_has_role('ADMIN')
  );
CREATE POLICY consent_events_insert ON consent_events
  FOR INSERT WITH CHECK (actor_id = app_current_user_id() OR app_has_role('ADMIN'));

-- reminder_occurrences
CREATE POLICY reminder_occurrences_select ON reminder_occurrences
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM care_alerts ca
      WHERE ca.id = reminder_occurrences.alert_id
        AND (
          app_is_patient_owner(ca.patient_id)
          OR app_has_guardian_consent(ca.patient_id, 'VIEW_CARE_STATUS', 'care_alert', ca.id)
          OR app_has_guardian_consent(ca.patient_id, 'MANAGE_REMINDERS', 'care_alert', ca.id)
        )
    )
    OR app_has_role('ADMIN')
  );
CREATE POLICY reminder_occurrences_write ON reminder_occurrences
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM care_alerts ca
      WHERE ca.id = reminder_occurrences.alert_id
        AND (
          app_is_patient_owner(ca.patient_id)
          OR app_has_guardian_consent(ca.patient_id, 'MANAGE_REMINDERS', 'care_alert', ca.id)
        )
    )
    OR app_has_role('ADMIN')
  );

-- notification_deliveries
CREATE POLICY notification_deliveries_select ON notification_deliveries
  FOR SELECT USING (recipient_id = app_current_user_id() OR app_has_role('ADMIN'));
CREATE POLICY notification_deliveries_insert ON notification_deliveries
  FOR INSERT WITH CHECK (recipient_id = app_current_user_id() OR app_has_role('ADMIN'));

-- care_notes
CREATE POLICY care_notes_select ON care_notes
  FOR SELECT USING (
    app_is_patient_owner(patient_id)
    OR author_id = app_current_user_id()
    OR (
      visibility IN ('guardians', 'care_team')
      AND app_has_guardian_consent(patient_id, 'VIEW_CARE_STATUS', 'care_note', id)
    )
    OR app_has_role('ADMIN')
  );
CREATE POLICY care_notes_insert ON care_notes
  FOR INSERT WITH CHECK (
    author_id = app_current_user_id()
    AND (
      app_is_patient_owner(patient_id)
      OR app_has_guardian_consent(patient_id, 'VIEW_CARE_STATUS', 'care_note', NULL)
      OR app_has_role('ADMIN')
    )
  );

-- daily_checkins
CREATE POLICY daily_checkins_select ON daily_checkins
  FOR SELECT USING (
    app_is_patient_owner(patient_id)
    OR app_has_guardian_consent(patient_id, 'VIEW_CARE_STATUS', 'daily_checkin', id)
    OR app_has_role('ADMIN')
  );
CREATE POLICY daily_checkins_write ON daily_checkins
  FOR ALL USING (app_is_patient_owner(patient_id) OR app_has_role('ADMIN'))
  WITH CHECK (app_is_patient_owner(patient_id) OR app_has_role('ADMIN'));

-- support_tickets (SUPPORT_AGENT access is confined strictly to tickets)
CREATE POLICY support_tickets_select ON support_tickets
  FOR SELECT USING (
    created_by = app_current_user_id()
    OR assigned_to = app_current_user_id()
    OR app_has_role('SUPPORT_AGENT')
    OR app_has_role('ADMIN')
  );
CREATE POLICY support_tickets_insert ON support_tickets
  FOR INSERT WITH CHECK (created_by = app_current_user_id() OR app_has_role('ADMIN'));
CREATE POLICY support_tickets_update ON support_tickets
  FOR UPDATE USING (
    assigned_to = app_current_user_id()
    OR app_has_role('SUPPORT_AGENT')
    OR app_has_role('ADMIN')
  );

-- audit_events (runtime role may INSERT; UPDATE/DELETE blocked by trigger AND grants)
CREATE POLICY audit_events_insert ON audit_events
  FOR INSERT WITH CHECK (actor_id = app_current_user_id() OR app_has_role('ADMIN'));
CREATE POLICY audit_events_select ON audit_events
  FOR SELECT USING (
    app_has_role('ADMIN')
    OR app_has_role('AUDIT_READER')
    OR (patient_id IS NOT NULL AND app_is_patient_owner(patient_id))
  );

-- app_devices
CREATE POLICY app_devices_owner ON app_devices
  FOR ALL USING (user_id = app_current_user_id() OR app_has_role('ADMIN'))
  WITH CHECK (user_id = app_current_user_id() OR app_has_role('ADMIN'));
