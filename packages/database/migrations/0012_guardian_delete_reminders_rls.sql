-- =============================================================================
-- G-Health / JIYA ONE — Migration 0012: Guardian Medicine Reminder Deletion RLS
-- Strictly additive. Allows a linked guardian WITH explicit active
-- MANAGE_REMINDERS consent to delete/remove a patient's medicine reminder.
-- Never grants access to unconsented guardians or other patients.
-- =============================================================================

DROP POLICY IF EXISTS medicine_plans_guardian_manage_delete ON medicine_plans;
CREATE POLICY medicine_plans_guardian_manage_delete ON medicine_plans
  FOR DELETE
  USING (
    app_has_guardian_consent(patient_id, 'MANAGE_REMINDERS', 'medicine_plan', id)
  );
