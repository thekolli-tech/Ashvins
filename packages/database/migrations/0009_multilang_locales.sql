-- =============================================================================
-- G-Health / JIYA ONE — Migration 0009: Multi-Language Locale Support
-- Expands patient_profiles.preferred_language check constraint to support:
-- en (English), kn (Kannada), te (Telugu), ta (Tamil), hi (Hindi), ml (Malayalam)
-- Strictly additive. Preserves all existing rows and RLS policies.
-- =============================================================================

ALTER TABLE patient_profiles
  DROP CONSTRAINT IF EXISTS patient_profiles_lang_chk;

ALTER TABLE patient_profiles
  ADD CONSTRAINT patient_profiles_lang_chk
  CHECK (preferred_language IN ('en', 'kn', 'te', 'ta', 'hi', 'ml'));
