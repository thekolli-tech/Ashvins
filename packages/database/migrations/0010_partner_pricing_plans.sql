-- =============================================================================
-- G-Health / JIYA ONE — Migration 0010: Partner Subscription Pricing Plans
-- Strictly additive & idempotent. Preserves existing data and keeps all plans
-- INACTIVE (is_active = false) pending payment configuration & owner approval.
-- All amounts stored in integer INR minor units (paise). GST calculated separately.
-- =============================================================================

INSERT INTO pricing_plans (
  plan_code, name, description, billing_interval, currency,
  amount_minor, trial_days, entitlements, is_active
) VALUES
  (
    'pharmacy-monthly',
    'Medical Store / Pharmacy — Monthly',
    'Monthly subscription for Medical Stores and Pharmacies. GST calculated separately.',
    'monthly',
    'INR',
    49900,
    7,
    '{"partnerCategory":"pharmacy","gstRatePct":18,"gstIncluded":false,"features":["Inventory & stock status management","Incoming refill requests","Fulfilment order queue & tracking","Immutable order audit history","Role-isolated team access"]}'::jsonb,
    false
  ),
  (
    'pharmacy-annual',
    'Medical Store / Pharmacy — Annual',
    'Annual subscription for Medical Stores and Pharmacies. Save ₹989/year vs monthly. GST calculated separately.',
    'annual',
    'INR',
    499900,
    7,
    '{"partnerCategory":"pharmacy","gstRatePct":18,"gstIncluded":false,"annualSavingsMinor":98900,"features":["Inventory & stock status management","Incoming refill requests","Fulfilment order queue & tracking","Immutable order audit history","Role-isolated team access"]}'::jsonb,
    false
  ),
  (
    'clinic-monthly',
    'Clinic — Monthly',
    'Monthly subscription for Clinics. GST calculated separately.',
    'monthly',
    'INR',
    99900,
    7,
    '{"partnerCategory":"clinic","gstRatePct":18,"gstIncluded":false,"features":["Verified clinic profile & listing","Private R2 verification documents","Appointment coordination","Authorized staff roles","Consent-scoped patient sharing"]}'::jsonb,
    false
  ),
  (
    'clinic-annual',
    'Clinic — Annual',
    'Annual subscription for Clinics. Save ₹1,989/year vs monthly. GST calculated separately.',
    'annual',
    'INR',
    999900,
    7,
    '{"partnerCategory":"clinic","gstRatePct":18,"gstIncluded":false,"annualSavingsMinor":198900,"features":["Verified clinic profile & listing","Private R2 verification documents","Appointment coordination","Authorized staff roles","Consent-scoped patient sharing"]}'::jsonb,
    false
  ),
  (
    'lab-monthly',
    'Diagnostic Lab — Monthly',
    'Monthly subscription for Diagnostic Labs. GST calculated separately.',
    'monthly',
    'INR',
    99900,
    7,
    '{"partnerCategory":"lab","gstRatePct":18,"gstIncluded":false,"features":["Verified diagnostic lab profile","Private R2 verification documents","Report upload workflow","Authorized lab staff access","Consent-scoped patient sharing"]}'::jsonb,
    false
  ),
  (
    'lab-annual',
    'Diagnostic Lab — Annual',
    'Annual subscription for Diagnostic Labs. Save ₹1,989/year vs monthly. GST calculated separately.',
    'annual',
    'INR',
    999900,
    7,
    '{"partnerCategory":"lab","gstRatePct":18,"gstIncluded":false,"annualSavingsMinor":198900,"features":["Verified diagnostic lab profile","Private R2 verification documents","Report upload workflow","Authorized lab staff access","Consent-scoped patient sharing"]}'::jsonb,
    false
  ),
  (
    'hospital-monthly',
    'Hospital — Monthly',
    'Monthly subscription for Hospitals. GST calculated separately.',
    'monthly',
    'INR',
    99900,
    7,
    '{"partnerCategory":"hospital","gstRatePct":18,"gstIncluded":false,"features":["Verified hospital organization profile","Private R2 verification documents","Multi-staff role management","Consent-scoped Health Vault access","Priority operational support"]}'::jsonb,
    false
  ),
  (
    'hospital-annual',
    'Hospital — Annual',
    'Annual subscription for Hospitals. Save ₹1,989/year vs monthly. GST calculated separately.',
    'annual',
    'INR',
    999900,
    7,
    '{"partnerCategory":"hospital","gstRatePct":18,"gstIncluded":false,"annualSavingsMinor":198900,"features":["Verified hospital organization profile","Private R2 verification documents","Multi-staff role management","Consent-scoped Health Vault access","Priority operational support"]}'::jsonb,
    false
  )
ON CONFLICT (plan_code) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  billing_interval = EXCLUDED.billing_interval,
  currency = EXCLUDED.currency,
  amount_minor = EXCLUDED.amount_minor,
  trial_days = EXCLUDED.trial_days,
  entitlements = EXCLUDED.entitlements,
  is_active = false,
  updated_at = now();
