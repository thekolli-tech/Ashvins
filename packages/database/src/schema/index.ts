export * from './identity';
export * from './care';
export * from './consent';
export * from './reminders';
export * from './admin';

export const PHASE1_TABLE_NAMES = [
  'users',
  'user_roles',
  'patient_profiles',
  'guardian_links',
  'partners',
  'partner_members',
  'medicine_plans',
  'refill_requests',
  'stock_records',
  'appointments',
  'health_documents',
  'care_alerts',
  'consent_grants',
  'consent_events',
  'reminder_occurrences',
  'notification_deliveries',
  'care_notes',
  'daily_checkins',
  'support_tickets',
  'audit_events',
  'app_devices',
] as const;

export const M45_NOTIFICATION_TABLE_NAMES = [
  'in_app_notifications',
  'notification_preferences',
] as const;
